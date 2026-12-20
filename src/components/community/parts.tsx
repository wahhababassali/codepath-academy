import { memo, useCallback, useEffect, useState, type FormEvent } from 'react';
import { SkFeed, SkeletonRegion } from '../Skeleton';
import { Link } from 'react-router-dom';
import { PublicAvatar } from '../Avatar';
import { LANG, LANG_IDS } from '../../lib/langs';
import type { CommunityComment, Post } from '../../lib/community';
import type { Lang } from '../../types';
import {
  addComment, commentLikedIds, editComment, editPost, KIND_LABEL, loadComments, MAX_COMMENT, MAX_POST, optimistic, POST_KINDS,
  removeComment, removePost, REPORT_CATEGORIES, reportContent, setCommentLike, setPostLike, setSaved, sharePost, textProblem,
  commentTotal, createPost, type ReportCategory,
} from '../../lib/social';

export type Me = { uid: string; name: string };

export function timeAgo(millis: number, now = Date.now()): string {
  if (!millis) return 'just now';
  const s = Math.max(0, Math.round((now - millis) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
  return new Date(millis).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
const millisOf = (v: unknown) => (v as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const ICONS = {
  comment: 'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.5-.7L3 21l1.8-5.2A8.4 8.4 0 1 1 21 11.5z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13',
  save: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
  flag: 'M4 22V4M4 4h13l-2 4 2 4H4',
};

function ReportForm({ onSubmit, onCancel }: { onSubmit: (category: ReportCategory, reason: string) => Promise<void>; onCancel: () => void }) {
  const [category, setCategory] = useState<ReportCategory>('spam');
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  if (state === 'sent') return <p className="xc-note" role="status">Thanks. The report was sent to the moderators.</p>;
  return (
    <form className="xc-report" onSubmit={(e) => { e.preventDefault(); setState('sending'); onSubmit(category, reason).then(() => setState('sent'), () => setState('error')); }}>
      <label>Reason<select value={category} onChange={(e) => setCategory(e.target.value as ReportCategory)}>{REPORT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
      <input aria-label="Details (optional)" placeholder="Details (optional)" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="xc-row"><button type="submit" className="xc-btn" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Report'}</button><button type="button" className="xc-ghost" onClick={onCancel}>Cancel</button></div>
      {state === 'error' && <p className="xc-err" role="alert">The report could not be sent.</p>}
    </form>
  );
}

function ActionButton({ label, count, on, onClick, icon, tone }: { label: string; count?: number; on?: boolean; onClick: () => void; icon: keyof typeof ICONS; tone?: 'like' | 'save' }) {
  return (
    <button type="button" className={`xc-act${on ? ` on ${tone ?? ''}` : ''}`} onClick={onClick} aria-label={label} aria-pressed={on === undefined ? undefined : on} title={label}>
      <Icon d={ICONS[icon]} />{count !== undefined && count > 0 && <span>{count}</span>}
    </button>
  );
}

// ---------------------------------------------------------------- comments & replies
const CommentItem = memo(function CommentItem(props: {
  postId: string; me: Me; comment: CommunityComment; liked: boolean; isReply: boolean;
  onReply?: () => void; onChanged: () => void; onError: (m: string) => void;
}) {
  const { postId, me, comment, isReply } = props;
  const [liked, setLiked] = useState(props.liked);
  const [likes, setLikes] = useState(comment.likeCount ?? 0);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(comment.body);
  const [body, setBody] = useState(comment.body);
  const [reporting, setReporting] = useState(false);
  const mine = comment.uid === me.uid;
  const toggle = () => {
    const next = !liked;
    void optimistic(
      () => { setLiked(next); setLikes((n) => Math.max(0, n + (next ? 1 : -1))); },
      () => { setLiked(!next); setLikes((n) => Math.max(0, n + (next ? -1 : 1))); },
      () => setCommentLike(postId, { id: comment.id, uid: comment.uid, likeCount: likes }, me, next),
    ).then((err) => err && props.onError('Your like could not be saved.'));
  };
  const save = async () => {
    const problem = textProblem(text, MAX_COMMENT);
    if (problem) return props.onError(problem);
    try { await editComment(postId, comment.id, text); setBody(text.trim()); setEditing(false); } catch { props.onError('The comment could not be changed.'); }
  };
  return (
    <li className={`xc-comment${isReply ? ' reply' : ''}`}>
      <PublicAvatar uid={comment.uid} name={comment.authorName} />
      <div className="xc-cbody">
        <div className="xc-meta"><strong>{comment.authorName}</strong><span>· {timeAgo(millisOf(comment.createdAt))}{comment.updatedAt ? ' · edited' : ''}</span></div>
        {editing ? (
          <div><textarea value={text} maxLength={MAX_COMMENT} onChange={(e) => setText(e.target.value)} aria-label="Edit comment" />
            <div className="xc-row"><button type="button" className="xc-btn" onClick={() => void save()}>Save</button><button type="button" className="xc-ghost" onClick={() => { setEditing(false); setText(body); }}>Cancel</button></div></div>
        ) : <p className="xc-text">{body}</p>}
        <div className="xc-actions small">
          <ActionButton label={liked ? 'Unlike comment' : 'Like comment'} icon="heart" count={likes} on={liked} tone="like" onClick={toggle} />
          {!isReply && props.onReply && <button type="button" className="xc-link" onClick={props.onReply}>Reply</button>}
          {mine && <button type="button" className="xc-link" onClick={() => setEditing(true)}>Edit</button>}
          {mine && <button type="button" className="xc-link" onClick={() => { if (window.confirm('Delete this?')) void removeComment(postId, comment.id).then(props.onChanged, () => props.onError('Could not delete.')); }}>Delete</button>}
          {!mine && <button type="button" className="xc-link" onClick={() => setReporting(true)}>Report</button>}
        </div>
        {reporting && <ReportForm onCancel={() => setReporting(false)} onSubmit={(category, reason) => reportContent({ targetType: isReply ? 'reply' : 'comment', targetId: comment.id, postId, category, reason, uid: me.uid })} />}
      </div>
    </li>
  );
});

export function CommentsPanel({ post, me, onCount }: { post: Post; me: Me; onCount?: (n: number) => void }) {
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [done, setDone] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<CommunityComment | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (reset: boolean, after?: number) => {
    setLoading(true);
    try {
      const page = await loadComments(post.id, reset ? undefined : after);
      const likedNow = await commentLikedIds(me.uid, post.id, page.comments.map((c) => c.id));
      setComments((prev) => (reset ? page.comments : [...prev, ...page.comments]));
      setLiked((prev) => new Set([...(reset ? [] : prev), ...likedNow]));
      setDone(page.done);
      setError('');
    } catch { setError('Comments could not be loaded.'); } finally { setLoading(false); }
  }, [post.id, me.uid]);
  useEffect(() => { void load(true); }, [load]);
  useEffect(() => { void commentTotal(post.id).then((n) => onCount?.(n)).catch(() => undefined); }, [post.id, comments.length, onCount]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = textProblem(draft, MAX_COMMENT);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await addComment(post, me, draft, replyTo ? { id: replyTo.id, uid: replyTo.uid } : undefined);
      setDraft(''); setReplyTo(null); setError('');
      await load(true);
    } catch { setError('The comment could not be added.'); } finally { setBusy(false); }
  };
  const top = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id);
  const last = comments[comments.length - 1];
  return (
    <section className="xc-comments" aria-label="Comments">
      {loading && comments.length === 0 && <SkeletonRegion label="Loading comments"><SkFeed rows={2} /></SkeletonRegion>}
      {!loading && comments.length === 0 && !error && <p className="xc-note">No comments yet. Start the conversation.</p>}
      <ul>
        {top.map((c) => (
          <li key={c.id} className="xc-thread">
            <ul><CommentItem postId={post.id} me={me} comment={c} liked={liked.has(c.id)} isReply={false} onReply={() => setReplyTo(c)} onChanged={() => void load(true)} onError={setError} /></ul>
            {repliesOf(c.id).length > 0 && <ul className="xc-replies">{repliesOf(c.id).map((r) => <CommentItem key={r.id} postId={post.id} me={me} comment={r} liked={liked.has(r.id)} isReply onChanged={() => void load(true)} onError={setError} />)}</ul>}
          </li>
        ))}
      </ul>
      {!done && <button type="button" className="xc-link" disabled={loading} onClick={() => void load(false, millisOf(last?.createdAt))}>{loading ? 'Loading…' : 'Load more comments'}</button>}
      <form className="xc-cform" onSubmit={(e) => void submit(e)}>
        {replyTo && <p className="xc-note">Replying to {replyTo.authorName} <button type="button" className="xc-link" onClick={() => setReplyTo(null)}>Cancel</button></p>}
        <div className="xc-row">
          <input aria-label={replyTo ? 'Write a reply' : 'Write a comment'} placeholder={replyTo ? 'Write a reply…' : 'Write a comment…'} maxLength={MAX_COMMENT} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="submit" className="xc-btn" disabled={busy || !draft.trim()}>{replyTo ? 'Reply' : 'Comment'}</button>
        </div>
        {error && <p className="xc-err" role="alert">{error}</p>}
      </form>
    </section>
  );
}

// ---------------------------------------------------------------- post
export interface PostItemProps {
  post: Post; me: Me; liked: boolean; saved: boolean; following: boolean; expanded?: boolean;
  onToggleFollow: (uid: string, follow: boolean) => void;
  onRemoved: (id: string) => void; onSavedChange?: (id: string, saved: boolean) => void;
}
export const PostItem = memo(function PostItem(props: PostItemProps) {
  const { post, me } = props;
  const [liked, setLiked] = useState(props.liked);
  const [likes, setLikes] = useState(post.likeCount ?? 0);
  const [saved, setSaved_] = useState(props.saved);
  const [open, setOpen] = useState(!!props.expanded);
  const [comments, setComments] = useState<number | null>(null);
  const [body, setBody] = useState(post.body);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [reporting, setReporting] = useState(false);
  const [msg, setMsg] = useState('');
  const mine = post.uid === me.uid;
  useEffect(() => { setLiked(props.liked); }, [props.liked]);
  useEffect(() => { setSaved_(props.saved); }, [props.saved]);

  const toggleLike = () => {
    const next = !liked;
    void optimistic(
      () => { setLiked(next); setLikes((n) => Math.max(0, n + (next ? 1 : -1))); },
      () => { setLiked(!next); setLikes((n) => Math.max(0, n + (next ? -1 : 1))); },
      () => setPostLike({ id: post.id, uid: post.uid, likeCount: likes }, me, next),
    ).then((err) => setMsg(err ? 'Your like could not be saved.' : ''));
  };
  const toggleSave = () => {
    const next = !saved;
    void optimistic(() => setSaved_(next), () => setSaved_(!next), () => setSaved(me.uid, post.id, next))
      .then((err) => { if (err) setMsg('Could not update your saved posts.'); else props.onSavedChange?.(post.id, next); });
  };
  const share = async () => {
    const r = await sharePost(post.id, `${post.authorName} on CodePath Academy`);
    setMsg(r === 'copied' ? 'Link copied.' : r === 'failed' ? 'Could not share the link.' : '');
  };
  const saveEdit = async () => {
    const problem = textProblem(draft, MAX_POST);
    if (problem) return setMsg(problem);
    try { await editPost(post.id, draft); setBody(draft.trim()); setEditing(false); setMsg(''); } catch { setMsg('The post could not be changed.'); }
  };
  const course = post.courseId && post.courseId in LANG ? LANG[post.courseId as Lang].name : '';
  return (
    <article className="xc-post">
      <PublicAvatar uid={post.uid} name={post.authorName} />
      <div className="xc-main">
        <div className="xc-meta">
          <Link to={`/profile/${post.uid}`} className="xc-name">{post.authorName}</Link>
          <span>· {timeAgo(millisOf(post.createdAt))}{post.updatedAt ? ' · edited' : ''}</span>
          <span className="xc-tag">{KIND_LABEL[post.kind] ?? post.kind}</span>
          {course && <span className="xc-tag course">{course}</span>}
          {!mine && <button type="button" className={`xc-follow${props.following ? ' on' : ''}`} onClick={() => props.onToggleFollow(post.uid, !props.following)}>{props.following ? 'Following' : 'Follow'}</button>}
        </div>
        {editing ? (
          <div><textarea value={draft} maxLength={MAX_POST} onChange={(e) => setDraft(e.target.value)} aria-label="Edit post" />
            <div className="xc-row"><button type="button" className="xc-btn" onClick={() => void saveEdit()}>Save</button><button type="button" className="xc-ghost" onClick={() => { setEditing(false); setDraft(body); }}>Cancel</button></div></div>
        ) : <p className="xc-text">{body}</p>}
        <div className="xc-actions">
          <ActionButton label={open ? 'Hide comments' : 'Show comments'} icon="comment" count={comments ?? undefined} on={open} onClick={() => setOpen((v) => !v)} />
          <ActionButton label={liked ? 'Unlike' : 'Like'} icon="heart" count={likes} on={liked} tone="like" onClick={toggleLike} />
          <ActionButton label={saved ? 'Remove from saved' : 'Save post'} icon="save" on={saved} tone="save" onClick={toggleSave} />
          <ActionButton label="Share post" icon="share" onClick={() => void share()} />
          {!mine && <ActionButton label="Report post" icon="flag" onClick={() => setReporting(true)} />}
        </div>
        {(mine) && <div className="xc-row small"><button type="button" className="xc-link" onClick={() => setEditing(true)}>Edit</button><button type="button" className="xc-link" onClick={() => { if (window.confirm('Delete this post?')) void removePost(post.id).then(() => props.onRemoved(post.id), () => setMsg('Could not delete the post.')); }}>Delete</button></div>}
        {msg && <p className="xc-note" role="status">{msg}</p>}
        {reporting && <ReportForm onCancel={() => setReporting(false)} onSubmit={(category, reason) => reportContent({ targetType: 'post', targetId: post.id, postId: post.id, category, reason, uid: me.uid })} />}
        {open && <CommentsPanel post={post} me={me} onCount={setComments} />}
      </div>
    </article>
  );
});

// ---------------------------------------------------------------- composer
export function Composer({ me, onPosted }: { me: Me; onPosted: () => void }) {
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<Post['kind']>('text');
  const [course, setCourse] = useState<Lang | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await createPost({ uid: me.uid, authorName: me.name, body, kind, courseId: course }); setBody(''); setError(''); onPosted(); }
    catch (err) { setError(err instanceof Error ? err.message : 'The post could not be saved.'); } finally { setBusy(false); }
  };
  return (
    <form className="xc-compose" onSubmit={(e) => void submit(e)}>
      <PublicAvatar uid={me.uid} name={me.name} />
      <div className="xc-main">
        <textarea aria-label="Write a post" placeholder="Share a question, progress, project update or resource" maxLength={MAX_POST} rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="xc-row wrap">
          <select aria-label="Post type" value={kind} onChange={(e) => setKind(e.target.value as Post['kind'])}>{POST_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
          <select aria-label="Course" value={course} onChange={(e) => setCourse(e.target.value as Lang | '')}><option value="">Any course</option>{LANG_IDS.map((id) => <option key={id} value={id}>{LANG[id].name}</option>)}</select>
          <span className="xc-count" aria-live="polite">{body.length}/{MAX_POST}</span>
          <button type="submit" className="xc-btn primary" disabled={busy || !body.trim()}>{busy ? 'Posting…' : 'Post'}</button>
        </div>
        {error && <p className="xc-err" role="alert">{error}</p>}
      </div>
    </form>
  );
}
