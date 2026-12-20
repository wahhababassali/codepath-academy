import { useCallback, useEffect, useRef, useState } from 'react';
import { SkFeed, SkeletonRegion } from '../components/Skeleton';
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase, modeInfo } from '../lib/firebase';
import { useApp } from '../lib/auth';
import { PublicAvatar } from '../components/Avatar';
import { Composer, PostItem } from '../components/community/parts';
import { ensurePublicProfile, loadPublicProfile } from '../lib/publicProfile';
import { LANG, LANG_IDS } from '../lib/langs';
import { subscribeGroups, type CommunityGroup, type Post } from '../lib/community';
import { fetchFeedPage, FEED_LABEL, follow, followCounts, likedPostIds, listFollowers, listFollowing, savedPostIds, unfollow, type FeedCursor, type FeedKind } from '../lib/social';
import type { Lang } from '../types';
import '../community.css';

const KINDS: FeedKind[] = ['latest', 'popular', 'following', 'mine', 'saved'];
const EMPTY: Record<FeedKind, string> = {
  latest: 'No posts yet. Be the first to share something.',
  popular: 'No posts to rank yet.',
  following: 'Follow other learners to see their posts here.',
  mine: 'You have not posted yet.',
  saved: 'Posts you save will appear here.',
};

function Person({ uid, meUid, following, onToggle }: { uid: string; meUid: string; following: boolean; onToggle: (uid: string, follow: boolean) => void }) {
  const [name, setName] = useState('Learner');
  useEffect(() => { void loadPublicProfile(uid).then((p) => p && setName(p.displayName)); }, [uid]);
  return (
    <li className="xc-person">
      <PublicAvatar uid={uid} name={name} />
      <span className="xc-name">{name}</span>
      {uid !== meUid && <button type="button" className={`xc-follow${following ? ' on' : ''}`} onClick={() => onToggle(uid, !following)}>{following ? 'Following' : 'Follow'}</button>}
    </li>
  );
}

