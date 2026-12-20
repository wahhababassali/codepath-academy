// Community data layer: feed pages, likes, comments, replies, saved posts, follows, reports and notifications.
// Counts are never client-submitted values: likeCount only moves by +/-1 together with the user's own like document
// (enforced by firestore.rules), and totals such as comments or followers come from count() queries.
import {
  addDoc, collection, deleteDoc, doc, documentId, getCountFromServer, getDoc, getDocs, increment, limit, orderBy, query,
  serverTimestamp, setDoc, startAfter, Timestamp, updateDoc, where, writeBatch, type QueryConstraint,
} from 'firebase/firestore';
import { firebase, modeInfo } from './firebase';
import { LANG_IDS } from './langs';
import type { CommunityComment, Post } from './community';
import type { Lang } from '../types';

export type FeedKind = 'latest' | 'popular' | 'following' | 'mine' | 'saved';
export const FEED_LABEL: Record<FeedKind, string> = { latest: 'Latest', popular: 'Popular', following: 'Following', mine: 'My Posts', saved: 'Saved' };
export const POST_KINDS = ['text', 'question', 'achievement', 'project', 'resource'] as const;
export const KIND_LABEL: Record<Post['kind'], string> = { text: 'Post', question: 'Question', achievement: 'Progress', project: 'Project update', resource: 'Resource' };
export const REPORT_CATEGORIES = [
  { id: 'spam', label: 'Spam' },
  { id: 'harassment', label: 'Harassment' },
  { id: 'inappropriate', label: 'Inappropriate content' },
  { id: 'misleading', label: 'Misleading information' },
  { id: 'other', label: 'Other' },
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number]['id'];

export const PAGE_SIZE = 15;
export const COMMENT_PAGE = 50;
export const MAX_POST = 2000;
export const MAX_COMMENT = 1000;
export const MAX_FOLLOWING_FEED = 90; // followed accounts used by the Following feed (3 queries of 30)

export const clean = (text: string, max: number) => text.trim().slice(0, max);
export function textProblem(text: string, max: number): string | null {
  const t = text.trim();
  if (!t) return 'Write something first.';
  if (t.length > max) return `Keep it under ${max} characters.`;
  return null;
}

/** Popularity = number of likes (a server-protected counter); ties are broken by newest first. */
export const POPULARITY_RULE = 'likeCount (descending), then createdAt (descending)';

const db = () => firebase().db;
const ms = (value: unknown): number => (value as { toMillis?: () => number } | null | undefined)?.toMillis?.() ?? 0;
export const postMillis = (post: Post) => ms(post.createdAt);

// ---- share links -------------------------------------------------------------------------------------
/** The app uses hash routing, so a post link is origin + path + #/community/post/<id>. It opens the original post. */
export function postLink(postId: string, loc: Pick<Location, 'origin' | 'pathname'> = globalThis.location): string {
  return `${loc.origin}${loc.pathname}#/community/post/${encodeURIComponent(postId)}`;
}
export async function sharePost(postId: string, title: string, nav: Pick<Navigator, 'share' | 'clipboard'> & Partial<Navigator> = navigator): Promise<'shared' | 'copied' | 'failed'> {
  const url = postLink(postId);
  try {
    if (typeof nav.share === 'function') { await nav.share({ title, url }); return 'shared'; }
  } catch (error) {
    if ((error as { name?: string })?.name === 'AbortError') return 'failed';
  }
  try { await nav.clipboard.writeText(url); return 'copied'; } catch { return 'failed'; }
}

// ---- notifications -----------------------------------------------------------------------------------
export type NotifyType = 'like' | 'comment' | 'reply' | 'commentLike' | 'follow';
const TITLE: Record<NotifyType, string> = { like: 'New like', comment: 'New comment', reply: 'New reply', commentLike: 'New like on your comment', follow: 'New follower' };
const BODY: Record<NotifyType, string> = { like: 'Someone liked your post.', comment: 'Someone commented on your post.', reply: 'Someone replied to your comment.', commentLike: 'Someone liked your comment.', follow: 'Someone started following you.' };

