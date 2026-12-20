import { useEffect, useState } from 'react';
import { SkPost, SkeletonRegion } from '../components/Skeleton';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { PostItem } from '../components/community/parts';
import { follow, getPost, isFollowing, likedPostIds, savedPostIds, unfollow } from '../lib/social';
import { modeInfo } from '../lib/firebase';
import type { Post } from '../lib/community';
import '../community.css';

/** /community/post/:id — the target of every shared link. It loads the ORIGINAL post (never a copy), only for signed-in users. */
export function CommunityPost() {
  const { id = '' } = useParams();
  const { user } = useApp();
  const [state, setState] = useState<{ post: Post; liked: boolean; saved: boolean; following: boolean } | 'loading' | 'missing' | 'error'>('loading');
  useEffect(() => {
    if (!user || modeInfo.mode !== 'firebase') return;
    let live = true;
    void (async () => {
      try {
        const post = await getPost(id);
        if (!post) { if (live) setState('missing'); return; }
        const [liked, saved, following] = await Promise.all([likedPostIds(user.uid, [id]), savedPostIds(user.uid, [id]), post.uid === user.uid ? Promise.resolve(false) : isFollowing(user.uid, post.uid)]);
        if (live) setState({ post, liked: liked.has(id), saved: saved.has(id), following });
      } catch { if (live) setState('error'); }
    })();
    return () => { live = false; };
  }, [id, user]);
  const me = user ? { uid: user.uid, name: user.name } : null;
  return (
    <div className="xc" data-testid="community-post">
      <header className="xc-head"><Link to="/community" className="xc-back">← Community</Link><h1>Post</h1></header>
      {modeInfo.mode !== 'firebase' && <p className="xc-note pad">Posts are available in the Firebase-hosted app.</p>}
      {state === 'loading' && modeInfo.mode === 'firebase' && <SkeletonRegion label="Loading post"><SkPost /></SkeletonRegion>}
      {state === 'missing' && <p className="xc-note pad">This post no longer exists.</p>}
      {state === 'error' && <p className="xc-err pad" role="alert">The post could not be loaded.</p>}
      {typeof state === 'object' && me && (
        <PostItem post={state.post} me={me} liked={state.liked} saved={state.saved} following={state.following} expanded
          onToggleFollow={(uid, want) => { setState({ ...state, following: want }); void (want ? follow(me, uid) : unfollow(me.uid, uid)).catch(() => setState((s) => (typeof s === 'object' ? { ...s, following: !want } : s))); }}
          onRemoved={() => setState('missing')} />
      )}
    </div>
  );
}