export function Community() {
  const { user, mode } = useApp();
  const [tab, setTab] = useState<'feed' | 'people' | 'groups' | 'leaderboard'>('feed');
  const [kind, setKind] = useState<FeedKind>('latest');
  const [course, setCourse] = useState<Lang | 'all'>('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<FeedCursor | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [leaderboard, setLeaderboard] = useState<Array<{ rank: number; uid: string; username: string; xp: number; photoUrl: string }>>([]);
  const [leaderPeriod, setLeaderPeriod] = useState<'week' | 'month' | 'all'>('week');
  const [people, setPeople] = useState<{ followers: string[]; following: string[]; counts: { followers: number; following: number } } | null>(null);
  const request = useRef(0);
  const me = user ? { uid: user.uid, name: user.name } : null;
  const online = !!me && mode.mode === 'firebase';

  useEffect(() => {
    if (user) void ensurePublicProfile(user.uid, user.name, user.profilePictureDataUrl).catch(() => undefined);
  }, [user?.uid, user?.name, user?.profilePictureDataUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => subscribeGroups(setGroups), []);
  useEffect(() => {
    if (!me || !online) return;
    void listFollowing(me.uid).then((ids) => setFollowing(new Set(ids))).catch(() => undefined);
  }, [me?.uid, online]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async (reset: boolean) => {
    if (!me || !online) return;
    const token = ++request.current;
    setLoading(true);
    try {
      const page = await fetchFeedPage({ kind, course, uid: me.uid, cursor: reset ? null : cursor });
      const ids = page.posts.map((p) => p.id);
      const [likedIds, savedIds] = ids.length ? await Promise.all([likedPostIds(me.uid, ids), savedPostIds(me.uid, ids)]) : [new Set<string>(), new Set<string>()];
      if (token !== request.current) return; // a newer filter was chosen meanwhile
      setPosts((prev) => (reset ? page.posts : [...prev, ...page.posts.filter((p) => !prev.some((q) => q.id === p.id))]));
      setLiked((prev) => new Set([...(reset ? [] : prev), ...likedIds]));
      setSaved((prev) => new Set([...(reset ? [] : prev), ...savedIds]));
      setCursor(page.cursor);
      setDone(page.done);
      setError('');
    } catch (err) {
      if (token === request.current) setError(err instanceof Error && /index/i.test(err.message) ? 'This view needs a Firestore index. Publish firestore.indexes.json (see README).' : 'The feed could not be loaded.');
    } finally { if (token === request.current) setLoading(false); }
  }, [me?.uid, online, kind, course, cursor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (tab === 'feed') { setPosts([]); setCursor(null); setDone(false); void load(true); } }, [tab, kind, course, me?.uid, online]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab !== 'people' || !me || !online) return;
    void Promise.all([listFollowers(me.uid), listFollowing(me.uid), followCounts(me.uid)])
      .then(([followers, followingIds, counts]) => setPeople({ followers, following: followingIds, counts }))
      .catch(() => setError('People could not be loaded.'));
  }, [tab, me?.uid, online, following]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab !== 'leaderboard' || modeInfo.mode !== 'firebase') return;
    void getDocs(collection(firebase().db, `leaderboards/${leaderPeriod}/users`))
      .then((snap) => {
        const entries = snap.docs
          .map((item) => ({ uid: item.id, ...(item.data() as { xp?: number }) }))
          .sort((a, b) => (b.xp || 0) - (a.xp || 0))
          .map((item, index) => ({ rank: index + 1, uid: item.uid, username: item.uid, xp: item.xp || 0, photoUrl: '' }));
        setLeaderboard(entries);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Leaderboard unavailable.'));
  }, [tab, leaderPeriod]);

  const toggleFollow = useCallback((uid: string, wantFollow: boolean) => {
    if (!me) return;
    setFollowing((prev) => { const next = new Set(prev); if (wantFollow) next.add(uid); else next.delete(uid); return next; });
    void (wantFollow ? follow(me, uid) : unfollow(me.uid, uid)).catch(() => {
      setFollowing((prev) => { const next = new Set(prev); if (wantFollow) next.delete(uid); else next.add(uid); return next; });
      setError('That follow change could not be saved.');
    });
  }, [me?.uid, me?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const removed = useCallback((id: string) => setPosts((prev) => prev.filter((p) => p.id !== id)), []);
  const savedChanged = useCallback((id: string, isSaved: boolean) => { if (!isSaved && kind === 'saved') removed(id); }, [kind, removed]);

  return (
    <div className="xc" data-testid="community">
      <header className="xc-head"><h1>Community</h1></header>
      <div className="xc-tabs" role="tablist" aria-label="Community sections">
        {(['feed', 'people', 'groups', 'leaderboard'] as const).map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? 'on' : ''} onClick={() => setTab(name)}>
            {name === 'feed' ? 'Feed' : name === 'people' ? 'People' : name === 'groups' ? 'Groups' : 'Leaderboard'}
          </button>
        ))}
      </div>
      {!online && <p className="xc-note pad">Community participation is available in the Firebase-hosted app.</p>}
      {error && <p className="xc-err pad" role="alert">{error} <button type="button" className="xc-link" onClick={() => void load(true)}>Try again</button></p>}

      {tab === 'feed' && online && me && (
        <>
          <div className="xc-tabs sub" role="tablist" aria-label="Feed">
            {KINDS.map((k) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{FEED_LABEL[k]}</button>)}
          </div>
          <div className="xc-chips" role="group" aria-label="Course filter">
            <button type="button" className={course === 'all' ? 'on' : ''} aria-pressed={course === 'all'} onClick={() => setCourse('all')}>All courses</button>
            {LANG_IDS.map((id) => <button key={id} type="button" className={course === id ? 'on' : ''} aria-pressed={course === id} onClick={() => setCourse(id)}>{LANG[id].name}</button>)}
          </div>
          <Composer me={me} onPosted={() => { if (kind === 'latest' || kind === 'mine') void load(true); else setKind('latest'); }} />
          {posts.map((post) => (
            <PostItem key={post.id} post={post} me={me} liked={liked.has(post.id)} saved={saved.has(post.id)} following={following.has(post.uid)}
              onToggleFollow={toggleFollow} onRemoved={removed} onSavedChange={savedChanged} />
          ))}
          {loading && <SkeletonRegion label="Loading posts"><SkFeed rows={posts.length ? 1 : 3} /></SkeletonRegion>}
          {!loading && posts.length === 0 && !error && <p className="xc-note pad">{EMPTY[kind]}</p>}
          {!loading && !done && posts.length > 0 && <button type="button" className="xc-more" onClick={() => void load(false)}>Show more</button>}
        </>
      )}

      {tab === 'people' && online && me && (
        <section className="xc-people">
          <p className="xc-note pad">{people ? `${people.counts.following} following · ${people.counts.followers} followers` : 'Loading…'}</p>
          <h2>Following</h2>
          <ul>{(people?.following ?? []).map((uid) => <Person key={uid} uid={uid} meUid={me.uid} following onToggle={toggleFollow} />)}</ul>
          {people && people.following.length === 0 && <p className="xc-note pad">You are not following anyone yet. Use Follow on a post.</p>}
          <h2>Followers</h2>
          <ul>{(people?.followers ?? []).map((uid) => <Person key={uid} uid={uid} meUid={me.uid} following={following.has(uid)} onToggle={toggleFollow} />)}</ul>
          {people && people.followers.length === 0 && <p className="xc-note pad">No followers yet.</p>}
        </section>
      )}

      {tab === 'groups' && (
        <section className="card">
          <h2>Programming groups</h2>
          {groups.length === 0 ? (
            <p className="empty">No groups have been published yet.</p>
          ) : groups.map((group) => (
            <div className="plain" key={group.id}>
              <div>
                <strong>{group.name}</strong>
                <p className="muted small">{group.description}</p>
              </div>
              <button type="button" className="mini dark" onClick={() => {
                void setDoc(doc(firebase().db, 'communityGroups', group.id, 'members', user!.uid), { uid: user!.uid, joinedAt: serverTimestamp() })
                  .then(() => setError(''))
                  .catch((err) => setError(err instanceof Error ? err.message : 'Could not join group.'));
              }}>Join</button>
              <button type="button" className="linkish" onClick={() => {
                void deleteDoc(doc(firebase().db, 'communityGroups', group.id, 'members', user!.uid)).catch((err) => setError(err instanceof Error ? err.message : 'Could not leave group.'));
              }}>Leave</button>
            </div>
          ))}
        </section>
      )}

      {tab === 'leaderboard' && (
        <section className="card">
          <h2>Leaderboard</h2>
          <div className="chips">
            {(['week', 'month', 'all'] as const).map((period) => (
              <button key={period} type="button" className={`chipbtn${leaderPeriod === period ? ' on' : ''}`} onClick={() => setLeaderPeriod(period)}>{period === 'all' ? 'All-time' : period}</button>
            ))}
          </div>
          {leaderboard.length === 0 ? <p className="empty">No verified XP rankings are available yet.</p> : (
            <ol className="plain">
              {leaderboard.map((entry) => <li key={entry.uid}><b>#{entry.rank}</b><span>{entry.username}</span><span>{entry.xp} XP</span></li>)}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