/** Pure: the notification document for an action, or null when it must not be sent (own action). Ids are deterministic. */
export function notificationFor(type: NotifyType, from: { uid: string; name: string }, to: { uid: string; postId?: string; commentId?: string; parentId?: string }) {
  if (from.uid === to.uid) return null;
  const id = type === 'like' ? `like-${from.uid}-${to.postId}`
    : type === 'comment' ? `comment-${to.commentId}`
    : type === 'reply' ? `reply-${to.commentId}`
    : type === 'commentLike' ? `clike-${from.uid}-${to.commentId}`
    : `follow-${from.uid}`;
  return {
    path: `notifications/${to.uid}/items/${id}`,
    id,
    data: {
      type, title: TITLE[type], // fixed text: the rules reject anything else, so senders cannot write to other users
      body: BODY[type], read: false, fromUid: from.uid,
      ...(to.postId ? { postId: to.postId } : {}), ...(to.commentId ? { commentId: to.commentId } : {}), ...(to.parentId ? { parentId: to.parentId } : {}),
    },
  };
}
/** Best effort: a repeated notification is rejected by the rules (deterministic id), which is the intended duplicate guard. */
async function notify(type: NotifyType, from: { uid: string; name: string }, to: Parameters<typeof notificationFor>[2]): Promise<void> {
  const n = notificationFor(type, from, to);
  if (!n) return;
  try { await setDoc(doc(db(), n.path), { ...n.data, createdAt: serverTimestamp() }); } catch { /* duplicate or not allowed: ignore */ }
}

// ---- posts -------------------------------------------------------------------------------------------
export async function createPost(input: { uid: string; authorName: string; body: string; kind: Post['kind']; courseId?: Lang | '' }): Promise<string> {
  if (modeInfo.mode !== 'firebase') throw new Error('Community posts require a Firebase-enabled hosted build.');
  const problem = textProblem(input.body, MAX_POST);
  if (problem) throw new Error(problem);
  if (!POST_KINDS.includes(input.kind)) throw new Error('Choose a post type.');
  if (input.courseId && !LANG_IDS.includes(input.courseId)) throw new Error('Unknown course.');
  const ref = await addDoc(collection(db(), 'communityPosts'), {
    uid: input.uid, authorName: clean(input.authorName, 60) || 'Learner', body: clean(input.body, MAX_POST), kind: input.kind,
    ...(input.courseId ? { courseId: input.courseId } : {}), likeCount: 0, createdAt: serverTimestamp(),
  });
  return ref.id;
}
export async function editPost(id: string, body: string): Promise<void> {
  const problem = textProblem(body, MAX_POST);
  if (problem) throw new Error(problem);
  await updateDoc(doc(db(), 'communityPosts', id), { body: clean(body, MAX_POST), updatedAt: serverTimestamp() });
}
export async function removePost(id: string): Promise<void> { await deleteDoc(doc(db(), 'communityPosts', id)); }

