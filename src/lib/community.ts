import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { firebase, modeInfo } from './firebase';

export type CommunityTab = 'feed' | 'groups' | 'leaderboard';

export interface Post {
  id: string;
  uid: string;
  authorName: string;
  body: string;
  kind: 'question' | 'achievement' | 'resource' | 'project' | 'text';
  courseId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  likeCount?: number;
}

export interface CommunityComment {
  id: string;
  uid: string;
  authorName: string;
  body: string;
  parentId?: string;
  likeCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityGroup {
  id: string;
  name: string;
  description: string;
  ownerUid: string;
  memberCount?: number;
}

export function subscribeGroups(callback: (groups: CommunityGroup[]) => void): () => void {
  if (modeInfo.mode !== 'firebase') return () => undefined;
  return onSnapshot(collection(firebase().db, 'communityGroups'), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommunityGroup)));
  });
}

export function subscribePosts(callback: (posts: Post[]) => void): () => void {
  if (modeInfo.mode !== 'firebase') return () => undefined;
  return onSnapshot(collection(firebase().db, 'communityPosts'), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Post)).sort((a, b) => {
      const av = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      const bv = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      return bv - av;
    }));
  });
}

export async function createPost(input: { uid: string; authorName: string; body: string; kind: Post['kind'] }): Promise<void> {
  if (modeInfo.mode !== 'firebase') throw new Error('Community posts require a Firebase-enabled hosted build.');
  await addDoc(collection(firebase().db, 'communityPosts'), {
    ...input,
    body: input.body.trim().slice(0, 2000),
    likeCount: 0,
    createdAt: serverTimestamp(),
  });
}

export async function updatePost(id: string, body: string): Promise<void> {
  await updateDoc(doc(firebase().db, 'communityPosts', id), { body: body.trim().slice(0, 2000), updatedAt: serverTimestamp() });
}

export async function deletePost(id: string): Promise<void> {
  await deleteDoc(doc(firebase().db, 'communityPosts', id));
}

export function subscribeComments(postId: string, callback: (comments: CommunityComment[]) => void): () => void {
  if (modeInfo.mode !== 'firebase') return () => undefined;
  return onSnapshot(collection(firebase().db, 'communityPosts', postId, 'comments'), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as CommunityComment)));
  });
}

export async function createComment(postId: string, input: { uid: string; authorName: string; body: string }): Promise<void> {
  await addDoc(collection(firebase().db, 'communityPosts', postId, 'comments'), {
    ...input,
    body: input.body.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
  });
}

export async function toggleLike(postId: string, uid: string): Promise<void> {
  await setDoc(doc(firebase().db, 'communityPosts', postId, 'likes', uid), { uid, createdAt: serverTimestamp() });
}

export async function unlike(postId: string, uid: string): Promise<void> {
  await deleteDoc(doc(firebase().db, 'communityPosts', postId, 'likes', uid));
}

export async function reportCommunityContent(input: { targetType: 'post' | 'comment'; targetId: string; reason: string; uid: string }): Promise<void> {
  await addDoc(collection(firebase().db, 'communityReports'), {
    ...input,
    reason: input.reason.trim().slice(0, 500),
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

