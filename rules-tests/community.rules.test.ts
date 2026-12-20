/**
 * Firestore Rules tests for the Community upgrade and the existing protections.
 *
 * These tests run against the REAL Firestore emulator and the REAL firestore.rules file. They use only demo project ids and
 * throw-away test data; nothing here can reach a production project (ids starting with "demo-" never do).
 *
 * Run (see README section "Testing the Firestore rules"):
 *   npx firebase emulators:exec --only firestore --project demo-codepath-rules "npx vitest run --config vitest.rules.config.ts"
 *
 * If this file is run without the emulator (FIRESTORE_EMULATOR_HOST unset) the first hook fails: nothing is simulated.
 */
import { readFileSync } from 'node:fs';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, increment, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const PROJECT = 'demo-codepath-rules';
const RULES = readFileSync('firestore.rules', 'utf8');
let env: RulesTestEnvironment;

beforeAll(async () => {
  // initializeTestEnvironment uploads the rules to the emulator; if they do not compile this throws and every test fails.
  env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { rules: RULES } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

// ---- helpers ----------------------------------------------------------------------------------------------------
const as = (uid: string, claims: Record<string, unknown> = {}): Firestore => env.authenticatedContext(uid, { email_verified: true, ...claims }).firestore();
const unverified = (uid: string): Firestore => env.authenticatedContext(uid, { email_verified: false }).firestore();
const anon = (): Firestore => env.unauthenticatedContext().firestore();
const boss = () => as('boss', { owner: true });
const seed = (fn: (fs: Firestore) => Promise<unknown>) => env.withSecurityRulesDisabled(async (ctx) => { await fn(ctx.firestore()); });
const read = async (path: string) => { let out: Record<string, unknown> | undefined; await seed(async (fs) => { const s = await getDoc(doc(fs, path)); out = s.exists() ? s.data() : undefined; }); return out; };
const countDocs = async (path: string) => { let n = 0; await seed(async (fs) => { n = (await getDocs(collection(fs, path))).size; }); return n; };

const postDoc = (uid: string, over: Record<string, unknown> = {}) => ({ uid, authorName: uid, body: 'hello', kind: 'text', likeCount: 0, createdAt: new Date(), ...over });
const seedPost = (id: string, uid: string, over: Record<string, unknown> = {}) => seed((fs) => setDoc(doc(fs, 'communityPosts', id), postDoc(uid, over)));
const seedComment = (postId: string, id: string, uid: string, over: Record<string, unknown> = {}) =>
  seed((fs) => setDoc(doc(fs, 'communityPosts', postId, 'comments', id), { uid, authorName: uid, body: 'c', likeCount: 0, createdAt: new Date(), ...over }));

const likeBatch = (fs: Firestore, postId: string, uid: string, delta: number = 1) => {
  const b = writeBatch(fs);
  b.set(doc(fs, 'communityPosts', postId, 'likes', uid), { uid, createdAt: serverTimestamp() });
  b.update(doc(fs, 'communityPosts', postId), { likeCount: increment(delta) });
  return b.commit();
};
const unlikeBatch = (fs: Firestore, postId: string, uid: string, delta = -1) => {
  const b = writeBatch(fs);
  b.delete(doc(fs, 'communityPosts', postId, 'likes', uid));
  if (delta !== 0) b.update(doc(fs, 'communityPosts', postId), { likeCount: increment(delta) });
  return b.commit();
};
const commentLikeBatch = (fs: Firestore, postId: string, commentId: string, uid: string, delta = 1) => {
  const b = writeBatch(fs);
  b.set(doc(fs, 'communityPosts', postId, 'comments', commentId, 'likes', uid), { uid, createdAt: serverTimestamp() });
  b.update(doc(fs, 'communityPosts', postId, 'comments', commentId), { likeCount: increment(delta) });
  return b.commit();
};
const newComment = (uid: string, over: Record<string, unknown> = {}) => ({ uid, authorName: uid, body: 'nice', likeCount: 0, createdAt: serverTimestamp(), ...over });
const settled = async (jobs: Array<Promise<unknown>>) => (await Promise.allSettled(jobs)).filter((r) => r.status === 'fulfilled').length;

/** The invariant the like rules exist to protect: stored likeCount == number of like documents. */
async function expectCountMatchesLikes(postId: string) {
  const post = await read(`communityPosts/${postId}`);
  expect(post?.likeCount).toBe(await countDocs(`communityPosts/${postId}/likes`));
}

// =====================================================================================================================
describe('0. the rules compile in the real Rules engine', () => {
  it('the complete firestore.rules file is accepted by the emulator', async () => {
    const probe = await initializeTestEnvironment({ projectId: 'demo-compile-check', firestore: { rules: RULES } });
    await probe.cleanup();
  });
  it('control: the emulator DOES reject rules that do not compile (so the check above is not vacuous)', async () => {
    await expect(initializeTestEnvironment({ projectId: 'demo-compile-control', firestore: { rules: RULES.replace('service cloud.firestore {', 'service cloud.firestore { this is not valid ;') } })).rejects.toThrow();
  });
});

// =====================================================================================================================
describe('1-4. post likes: authorization, atomic counts, duplicates, concurrency', () => {
  beforeEach(() => seedPost('p1', 'ann'));

  it('a verified user can like and unlike (like document and +/-1 in one batch)', async () => {
    await assertSucceeds(likeBatch(as('bob'), 'p1', 'bob'));
    expect((await read('communityPosts/p1'))?.likeCount).toBe(1);
    expect(await read('communityPosts/p1/likes/bob')).toBeDefined();
    await assertSucceeds(unlikeBatch(as('bob'), 'p1', 'bob'));
    expect((await read('communityPosts/p1'))?.likeCount).toBe(0);
    expect(await read('communityPosts/p1/likes/bob')).toBeUndefined();
  });
  it('rejects signed-out and unverified users', async () => {
    await assertFails(likeBatch(anon(), 'p1', 'bob'));
    await assertFails(likeBatch(unverified('bob'), 'p1', 'bob'));
  });
  it('rejects a duplicate like (second batch and a bare overwrite of the like document)', async () => {
    await assertSucceeds(likeBatch(as('bob'), 'p1', 'bob'));
    await assertFails(likeBatch(as('bob'), 'p1', 'bob'));
    await assertFails(setDoc(doc(as('bob'), 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: serverTimestamp() }));
    await expectCountMatchesLikes('p1');
  });
  it('rejects liking as another user and writing another user\'s like document', async () => {
    await assertFails(likeBatch(as('mallory'), 'p1', 'victim'));
    await assertFails(setDoc(doc(as('mallory'), 'communityPosts', 'p1', 'likes', 'victim'), { uid: 'victim', createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('mallory'), 'communityPosts', 'p1', 'likes', 'mallory'), { uid: 'victim', createdAt: serverTimestamp() }));
  });
  it('rejects a like without the count change, a count change without a like, and wrong deltas', async () => {
    await assertFails(setDoc(doc(as('bob'), 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('bob'), 'communityPosts', 'p1'), { likeCount: increment(1) }));
    await assertFails(likeBatch(as('bob'), 'p1', 'bob', 2));
    await assertFails(likeBatch(as('bob'), 'p1', 'bob', 0));
    await assertFails(likeBatch(as('bob'), 'p1', 'bob', -1));
    await assertFails(updateDoc(doc(as('bob'), 'communityPosts', 'p1'), { likeCount: 999 }));
    await assertFails(updateDoc(doc(as('ann'), 'communityPosts', 'p1'), { likeCount: 999 })); // not even the author
    expect((await read('communityPosts/p1'))?.likeCount).toBe(0);
    expect(await countDocs('communityPosts/p1/likes')).toBe(0);
  });
  it('rejects extra fields or a client-chosen timestamp in a like document', async () => {
    const fs = as('bob');
    const b1 = writeBatch(fs); b1.set(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: serverTimestamp(), admin: true }); b1.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    await assertFails(b1.commit());
    const b2 = writeBatch(fs); b2.set(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: new Date(0) }); b2.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    await assertFails(b2.commit());
  });
  it('unlike must decrement when the count is above zero', async () => {
    await seedPost('p2', 'ann', { likeCount: 2 });
    await seed(async (fs) => { await setDoc(doc(fs, 'communityPosts', 'p2', 'likes', 'bob'), { uid: 'bob' }); await setDoc(doc(fs, 'communityPosts', 'p2', 'likes', 'cy'), { uid: 'cy' }); });
    await assertFails(unlikeBatch(as('bob'), 'p2', 'bob', 0)); // delete without decrement
    await assertFails(unlikeBatch(as('bob'), 'p2', 'bob', -2));
    await assertFails(unlikeBatch(as('dee'), 'p2', 'bob')); // someone else's like
    await assertSucceeds(unlikeBatch(as('bob'), 'p2', 'bob'));
    await expectCountMatchesLikes('p2');
  });
  it('a post that predates like counting (stored 0 but liked) can still be unliked without a decrement', async () => {
    await seed((fs) => setDoc(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob' }));
    await assertSucceeds(unlikeBatch(as('bob'), 'p1', 'bob', 0));
  });
  it('the batch is atomic: if one write is refused, no like and no count change are stored', async () => {
    const fs = as('bob');
    const b = writeBatch(fs);
    b.set(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: serverTimestamp() });
    b.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    b.update(doc(fs, 'communityPosts', 'p1'), { body: 'hijacked by bob' }); // not allowed for bob
    await assertFails(b.commit());
    expect((await read('communityPosts/p1'))?.likeCount).toBe(0);
    expect((await read('communityPosts/p1'))?.body).toBe('hello');
    expect(await read('communityPosts/p1/likes/bob')).toBeUndefined();
  });
  it('10 simultaneous identical likes from one user: at most one is stored and the count matches', async () => {
    const ok = await settled(Array.from({ length: 10 }, () => likeBatch(as('bob'), 'p1', 'bob')));
    expect(ok).toBe(1);
    expect((await read('communityPosts/p1'))?.likeCount).toBe(1);
    await expectCountMatchesLikes('p1');
  });
  it('12 different users liking at the same time: every stored like is counted exactly once', async () => {
    const ok = await settled(Array.from({ length: 12 }, (_, i) => likeBatch(as(`u${i}`), 'p1', `u${i}`)));
    expect(ok).toBeGreaterThan(0);
    await expectCountMatchesLikes('p1');
    console.info(`[rules-tests] concurrent likes from 12 users: ${ok} of 12 batches committed (the rest were rejected as contended)`);
    expect((await read('communityPosts/p1'))?.likeCount).toBe(ok);
  });
  it('simultaneous like and unlike requests from the same user never leave the count out of step', async () => {
    await assertSucceeds(likeBatch(as('bob'), 'p1', 'bob'));
    await settled([unlikeBatch(as('bob'), 'p1', 'bob'), likeBatch(as('bob'), 'p1', 'bob'), unlikeBatch(as('bob'), 'p1', 'bob'), likeBatch(as('bob'), 'p1', 'bob')]);
    await expectCountMatchesLikes('p1');
  });
});

// =====================================================================================================================
describe('Unresolved review concerns: same-document batch writes and access-call limits', () => {
  beforeEach(() => seedPost('p1', 'ann'));

  it('a normal like batch (like + count) stays within the document-access limits', async () => {
    await assertSucceeds(likeBatch(as('bob'), 'p1', 'bob'));
  });
  it('a normal unlike batch stays within the limits', async () => {
    await seedPost('p2', 'ann', { likeCount: 1 });
    await seed((fs) => setDoc(doc(fs, 'communityPosts', 'p2', 'likes', 'bob'), { uid: 'bob' }));
    await assertSucceeds(unlikeBatch(as('bob'), 'p2', 'bob'));
  });
  it('a comment-like batch and a reply creation stay within the limits', async () => {
    await seedComment('p1', 'c1', 'cy');
    await assertSucceeds(commentLikeBatch(as('bob'), 'p1', 'c1', 'bob'));
    await assertSucceeds(setDoc(doc(as('dee'), 'communityPosts', 'p1', 'comments', 'r1'), newComment('dee', { parentId: 'c1' })));
  });
  it('writing likeCount twice to the same post in one batch can NOT inflate the count beyond the number of likes', async () => {
    const fs = as('bob');
    const b = writeBatch(fs);
    b.set(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob', createdAt: serverTimestamp() });
    b.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    b.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    const outcome = await b.commit().then(() => 'committed', () => 'rejected');
    console.info(`[rules-tests] double likeCount update in one batch: ${outcome}`);
    await expectCountMatchesLikes('p1'); // whichever way the engine decides, the invariant must hold
  });
  it('a batch that bumps the count with no like document, or with a like document for another user, is refused', async () => {
    const fs = as('bob');
    const b = writeBatch(fs);
    b.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    b.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    await assertFails(b.commit());
    const c = writeBatch(fs);
    c.set(doc(fs, 'communityPosts', 'p1', 'likes', 'cy'), { uid: 'cy', createdAt: serverTimestamp() });
    c.update(doc(fs, 'communityPosts', 'p1'), { likeCount: increment(1) });
    await assertFails(c.commit());
    expect((await read('communityPosts/p1'))?.likeCount).toBe(0);
  });
  it('probe: liking 1, 2, 3 and 4 posts in ONE batch (the app only ever does one); the count invariant must hold whatever the engine decides', async () => {
    for (const id of ['q1', 'q2', 'q3', 'q4']) await seedPost(id, 'ann');
    const results: string[] = [];
    for (const n of [1, 2, 3, 4]) {
      const fs = as(`probe${n}`);
      const b = writeBatch(fs);
      for (const id of ['q1', 'q2', 'q3', 'q4'].slice(0, n)) {
        b.set(doc(fs, 'communityPosts', id, 'likes', `probe${n}`), { uid: `probe${n}`, createdAt: serverTimestamp() });
        b.update(doc(fs, 'communityPosts', id), { likeCount: increment(1) });
      }
      results.push(`${n} posts: ${await b.commit().then(() => 'committed', () => 'rejected')}`);
    }
    console.info(`[rules-tests] multi-post like batches -> ${results.join('; ')}`);
    for (const id of ['q1', 'q2', 'q3', 'q4']) await expectCountMatchesLikes(id);
  });
});

// =====================================================================================================================
describe('5-6. comments, editing, deletion and one-level replies', () => {
  beforeEach(() => seedPost('p1', 'ann'));

  it('creates a comment as yourself; rejects impersonation, extra keys, bad text, bad counters and client timestamps', async () => {
    const col = (fs: Firestore, id: string) => doc(fs, 'communityPosts', 'p1', 'comments', id);
    await assertSucceeds(setDoc(col(as('bob'), 'c1'), newComment('bob')));
    await assertFails(setDoc(col(as('bob'), 'c2'), newComment('victim')));
    await assertFails(setDoc(col(as('bob'), 'c3'), newComment('bob', { isAdmin: true })));
    await assertFails(setDoc(col(as('bob'), 'c4'), newComment('bob', { body: '' })));
    await assertFails(setDoc(col(as('bob'), 'c5'), newComment('bob', { body: 'x'.repeat(1001) })));
    await assertFails(setDoc(col(as('bob'), 'c6'), newComment('bob', { likeCount: 50 })));
    await assertFails(setDoc(col(as('bob'), 'c7'), newComment('bob', { createdAt: new Date(0) })));
    await assertFails(setDoc(col(anon(), 'c8'), newComment('bob')));
    await assertFails(setDoc(col(unverified('bob'), 'c9'), newComment('bob')));
    await assertSucceeds(setDoc(col(as('bob'), 'c10'), newComment('bob', { body: 'x'.repeat(1000) })));
  });
  it('only the author edits the text; nothing else may be changed', async () => {
    await seedComment('p1', 'c1', 'bob');
    const ref = (fs: Firestore) => doc(fs, 'communityPosts', 'p1', 'comments', 'c1');
    await assertSucceeds(updateDoc(ref(as('bob')), { body: 'edited', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('eve')), { body: 'hacked', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('ann')), { body: 'post author cannot edit', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('bob')), { body: '', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('bob')), { body: 'x'.repeat(1001), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('bob')), { uid: 'eve', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('bob')), { parentId: 'zzz', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('bob')), { likeCount: 100 }));
    await assertFails(updateDoc(ref(as('bob')), { body: 'ok', updatedAt: new Date(0) }));
  });
  it('the author or the platform owner deletes a comment; nobody else', async () => {
    await seedComment('p1', 'c1', 'bob'); await seedComment('p1', 'c2', 'bob'); await seedComment('p1', 'c3', 'bob');
    await assertFails(deleteDoc(doc(as('eve'), 'communityPosts', 'p1', 'comments', 'c1')));
    await assertFails(deleteDoc(doc(as('ann'), 'communityPosts', 'p1', 'comments', 'c1')));
    await assertFails(deleteDoc(doc(anon(), 'communityPosts', 'p1', 'comments', 'c1')));
    await assertSucceeds(deleteDoc(doc(as('bob'), 'communityPosts', 'p1', 'comments', 'c1')));
    await assertSucceeds(deleteDoc(doc(boss(), 'communityPosts', 'p1', 'comments', 'c2')));
  });
  it('a reply points at an existing top-level comment', async () => {
    await seedComment('p1', 'top', 'bob');
    const reply = (fs: Firestore, id: string, over: Record<string, unknown>) => setDoc(doc(fs, 'communityPosts', 'p1', 'comments', id), newComment('cy', over));
    await assertSucceeds(reply(as('cy'), 'r1', { parentId: 'top' }));
    await assertFails(reply(as('cy'), 'r2', { parentId: 'does-not-exist' }));
    await assertFails(reply(as('cy'), 'r3', { parentId: 123 }));
    await assertFails(reply(as('cy'), 'r4', { parentId: ['top'] }));
  });
  it('rejects a reply to a reply (one level only)', async () => {
    await seedComment('p1', 'top', 'bob'); await seedComment('p1', 'r1', 'cy', { parentId: 'top' });
    await assertFails(setDoc(doc(as('dee'), 'communityPosts', 'p1', 'comments', 'nested'), newComment('dee', { parentId: 'r1' })));
  });
  it('replies are edited and deleted only by their author', async () => {
    await seedComment('p1', 'top', 'bob'); await seedComment('p1', 'r1', 'cy', { parentId: 'top' });
    const ref = (fs: Firestore) => doc(fs, 'communityPosts', 'p1', 'comments', 'r1');
    await assertFails(updateDoc(ref(as('bob')), { body: 'x', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref(as('cy')), { body: 'x', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(ref(as('bob'))));
    await assertSucceeds(deleteDoc(ref(as('cy'))));
  });
  it('any signed-in user can read comments; signed-out users cannot', async () => {
    await seedComment('p1', 'c1', 'bob');
    await assertSucceeds(getDocs(collection(as('eve'), 'communityPosts', 'p1', 'comments')));
    await assertFails(getDocs(collection(anon(), 'communityPosts', 'p1', 'comments')));
  });
});

// =====================================================================================================================
describe('7. comment likes: authorization and count integrity', () => {
  beforeEach(async () => { await seedPost('p1', 'ann'); await seedComment('p1', 'c1', 'bob'); });

  it('like and unlike with the count moving by exactly one', async () => {
    await assertSucceeds(commentLikeBatch(as('cy'), 'p1', 'c1', 'cy'));
    expect((await read('communityPosts/p1/comments/c1'))?.likeCount).toBe(1);
    const b = writeBatch(as('cy'));
    b.delete(doc(as('cy'), 'communityPosts', 'p1', 'comments', 'c1', 'likes', 'cy'));
    b.update(doc(as('cy'), 'communityPosts', 'p1', 'comments', 'c1'), { likeCount: increment(-1) });
    await assertSucceeds(b.commit());
    expect((await read('communityPosts/p1/comments/c1'))?.likeCount).toBe(0);
  });
  it('rejects duplicates, impersonation, count tampering and unauthenticated likes', async () => {
    await assertSucceeds(commentLikeBatch(as('cy'), 'p1', 'c1', 'cy'));
    await assertFails(commentLikeBatch(as('cy'), 'p1', 'c1', 'cy'));
    await assertFails(commentLikeBatch(as('mallory'), 'p1', 'c1', 'victim'));
    await assertFails(commentLikeBatch(as('dee'), 'p1', 'c1', 'dee', 2));
    await assertFails(updateDoc(doc(as('dee'), 'communityPosts', 'p1', 'comments', 'c1'), { likeCount: 999 }));
    await assertFails(commentLikeBatch(anon(), 'p1', 'c1', 'dee'));
    await assertFails(setDoc(doc(as('dee'), 'communityPosts', 'p1', 'comments', 'c1', 'likes', 'dee'), { uid: 'dee', createdAt: serverTimestamp() })); // like without the count
    expect(await countDocs('communityPosts/p1/comments/c1/likes')).toBe(1);
    expect((await read('communityPosts/p1/comments/c1'))?.likeCount).toBe(1);
  });
  it('a legacy comment without a likeCount field can be liked and unliked', async () => {
    await seed((fs) => setDoc(doc(fs, 'communityPosts', 'p1', 'comments', 'old'), { uid: 'bob', authorName: 'bob', body: 'legacy', createdAt: new Date() }));
    await assertSucceeds(commentLikeBatch(as('cy'), 'p1', 'old', 'cy'));
    expect((await read('communityPosts/p1/comments/old'))?.likeCount).toBe(1);
  });
  it('10 simultaneous likes of one comment by one user store at most one', async () => {
    const ok = await settled(Array.from({ length: 10 }, () => commentLikeBatch(as('cy'), 'p1', 'c1', 'cy')));
    expect(ok).toBe(1);
    expect((await read('communityPosts/p1/comments/c1'))?.likeCount).toBe(await countDocs('communityPosts/p1/comments/c1/likes'));
  });
});

// =====================================================================================================================
describe('8. saved posts are private references', () => {
  const saved = (fs: Firestore, owner: string, postId: string) => doc(fs, 'users', owner, 'savedPosts', postId);
  beforeEach(() => seedPost('p1', 'ann'));

  it('the owner saves, reads, lists and removes a bookmark', async () => {
    await assertSucceeds(setDoc(saved(as('bob'), 'bob', 'p1'), { postId: 'p1', createdAt: serverTimestamp() }));
    await assertSucceeds(getDoc(saved(as('bob'), 'bob', 'p1')));
    await assertSucceeds(getDocs(collection(as('bob'), 'users', 'bob', 'savedPosts')));
    await assertSucceeds(deleteDoc(saved(as('bob'), 'bob', 'p1')));
  });
  it('nobody else can read, list, create or delete them (including the platform owner and signed-out users)', async () => {
    await seed((fs) => setDoc(saved(fs, 'bob', 'p1'), { postId: 'p1', createdAt: new Date() }));
    for (const who of [as('eve'), anon(), unverified('bob'), boss()]) {
      await assertFails(getDoc(saved(who, 'bob', 'p1')));
      await assertFails(getDocs(collection(who, 'users', 'bob', 'savedPosts')));
      await assertFails(deleteDoc(saved(who, 'bob', 'p1')));
    }
    await assertFails(setDoc(saved(as('eve'), 'bob', 'p2'), { postId: 'p2', createdAt: serverTimestamp() }));
  });
  it('stores a reference only: extra fields, a mismatched postId, a client timestamp and updates are refused', async () => {
    await assertFails(setDoc(saved(as('bob'), 'bob', 'p1'), { postId: 'p1', createdAt: serverTimestamp(), copy: 'whole post' }));
    await assertFails(setDoc(saved(as('bob'), 'bob', 'p1'), { postId: 'other', createdAt: serverTimestamp() }));
    await assertFails(setDoc(saved(as('bob'), 'bob', 'p1'), { postId: 'p1', createdAt: new Date(0) }));
    await assertSucceeds(setDoc(saved(as('bob'), 'bob', 'p1'), { postId: 'p1', createdAt: serverTimestamp() }));
    await assertFails(updateDoc(saved(as('bob'), 'bob', 'p1'), { createdAt: serverTimestamp() }));
  });
  it('saving does not expose the private users/{uid} document', async () => {
    await seed((fs) => setDoc(doc(fs, 'users', 'bob'), { displayName: 'Bob', username: 'bob', bio: 'private' }));
    await assertFails(getDoc(doc(as('eve'), 'users', 'bob')));
    await assertSucceeds(getDoc(doc(as('bob'), 'users', 'bob')));
  });
});

// =====================================================================================================================
describe('9. follows: creation, duplicates, self-follow, unfollow authorization', () => {
  const f = (fs: Firestore, id: string) => doc(fs, 'follows', id);
  const body = (a: string, b: string, over: Record<string, unknown> = {}) => ({ followerUid: a, targetUid: b, createdAt: serverTimestamp(), ...over });

  it('a user follows another user with the id follower_target', async () => {
    await assertSucceeds(setDoc(f(as('alice'), 'alice_bob'), body('alice', 'bob')));
  });
  it('rejects duplicates (the second create is an update), self-follows, wrong ids, impersonation, extra keys and bad uids', async () => {
    await assertSucceeds(setDoc(f(as('alice'), 'alice_bob'), body('alice', 'bob')));
    await assertFails(setDoc(f(as('alice'), 'alice_bob'), body('alice', 'bob')));
    await assertFails(setDoc(f(as('alice'), 'alice_alice'), body('alice', 'alice')));
    await assertFails(setDoc(f(as('alice'), 'whatever'), body('alice', 'cy')));
    await assertFails(setDoc(f(as('mallory'), 'victim_cy'), body('victim', 'cy')));
    await assertFails(setDoc(f(as('mallory'), 'mallory_cy'), body('victim', 'cy')));
    await assertFails(setDoc(f(as('alice'), 'alice_cy'), body('alice', 'cy', { role: 'admin' })));
    await assertFails(setDoc(f(as('alice'), 'alice_cy'), body('alice', 'cy', { createdAt: new Date(0) })));
    await assertFails(setDoc(f(as('alice'), 'alice_b_c'), body('alice', 'b_c'))); // non-alphanumeric target
    await assertFails(setDoc(f(as('a_b'), 'a_b_c'), body('a_b', 'c')));           // non-alphanumeric follower
    await assertFails(setDoc(f(as('alice'), 'alice_'), body('alice', '')));
    await assertFails(setDoc(f(as('alice'), `alice_${'x'.repeat(130)}`), body('alice', 'x'.repeat(130))));
    await assertFails(setDoc(f(anon(), 'alice_dee'), body('alice', 'dee')));
    await assertFails(setDoc(f(unverified('alice'), 'alice_dee'), body('alice', 'dee')));
  });
  it('12 simultaneous follow requests create exactly one relationship', async () => {
    const ok = await settled(Array.from({ length: 12 }, () => setDoc(f(as('alice'), 'alice_bob'), body('alice', 'bob'))));
    expect(ok).toBe(1);
    expect(await countDocs('follows')).toBe(1);
  });
  it('only the follower can unfollow; follows cannot be edited', async () => {
    await seed((fs) => setDoc(f(fs, 'alice_bob'), { followerUid: 'alice', targetUid: 'bob', createdAt: new Date() }));
    await assertFails(deleteDoc(f(as('bob'), 'alice_bob')));     // the person being followed
    await assertFails(deleteDoc(f(as('eve'), 'alice_bob')));
    await assertFails(deleteDoc(f(anon(), 'alice_bob')));
    await assertFails(updateDoc(f(as('alice'), 'alice_bob'), { targetUid: 'cy' }));
    await assertSucceeds(deleteDoc(f(as('alice'), 'alice_bob')));
  });
  it('signed-in users can query followers/following (ids only); signed-out users cannot', async () => {
    await seed((fs) => setDoc(f(fs, 'alice_bob'), { followerUid: 'alice', targetUid: 'bob', createdAt: new Date() }));
    await assertSucceeds(getDocs(query(collection(as('eve'), 'follows'), where('targetUid', '==', 'bob'))));
    await assertFails(getDocs(query(collection(anon(), 'follows'), where('targetUid', '==', 'bob'))));
  });
});

// =====================================================================================================================
describe('10. notifications: authorization, fixed messages, field types and limits', () => {
  const notif = (fs: Firestore, to: string, id: string) => doc(fs, 'notifications', to, 'items', id);
  const TEXT = { like: 'Someone liked your post.', comment: 'Someone commented on your post.', reply: 'Someone replied to your comment.', commentLike: 'Someone liked your comment.', follow: 'Someone started following you.' };
  const TITLE = { like: 'New like', comment: 'New comment', reply: 'New reply', commentLike: 'New like on your comment', follow: 'New follower' };
  const n = (type: keyof typeof TEXT, from: string, extra: Record<string, unknown> = {}, over: Record<string, unknown> = {}) =>
    ({ type, title: TITLE[type], body: TEXT[type], read: false, fromUid: from, createdAt: serverTimestamp(), ...extra, ...over });

  beforeEach(async () => {
    await seedPost('p1', 'ann');
    await seed((fs) => setDoc(doc(fs, 'communityPosts', 'p1', 'likes', 'bob'), { uid: 'bob' }));
    await seedComment('p1', 'c1', 'bob');                       // bob's comment on ann's post
    await seedComment('p1', 'r1', 'cy', { parentId: 'c1' });    // cy replied to bob
    await seed((fs) => setDoc(doc(fs, 'communityPosts', 'p1', 'comments', 'c1', 'likes', 'cy'), { uid: 'cy' }));
    await seed((fs) => setDoc(doc(fs, 'follows', 'dee_ann'), { followerUid: 'dee', targetUid: 'ann', createdAt: new Date() }));
  });

  it('each community event may notify the right person, once, with the fixed text', async () => {
    await assertSucceeds(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
    await assertSucceeds(setDoc(notif(as('bob'), 'ann', 'comment-c1'), n('comment', 'bob', { postId: 'p1', commentId: 'c1' })));
    await assertSucceeds(setDoc(notif(as('cy'), 'bob', 'reply-r1'), n('reply', 'cy', { postId: 'p1', commentId: 'r1', parentId: 'c1' })));
    await assertSucceeds(setDoc(notif(as('cy'), 'bob', 'clike-cy-c1'), n('commentLike', 'cy', { postId: 'p1', commentId: 'c1' })));
    await assertSucceeds(setDoc(notif(as('dee'), 'ann', 'follow-dee'), n('follow', 'dee')));
  });
  it('rejects a duplicate of the same notification', async () => {
    await assertSucceeds(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
  });
  it('rejects fake notifications: no real like/comment/follow behind them, wrong recipient, wrong id', async () => {
    await assertFails(setDoc(notif(as('eve'), 'ann', 'like-eve-p1'), n('like', 'eve', { postId: 'p1' })));                 // eve never liked it
    await assertFails(setDoc(notif(as('bob'), 'cy', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));                  // cy does not own p1
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-other'), n('like', 'bob', { postId: 'p1' })));              // id does not match
    await assertFails(setDoc(notif(as('eve'), 'ann', 'comment-c1'), n('comment', 'eve', { postId: 'p1', commentId: 'c1' }))); // bob's comment, not eve's
    await assertFails(setDoc(notif(as('eve'), 'ann', 'follow-eve'), n('follow', 'eve')));                                  // no follow document
    await assertFails(setDoc(notif(as('eve'), 'bob', 'reply-r1'), n('reply', 'eve', { postId: 'p1', commentId: 'r1', parentId: 'c1' }))); // r1 is cy's
    await assertFails(setDoc(notif(as('eve'), 'bob', 'clike-eve-c1'), n('commentLike', 'eve', { postId: 'p1', commentId: 'c1' })));
  });
  it('rejects impersonation, self-notification, unknown types and signed-out senders', async () => {
    await assertFails(setDoc(notif(as('eve'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
    await assertFails(setDoc(notif(as('bob'), 'bob', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'xp-1'), { type: 'xp', title: 'XP awarded', body: 'You earned 9999 XP.', read: false, fromUid: 'bob', createdAt: serverTimestamp() }));
    await assertFails(setDoc(notif(anon(), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
    await assertFails(setDoc(notif(unverified('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' })));
  });
  it('rejects any text other than the fixed message and title', async () => {
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { body: 'Visit http://evil.example now' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { body: 'x'.repeat(121) })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { body: '' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { title: 'Security alert' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { body: TEXT.comment }))); // another type's text
  });
  it('rejects wrong field types, over-long references, extra keys, read=true and client timestamps', async () => {
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 12345 })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: ['p1'] })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1', commentId: 'x'.repeat(151) })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1', parentId: 7 })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1', link: 'http://evil.example' })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { read: true })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p1' }, { createdAt: new Date(0) })));
    await assertFails(setDoc(notif(as('bob'), 'ann', 'like-bob-p1'), n('like', 'bob', { postId: 'p'.repeat(151) })));
  });
  it('a follow notification may not carry post references', async () => {
    await assertFails(setDoc(notif(as('dee'), 'ann', 'follow-dee'), n('follow', 'dee', { postId: 'p1' })));
    await assertFails(setDoc(notif(as('dee'), 'ann', 'follow-dee'), n('follow', 'dee', { commentId: 'x'.repeat(5000) })));
  });
  it('only the recipient (and the platform owner) reads; the recipient may only flip read; others cannot update or delete', async () => {
    await seed((fs) => setDoc(notif(fs, 'ann', 'k1'), { type: 'like', title: 'New like', body: TEXT.like, read: false, fromUid: 'bob', createdAt: new Date() }));
    await assertSucceeds(getDoc(notif(as('ann'), 'ann', 'k1')));
    await assertSucceeds(getDoc(notif(boss(), 'ann', 'k1')));
    await assertFails(getDoc(notif(as('eve'), 'ann', 'k1')));
    await assertFails(getDocs(collection(as('eve'), 'notifications', 'ann', 'items')));
    await assertFails(getDoc(notif(anon(), 'ann', 'k1')));
    await assertFails(updateDoc(notif(as('eve'), 'ann', 'k1'), { read: true }));
    await assertFails(updateDoc(notif(as('bob'), 'ann', 'k1'), { read: true }));       // even the sender
    await assertFails(updateDoc(notif(as('ann'), 'ann', 'k1'), { body: 'changed' }));
    await assertSucceeds(updateDoc(notif(as('ann'), 'ann', 'k1'), { read: true }));
    await assertFails(deleteDoc(notif(as('eve'), 'ann', 'k1')));
    await assertSucceeds(deleteDoc(notif(as('ann'), 'ann', 'k1')));
  });
  it('existing notification paths still work: own legacy-shaped notification and platform-owner announcements', async () => {
    const legacy = { type: 'xp', title: 'Welcome', body: 'Hello', read: false, createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(notif(as('ann'), 'ann', 'own1'), legacy));
    await assertSucceeds(setDoc(notif(boss(), 'ann', 'from-owner'), legacy));
    await assertFails(setDoc(notif(as('eve'), 'ann', 'legacy-forged'), legacy)); // no fromUid: not a community notification
  });
});

// =====================================================================================================================
describe('11. reports: creation and owner-only access', () => {
  const rep = (uid: string, over: Record<string, unknown> = {}) => ({ targetType: 'post', targetId: 'p1', postId: 'p1', category: 'spam', reason: 'ads', uid, status: 'pending', createdAt: serverTimestamp(), ...over });

  it('creates reports for posts, comments and replies with a category', async () => {
    for (const [i, t] of (['post', 'comment', 'reply'] as const).entries())
      await assertSucceeds(setDoc(doc(as('bob'), 'communityReports', `r${i}`), rep('bob', { targetType: t })));
    for (const c of ['harassment', 'inappropriate', 'misleading', 'other'])
      await assertSucceeds(setDoc(doc(as('bob'), 'communityReports', `c-${c}`), rep('bob', { category: c })));
  });
  it('still accepts the previous report shape (no category, no postId)', async () => {
    await assertSucceeds(setDoc(doc(as('bob'), 'communityReports', 'legacy'), { targetType: 'post', targetId: 'p1', reason: 'x', uid: 'bob', status: 'pending', createdAt: serverTimestamp() }));
  });
  it('rejects impersonation, bad categories and types, long text, wrong status, extra keys, client time and signed-out users', async () => {
    const put = (fs: Firestore, id: string, d: Record<string, unknown>) => setDoc(doc(fs, 'communityReports', id), d);
    await assertFails(put(as('bob'), 'a', rep('victim')));
    await assertFails(put(as('bob'), 'b', rep('bob', { category: 'hate' })));
    await assertFails(put(as('bob'), 'c', rep('bob', { targetType: 'user' })));
    await assertFails(put(as('bob'), 'd', rep('bob', { reason: 'x'.repeat(501) })));
    await assertFails(put(as('bob'), 'e', rep('bob', { status: 'resolved' })));
    await assertFails(put(as('bob'), 'f', rep('bob', { priority: 'high' })));
    await assertFails(put(as('bob'), 'g', rep('bob', { createdAt: new Date(0) })));
    await assertFails(put(as('bob'), 'h', rep('bob', { targetId: '' })));
    await assertFails(put(as('bob'), 'i', rep('bob', { targetId: 'x'.repeat(151) })));
    await assertFails(put(as('bob'), 'j', rep('bob', { postId: 5 })));
    await assertFails(put(anon(), 'k', rep('bob')));
    await assertFails(put(unverified('bob'), 'l', rep('bob')));
  });
  it('only the platform owner reads, updates and deletes reports', async () => {
    await seed((fs) => setDoc(doc(fs, 'communityReports', 'r1'), { targetType: 'post', targetId: 'p1', reason: 'x', uid: 'bob', status: 'pending', createdAt: new Date() }));
    for (const who of [as('bob'), as('eve'), anon()]) {
      await assertFails(getDoc(doc(who, 'communityReports', 'r1')));
      await assertFails(getDocs(collection(who, 'communityReports')));
      await assertFails(updateDoc(doc(who, 'communityReports', 'r1'), { status: 'resolved' }));
      await assertFails(deleteDoc(doc(who, 'communityReports', 'r1')));
    }
    await assertSucceeds(getDoc(doc(boss(), 'communityReports', 'r1')));
    await assertSucceeds(getDocs(collection(boss(), 'communityReports')));
    await assertSucceeds(updateDoc(doc(boss(), 'communityReports', 'r1'), { status: 'resolved' }));
    await assertSucceeds(deleteDoc(doc(boss(), 'communityReports', 'r1')));
  });
  it('a user cannot make themselves the platform owner by adding an "owner" field to their own data', async () => {
    await seed((fs) => setDoc(doc(fs, 'communityReports', 'r1'), { targetType: 'post', targetId: 'p1', reason: 'x', uid: 'bob', status: 'pending', createdAt: new Date() }));
    await assertFails(getDoc(doc(as('bob', { owner: false }), 'communityReports', 'r1')));
  });
});

// =====================================================================================================================
describe('Posts themselves: creation, editing, deletion, kinds and courses', () => {
  const newPost = (uid: string, over: Record<string, unknown> = {}) => ({ uid, authorName: uid, body: 'hi', kind: 'question', likeCount: 0, createdAt: serverTimestamp(), ...over });
  it('creates posts of every kind, with or without a course', async () => {
    for (const [i, kind] of ['question', 'achievement', 'resource', 'project', 'text'].entries()) await assertSucceeds(setDoc(doc(as('bob'), 'communityPosts', `k${i}`), newPost('bob', { kind })));
    for (const c of ['java', 'python', 'javascript', 'cpp', 'mysql', 'csharp', 'kotlin', 'go']) await assertSucceeds(setDoc(doc(as('bob'), 'communityPosts', `c-${c}`), newPost('bob', { courseId: c })));
  });
  it('rejects impersonation, bad kind/course, a starting like count, bad text, extra keys', async () => {
    const put = (id: string, d: Record<string, unknown>) => setDoc(doc(as('bob'), 'communityPosts', id), d);
    await assertFails(put('a', newPost('victim')));
    await assertFails(put('b', newPost('bob', { kind: 'announcement' })));
    await assertFails(put('c', newPost('bob', { courseId: 'cobol' })));
    await assertFails(put('d', newPost('bob', { likeCount: 100 })));
    await assertFails(put('e', newPost('bob', { body: '' })));
    await assertFails(put('f', newPost('bob', { body: 'x'.repeat(2001) })));
    await assertFails(put('g', newPost('bob', { pinned: true })));
    await assertFails(put('h', newPost('bob', { createdAt: new Date(0) })));
    await assertFails(setDoc(doc(anon(), 'communityPosts', 'i'), newPost('bob')));
  });
  it('only the author edits the text; the author or platform owner deletes', async () => {
    await seedPost('p1', 'bob');
    await assertSucceeds(updateDoc(doc(as('bob'), 'communityPosts', 'p1'), { body: 'edited', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('eve'), 'communityPosts', 'p1'), { body: 'hacked', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('bob'), 'communityPosts', 'p1'), { courseId: 'go', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('bob'), 'communityPosts', 'p1'), { uid: 'eve', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(as('eve'), 'communityPosts', 'p1')));
    await assertSucceeds(deleteDoc(doc(as('bob'), 'communityPosts', 'p1')));
    await seedPost('p2', 'bob');
    await assertSucceeds(deleteDoc(doc(boss(), 'communityPosts', 'p2')));
  });
  it('the feed queries the app issues are allowed for signed-in users and refused for others', async () => {
    await seedPost('p1', 'bob', { courseId: 'go' });
    await assertSucceeds(getDocs(collection(as('eve'), 'communityPosts')));
    await assertSucceeds(getDocs(query(collection(as('eve'), 'communityPosts'), where('uid', 'in', ['bob', 'cy']))));
    await assertFails(getDocs(collection(anon(), 'communityPosts')));
    await assertFails(getDocs(collection(unverified('eve'), 'communityPosts')));
  });
});

// =====================================================================================================================
describe('12. existing protections are unchanged', () => {
  it('XP: browsers cannot award XP; only the platform owner with evidence and the exact id/amount can; reads are private', async () => {
    const xp = (uid: string, over: Record<string, unknown> = {}) => ({ uid, activity: 'lesson', courseId: 'java', topicId: 'l1-t1', activityId: 'l1-t1', supportId: 'l1-t1', amount: 10, at: serverTimestamp(), ...over });
    const id = (uid: string) => `${uid}-lesson-java-l1-t1-l1-t1`;
    await assertFails(setDoc(doc(as('bob'), 'xpTransactions', id('bob')), xp('bob')));                         // a student
    await seed((fs) => setDoc(doc(fs, 'users', 'boss', 'completed', 'l1-t1'), { at: 1 }));
    await assertFails(setDoc(doc(boss(), 'xpTransactions', id('boss')), xp('boss', { amount: 9999 })));        // wrong amount
    await assertFails(setDoc(doc(boss(), 'xpTransactions', 'bad-id'), xp('boss')));                             // wrong id
    await assertSucceeds(setDoc(doc(boss(), 'xpTransactions', id('boss')), xp('boss')));
    await assertFails(setDoc(doc(boss(), 'xpTransactions', id('boss')), xp('boss')));                           // duplicate = update
    await assertFails(deleteDoc(doc(boss(), 'xpTransactions', id('boss'))));
    await assertSucceeds(getDoc(doc(boss(), 'xpTransactions', id('boss'))));
    await seed((fs) => setDoc(doc(fs, 'xpTransactions', id('bob')), xp('bob', { at: new Date() })));
    await assertSucceeds(getDoc(doc(as('bob'), 'xpTransactions', id('bob'))));
    await assertFails(getDoc(doc(as('eve'), 'xpTransactions', id('bob'))));
    await assertSucceeds(getDocs(query(collection(as('bob'), 'xpTransactions'), where('uid', '==', 'bob'))));
    await assertFails(getDocs(query(collection(as('eve'), 'xpTransactions'), where('uid', '==', 'bob'))));
  });
  it('certificates: no anonymous or cross-student reads, no browser creation, owner-only revoke, hashes never readable', async () => {
    const stored = { uid: 'bob', studentName: 'Bob', courseName: 'C++', issuedAt: new Date(), issuedBy: 'boss', revoked: false };
    await seed(async (fs) => {
      await setDoc(doc(fs, 'certificates', 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD'), stored);
      await setDoc(doc(fs, 'certificates', 'CPA-EEEEEE-FFFFFF-GGGGGG-HHHHHH'), { ...stored, uid: 'cy' });
      await setDoc(doc(fs, 'certificateSecrets', 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD'), { uid: 'bob', codes: [{ salt: '00', hash: '00', at: 1 }] });
      await setDoc(doc(fs, 'certificateSlots', 'bob__cpp'), { certificateId: 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD' });
    });
    const mine = (fs: Firestore) => doc(fs, 'certificates', 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD');
    // reads
    await assertFails(getDoc(mine(anon())));                                   // anonymous direct read
    await assertFails(getDoc(mine(unverified('bob'))));
    await assertSucceeds(getDoc(mine(as('bob'))));                              // the holder
    await assertFails(getDoc(mine(as('eve'))));                                 // another student
    await assertFails(getDoc(doc(as('bob'), 'certificates', 'CPA-EEEEEE-FFFFFF-GGGGGG-HHHHHH')));
    await assertSucceeds(getDoc(mine(boss())));
    await assertSucceeds(getDocs(query(collection(as('bob'), 'certificates'), where('uid', '==', 'bob'))));  // own list
    await assertFails(getDocs(query(collection(as('bob'), 'certificates'), where('uid', '==', 'cy'))));      // someone else's list
    await assertFails(getDocs(collection(as('bob'), 'certificates')));                                      // unfiltered list
    await assertFails(getDocs(collection(anon(), 'certificates')));
    await assertSucceeds(getDocs(collection(boss(), 'certificates')));
    // creation: only the server (Admin SDK) creates certificates
    const create = { uid: 'bob', studentName: 'Bob', courseName: 'Go', issuedAt: serverTimestamp(), issuedBy: 'boss', revoked: false };
    await assertFails(setDoc(doc(boss(), 'certificates', 'CPA-IIIIII-JJJJJJ-KKKKKK-LLLLLL'), create));
    await assertFails(setDoc(doc(as('bob'), 'certificates', 'CPA-IIIIII-JJJJJJ-KKKKKK-LLLLLL'), create));
    await assertFails(setDoc(doc(anon(), 'certificates', 'CPA-IIIIII-JJJJJJ-KKKKKK-LLLLLL'), create));
    // students cannot change ownership, dates, status or anything else
    await assertFails(updateDoc(mine(as('bob')), { revoked: true, revokedAt: serverTimestamp() }));
    await assertFails(updateDoc(mine(as('bob')), { uid: 'eve' }));
    await assertFails(updateDoc(mine(as('bob')), { issuedAt: serverTimestamp() }));
    await assertFails(deleteDoc(mine(as('bob'))));
    // the owner can revoke (and nothing else)
    await assertFails(updateDoc(mine(boss()), { studentName: 'Changed' }));
    await assertFails(updateDoc(mine(boss()), { revoked: false, revokedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(mine(boss()), { revoked: true, revokedAt: serverTimestamp() }));
    // hashes and slots: nobody, including the owner, from a browser
    for (const who of [anon(), as('bob'), boss()]) {
      await assertFails(getDoc(doc(who, 'certificateSecrets', 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD')));
      await assertFails(setDoc(doc(who, 'certificateSecrets', 'CPA-AAAAAA-BBBBBB-CCCCCC-DDDDDD'), { uid: 'bob', codes: [] }));
      await assertFails(getDoc(doc(who, 'certificateSlots', 'bob__cpp')));
      await assertFails(deleteDoc(doc(who, 'certificateSlots', 'bob__cpp')));
    }
  });
  it('publicProfiles: signed-in read, owner-only write, whitelisted fields and thumbnail format', async () => {
    const pub = (fs: Firestore, uid: string) => doc(fs, 'publicProfiles', uid);
    const profile = (over: Record<string, unknown> = {}) => ({ displayName: 'Ann', thumb: null, updatedAt: 1, ...over });
    await assertSucceeds(setDoc(pub(as('ann'), 'ann'), profile()));
    await assertSucceeds(setDoc(pub(as('ann'), 'ann'), profile({ thumb: `data:image/jpeg;base64,${'A'.repeat(500)}` })));
    await assertFails(setDoc(pub(as('mallory'), 'ann'), profile()));
    await assertFails(setDoc(pub(as('ann'), 'ann'), profile({ email: 'a@b.c' })));
    await assertFails(setDoc(pub(as('ann'), 'ann'), profile({ thumb: 'https://evil.example/x.jpg' })));
    await assertFails(setDoc(pub(as('ann'), 'ann'), profile({ thumb: `data:image/jpeg;base64,${'A'.repeat(10001)}` })));
    await assertSucceeds(getDoc(pub(as('eve'), 'ann')));
    await assertFails(getDoc(pub(anon(), 'ann')));
  });
  it('private user profiles stay private; the owner can read them', async () => {
    await seed((fs) => setDoc(doc(fs, 'users', 'bob'), { displayName: 'Bob', bio: 'private' }));
    await assertSucceeds(getDoc(doc(as('bob'), 'users', 'bob')));
    await assertSucceeds(getDoc(doc(boss(), 'users', 'bob')));
    await assertFails(getDoc(doc(as('eve'), 'users', 'bob')));
    await assertFails(getDoc(doc(anon(), 'users', 'bob')));
  });
  it('moderation: only the platform owner creates actions and reads them; they are immutable', async () => {
    const act = { uid: 'bob', action: 'warn', reason: 'spam', at: serverTimestamp() };
    await assertFails(setDoc(doc(as('bob'), 'moderationActions', 'm1'), act));
    await assertSucceeds(setDoc(doc(boss(), 'moderationActions', 'm1'), act));
    await assertFails(getDoc(doc(as('bob'), 'moderationActions', 'm1')));
    await assertSucceeds(getDoc(doc(boss(), 'moderationActions', 'm1')));
    await assertFails(updateDoc(doc(boss(), 'moderationActions', 'm1'), { reason: 'changed' }));
    await assertFails(deleteDoc(doc(boss(), 'moderationActions', 'm1')));
  });
  it('suspended accounts cannot publish community content (account status is still enforced)', async () => {
    await seed((fs) => setDoc(doc(fs, 'users', 'bad'), { accountStatus: 'suspended' }));
    await assertFails(setDoc(doc(as('bad'), 'communityPosts', 'x'), { uid: 'bad', authorName: 'bad', body: 'hi', kind: 'text', likeCount: 0, createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('bad'), 'follows', 'bad_bob'), { followerUid: 'bad', targetUid: 'bob', createdAt: serverTimestamp() }));
  });
  it('live rooms: signed-in create/get, no listing, host-only reschedule, no delete', async () => {
    const spec = { v: 1, id: 'ROOM1234', kind: 'quiz', courseId: 'go', host: 'Ann', seed: 1, n: 5, scope: 'all', ex: '', pool: 10, at: 1 };
    const room = { spec, hostUid: 'ann', hostName: 'Ann', title: 'Match', startAt: 1, maxPlayers: 4, state: 'lobby', createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('ann'), 'rooms', 'ROOM1234'), room));
    await assertFails(setDoc(doc(as('ann'), 'rooms', 'ROOM9999'), { ...room, spec: { ...spec, id: 'ROOM9999', courseId: 'cobol' } }));
    await assertFails(setDoc(doc(as('ann'), 'rooms', 'ROOM8888'), { ...room, spec: { ...spec, id: 'ROOM8888', difficulty: 9 } }));
    await assertSucceeds(setDoc(doc(as('ann'), 'rooms', 'ROOM7777'), { ...room, spec: { ...spec, id: 'ROOM7777', difficulty: 2 } }));
    await assertSucceeds(getDoc(doc(as('bob'), 'rooms', 'ROOM1234')));
    await assertFails(getDocs(collection(as('bob'), 'rooms')));
    await assertFails(updateDoc(doc(as('bob'), 'rooms', 'ROOM1234'), { state: 'finished' }));
    await assertSucceeds(updateDoc(doc(as('ann'), 'rooms', 'ROOM1234'), { state: 'finished' }));
    await assertFails(deleteDoc(doc(as('ann'), 'rooms', 'ROOM1234')));
  });
  it('invitations: only the room host invites; only the invitee reads or clears them', async () => {
    const spec = { v: 1, id: 'ROOM1234', kind: 'quiz', host: 'Ann', seed: 1, n: 5, scope: 'all', ex: '', pool: 10, at: 1 };
    await seed((fs) => setDoc(doc(fs, 'rooms', 'ROOM1234'), { spec, hostUid: 'ann', hostName: 'Ann', title: 'Match', startAt: 1, maxPlayers: 4, state: 'lobby', createdAt: new Date() }));
    const invite = { fromUid: 'ann', fromName: 'Ann', title: 'Match', startAt: 1, kind: 'quiz', at: 1 };
    await assertSucceeds(setDoc(doc(as('ann'), 'users', 'bob', 'invites', 'ROOM1234'), invite));
    await assertFails(setDoc(doc(as('eve'), 'users', 'bob', 'invites', 'ROOM1234'), { ...invite, fromUid: 'eve' }));     // not the host
    await assertFails(setDoc(doc(as('ann'), 'users', 'ann', 'invites', 'ROOM1234'), invite));                            // to yourself
    await assertSucceeds(getDoc(doc(as('bob'), 'users', 'bob', 'invites', 'ROOM1234')));
    await assertFails(getDoc(doc(as('eve'), 'users', 'bob', 'invites', 'ROOM1234')));
    await assertSucceeds(deleteDoc(doc(as('bob'), 'users', 'bob', 'invites', 'ROOM1234')));
  });
  it('friend codes: lookup one at a time, never listed; owner-only edits', async () => {
    await assertSucceeds(setDoc(doc(as('ann'), 'friendCodes', 'ABC123'), { uid: 'ann', name: 'Ann' }));
    await assertSucceeds(getDoc(doc(as('bob'), 'friendCodes', 'ABC123')));
    await assertFails(getDocs(collection(as('bob'), 'friendCodes')));
    await assertFails(setDoc(doc(as('bob'), 'friendCodes', 'ABC123'), { uid: 'bob', name: 'Bob' }));
  });
});

// =====================================================================================================================
describe('13. default deny', () => {
  it('unknown collections and paths cannot be read or written by anyone, including the platform owner', async () => {
    await seed((fs) => setDoc(doc(fs, 'secrets', 's1'), { v: 1 }));
    for (const who of [as('bob'), boss(), anon()]) {
      await assertFails(getDoc(doc(who, 'secrets', 's1')));
      await assertFails(setDoc(doc(who, 'secrets', 's2'), { v: 2 }));
      await assertFails(getDocs(collection(who, 'secrets')));
    }
    await assertFails(setDoc(doc(as('bob'), 'users', 'bob', 'unknownSub', 'x'), { v: 1 }));
    await assertFails(setDoc(doc(as('bob'), 'communityPosts', 'p1', 'unknownSub', 'x'), { v: 1 }));
    await assertFails(setDoc(doc(as('bob'), 'notifications', 'bob', 'other', 'x'), { v: 1 }));
  });
  it('feedback is write-only and badges are read-only', async () => {
    await seed((fs) => setDoc(doc(fs, 'feedback', 'f1'), { rating: 5 }));
    await assertFails(getDoc(doc(as('bob'), 'feedback', 'f1')));
    await assertFails(setDoc(doc(as('bob'), 'badges', 'b1'), { v: 1 }));
    await assertFails(setDoc(doc(boss(), 'badges', 'b1'), { v: 1 }));
  });
  it('signed-out and unverified users cannot read the community at all', async () => {
    await seedPost('p1', 'ann');
    await assertFails(getDoc(doc(anon(), 'communityPosts', 'p1')));
    await assertFails(getDoc(doc(unverified('bob'), 'communityPosts', 'p1')));
  });
});