export async function getPost(id: string): Promise<Post | null> {
  const snap = await getDoc(doc(db(), 'communityPosts', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Post) : null;
}

// ---- follows -----------------------------------------------------------------------------------------
export const followId = (followerUid: string, targetUid: string) => `${followerUid}_${targetUid}`;

export async function follow(me: { uid: string; name: string }, targetUid: string): Promise<void> {
  if (me.uid === targetUid) throw new Error('You cannot follow yourself.');
  // Deterministic id: following twice overwrites nothing (a repeat create is an update, which the rules refuse).
  await setDoc(doc(db(), 'follows', followId(me.uid, targetUid)), { followerUid: me.uid, targetUid, createdAt: serverTimestamp() });
  void notify('follow', me, { uid: targetUid });
}
export async function unfollow(myUid: string, targetUid: string): Promise<void> { await deleteDoc(doc(db(), 'follows', followId(myUid, targetUid))); }
export async function isFollowing(myUid: string, targetUid: string): Promise<boolean> {
  return (await getDoc(doc(db(), 'follows', followId(myUid, targetUid)))).exists();
}
export async function listFollowing(uid: string, max = MAX_FOLLOWING_FEED): Promise<string[]> {
  const snap = await getDocs(query(collection(db(), 'follows'), where('followerUid', '==', uid), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map((d) => String(d.data().targetUid));
}
export async function listFollowers(uid: string, max = 100): Promise<string[]> {
  const snap = await getDocs(query(collection(db(), 'follows'), where('targetUid', '==', uid), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map((d) => String(d.data().followerUid));
}
export async function followCounts(uid: string): Promise<{ following: number; followers: number }> {
  const [a, b] = await Promise.all([
    getCountFromServer(query(collection(db(), 'follows'), where('followerUid', '==', uid))),
    getCountFromServer(query(collection(db(), 'follows'), where('targetUid', '==', uid))),
  ]);
  return { following: a.data().count, followers: b.data().count };
}

// ---- feed --------------------------------------------------------------------------------------------
export interface FeedCursor { t: number; likes?: number }
export interface FeedPage { posts: Post[]; cursor: FeedCursor | null; done: boolean }
const chunk = <T,>(items: T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

/** One page of posts. Every filter runs inside Firestore (indexes in firestore.indexes.json); nothing downloads the whole feed. */
export async function fetchFeedPage(opts: { kind: FeedKind; course: Lang | 'all'; uid: string; cursor: FeedCursor | null; size?: number }): Promise<FeedPage> {
  const size = opts.size ?? PAGE_SIZE;
  const posts = collection(db(), 'communityPosts');
  const courseC: QueryConstraint[] = opts.course === 'all' ? [] : [where('courseId', '==', opts.course)];
  const after = (c: FeedCursor | null, popular: boolean): QueryConstraint[] =>
    !c ? [] : popular ? [startAfter(c.likes ?? 0, Timestamp.fromMillis(c.t))] : [startAfter(Timestamp.fromMillis(c.t))];
  const toPosts = (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
  const finish = (list: Post[], popular = false): FeedPage => {
    const last = list[list.length - 1];
    return { posts: list, done: list.length < size, cursor: last ? { t: postMillis(last), ...(popular ? { likes: last.likeCount ?? 0 } : {}) } : opts.cursor };
  };

  if (opts.kind === 'latest') return finish(toPosts(await getDocs(query(posts, ...courseC, orderBy('createdAt', 'desc'), ...after(opts.cursor, false), limit(size)))));
  if (opts.kind === 'popular') return finish(toPosts(await getDocs(query(posts, ...courseC, orderBy('likeCount', 'desc'), orderBy('createdAt', 'desc'), ...after(opts.cursor, true), limit(size)))), true);
  if (opts.kind === 'mine') return finish(toPosts(await getDocs(query(posts, where('uid', '==', opts.uid), ...courseC, orderBy('createdAt', 'desc'), ...after(opts.cursor, false), limit(size)))));

  if (opts.kind === 'following') {
    const uids = await listFollowing(opts.uid);
    if (!uids.length) return { posts: [], cursor: null, done: true };
    const results = await Promise.all(chunk(uids, 30).map(async (group) =>
      toPosts(await getDocs(query(posts, where('uid', 'in', group), ...courseC, orderBy('createdAt', 'desc'), ...after(opts.cursor, false), limit(size))))));
    const merged = results.flat().sort((a, b) => postMillis(b) - postMillis(a));
    const page = merged.slice(0, size);
    const last = page[page.length - 1];
    return { posts: page, cursor: last ? { t: postMillis(last) } : opts.cursor, done: merged.length <= size && results.every((r) => r.length < size) };
  }

  // saved: a page of references, then the referenced posts (the bookmark holds no copy of the post)
  const refs = await getDocs(query(collection(db(), 'users', opts.uid, 'savedPosts'), orderBy('createdAt', 'desc'), ...after(opts.cursor, false), limit(size)));
  const loaded = await Promise.all(refs.docs.map((d) => getPost(String(d.data().postId))));
  const list = loaded.filter((p): p is Post => !!p && (opts.course === 'all' || p.courseId === opts.course));
  const lastRef = refs.docs[refs.docs.length - 1];
  return { posts: list, done: refs.docs.length < size, cursor: lastRef ? { t: ms(lastRef.data().createdAt) } : opts.cursor };
}

// ---- like / save state for a page --------------------------------------------------------------------
export async function likedPostIds(uid: string, postIds: string[]): Promise<Set<string>> {
  const hits = await Promise.all(postIds.map(async (id) => ((await getDoc(doc(db(), 'communityPosts', id, 'likes', uid))).exists() ? id : null)));
  return new Set(hits.filter((x): x is string => !!x));
}
export async function savedPostIds(uid: string, postIds: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const ids of chunk(postIds, 30)) {
    const snap = await getDocs(query(collection(db(), 'users', uid, 'savedPosts'), where(documentId(), 'in', ids)));
    snap.docs.forEach((d) => out.add(d.id));
  }
  return out;
}

// ---- likes -------------------------------------------------------------------------------------------
/** Like / unlike a post in ONE batch: the like document and the +/-1 on likeCount succeed or fail together. */
export async function setPostLike(post: Pick<Post, 'id' | 'uid' | 'likeCount'>, me: { uid: string; name: string }, like: boolean): Promise<void> {
  const batch = writeBatch(db());
  const likeRef = doc(db(), 'communityPosts', post.id, 'likes', me.uid);
  const postRef = doc(db(), 'communityPosts', post.id);
  if (like) {
    batch.set(likeRef, { uid: me.uid, createdAt: serverTimestamp() });
    batch.update(postRef, { likeCount: increment(1) });
  } else {
    batch.delete(likeRef);
    if ((post.likeCount ?? 0) > 0) batch.update(postRef, { likeCount: increment(-1) });
  }
  await batch.commit();
  if (like) void notify('like', me, { uid: post.uid, postId: post.id });
}

export async function setCommentLike(postId: string, comment: Pick<CommunityComment, 'id' | 'uid' | 'likeCount'>, me: { uid: string; name: string }, like: boolean): Promise<void> {
  const batch = writeBatch(db());
  const commentRef = doc(db(), 'communityPosts', postId, 'comments', comment.id);
  const likeRef = doc(commentRef, 'likes', me.uid);
  if (like) {
    batch.set(likeRef, { uid: me.uid, createdAt: serverTimestamp() });
    batch.update(commentRef, { likeCount: increment(1) });
  } else {
    batch.delete(likeRef);
    if ((comment.likeCount ?? 0) > 0) batch.update(commentRef, { likeCount: increment(-1) });
  }
  await batch.commit();
  if (like) void notify('commentLike', me, { uid: comment.uid, postId, commentId: comment.id });
}

/**
 * Optimistic update with rollback: apply() runs immediately, commit() talks to Firestore; if Firestore rejects the
 * operation, undo() restores the previous state and the error is returned to the caller.
 */
export async function optimistic(apply: () => void, undo: () => void, commit: () => Promise<void>): Promise<Error | null> {
  apply();
  try { await commit(); return null; } catch (error) { undo(); return error instanceof Error ? error : new Error('The action failed.'); }
}

// ---- saved posts -------------------------------------------------------------------------------------
export async function setSaved(uid: string, postId: string, saved: boolean): Promise<void> {
  const ref = doc(db(), 'users', uid, 'savedPosts', postId);
  if (saved) await setDoc(ref, { postId, createdAt: serverTimestamp() });
  else await deleteDoc(ref);
}

// ---- comments and replies ----------------------------------------------------------------------------
export async function loadComments(postId: string, afterMs?: number): Promise<{ comments: CommunityComment[]; done: boolean }> {
  const c = collection(db(), 'communityPosts', postId, 'comments');
  const snap = await getDocs(query(c, orderBy('createdAt', 'asc'), ...(afterMs ? [startAfter(Timestamp.fromMillis(afterMs))] : []), limit(COMMENT_PAGE)));
  return { comments: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CommunityComment), done: snap.docs.length < COMMENT_PAGE };
}
export async function commentTotal(postId: string): Promise<number> {
  return (await getCountFromServer(collection(db(), 'communityPosts', postId, 'comments'))).data().count;
}
export async function addComment(
  post: Pick<Post, 'id' | 'uid'>, me: { uid: string; name: string }, body: string,
  parent?: Pick<CommunityComment, 'id' | 'uid'>,
): Promise<string> {
  const problem = textProblem(body, MAX_COMMENT);
  if (problem) throw new Error(problem);
  const ref = await addDoc(collection(db(), 'communityPosts', post.id, 'comments'), {
    uid: me.uid, authorName: clean(me.name, 60) || 'Learner', body: clean(body, MAX_COMMENT), likeCount: 0,
    ...(parent ? { parentId: parent.id } : {}), createdAt: serverTimestamp(),
  });
  if (parent) void notify('reply', me, { uid: parent.uid, postId: post.id, commentId: ref.id, parentId: parent.id });
  else void notify('comment', me, { uid: post.uid, postId: post.id, commentId: ref.id });
  return ref.id;
}
export async function editComment(postId: string, id: string, body: string): Promise<void> {
  const problem = textProblem(body, MAX_COMMENT);
  if (problem) throw new Error(problem);
  await updateDoc(doc(db(), 'communityPosts', postId, 'comments', id), { body: clean(body, MAX_COMMENT), updatedAt: serverTimestamp() });
}
export async function removeComment(postId: string, id: string): Promise<void> { await deleteDoc(doc(db(), 'communityPosts', postId, 'comments', id)); }

export async function commentLikedIds(uid: string, postId: string, ids: string[]): Promise<Set<string>> {
  const hits = await Promise.all(ids.map(async (id) => ((await getDoc(doc(db(), 'communityPosts', postId, 'comments', id, 'likes', uid))).exists() ? id : null)));
  return new Set(hits.filter((x): x is string => !!x));
}

// ---- reports -----------------------------------------------------------------------------------------
export async function reportContent(input: { targetType: 'post' | 'comment' | 'reply'; targetId: string; postId?: string; category: ReportCategory; reason: string; uid: string }): Promise<void> {
  if (!REPORT_CATEGORIES.some((c) => c.id === input.category)) throw new Error('Choose a report category.');
  await addDoc(collection(db(), 'communityReports'), {
    targetType: input.targetType, targetId: input.targetId, ...(input.postId ? { postId: input.postId } : {}), category: input.category,
    reason: clean(input.reason, 500), uid: input.uid, status: 'pending', createdAt: serverTimestamp(),
  });
}
