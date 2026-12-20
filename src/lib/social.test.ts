import { beforeEach, describe, expect, it, vi } from 'vitest';
import rules from '../../firestore.rules?raw';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/community.css', 'utf8');

// ---- an in-memory Firestore plus a small MODEL of the community rules (it mirrors firestore.rules; it is not the rules engine)
const h = vi.hoisted(() => {
  class Ts { constructor(public ms: number) {} toMillis() { return this.ms; } static fromMillis(ms: number) { return new Ts(ms); } }
  const state = { docs: new Map<string, Record<string, unknown>>(), uid: 'me', clock: 1000, auto: 0, queries: [] as Array<{ path: string; ops: string[]; max?: number }>, owner: false };
  const deny = (why: string) => { const e = new Error(`permission-denied: ${why}`); (e as { code?: string }).code = 'permission-denied'; return e; };
  const ref = (path: string) => ({ path, id: path.split('/').pop() as string });
  const join = (parts: unknown[]) => parts.map((p) => (typeof p === 'string' ? p : (p as { path?: string }).path)).filter((x) => x && x !== '[db]').join('/');
  const resolve = (data: Record<string, unknown>, before?: Record<string, unknown>) => {
    const out: Record<string, unknown> = { ...(before ?? {}) };
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && '__server' in v) out[k] = new Ts(++state.clock);
      else if (v && typeof v === 'object' && '__inc' in v) out[k] = ((before?.[k] as number) ?? 0) + (v as { __inc: number }).__inc;
      else out[k] = v;
    }
    return out;
  };
  type Op = { kind: 'set' | 'update' | 'delete'; path: string; data?: Record<string, unknown> };
  const segs = (p: string) => p.split('/');
  const likeOf = (p: string) => /^communityPosts\/[^/]+\/likes\/[^/]+$/.test(p) ? { parent: p.split('/').slice(0, 2).join('/'), uid: segs(p)[3] }
    : /^communityPosts\/[^/]+\/comments\/[^/]+\/likes\/[^/]+$/.test(p) ? { parent: p.split('/').slice(0, 4).join('/'), uid: segs(p)[5] } : null;
  // rules model, evaluated against the state before the batch and the state after it
  function check(ops: Op[], before: Map<string, Record<string, unknown>>, after: Map<string, Record<string, unknown>>) {
    const touched = new Set(ops.map((o) => o.path));
    for (const o of ops) {
      const p = o.path; const had = before.has(p);
      const like = likeOf(p);
      if (like) {
        if (like.uid !== state.uid) throw deny('like for another user');
        const b = (before.get(like.parent)?.likeCount as number) ?? 0; const a = (after.get(like.parent)?.likeCount as number) ?? 0;
        if (o.kind === 'set') { if (had) throw deny('duplicate like'); if (a !== b + 1) throw deny('like without +1'); if (o.data?.uid !== state.uid) throw deny('uid'); }
        if (o.kind === 'delete') { if (!had) throw deny('nothing to unlike'); if (!(a === b - 1 || (b === 0 && a === 0))) throw deny('unlike without -1'); }
        continue;
      }
      if (/^communityPosts\/[^/]+$/.test(p) || /^communityPosts\/[^/]+\/comments\/[^/]+$/.test(p)) {
        if (o.kind === 'update' && o.data && Object.keys(o.data).every((k) => k === 'likeCount')) {
          const b = (before.get(p)?.likeCount as number) ?? 0; const a = (after.get(p)?.likeCount as number) ?? 0;
          const delta = a - b;
          const lk = [...touched].find((t) => likeOf(t)?.parent === p);
          if (!lk) throw deny('count change without like');
          const wasLike = before.has(lk); const isLike = after.has(lk);
          if (delta === 1 && !wasLike && isLike) continue;
          if (delta === -1 && wasLike && !isLike && a >= 0) continue;
          throw deny('count manipulated');
        }
        if (o.kind === 'update' && o.data && !Object.keys(o.data).every((k) => ['body', 'updatedAt'].includes(k))) throw deny('field not editable');
        if (o.kind === 'update' && before.get(p)?.uid !== state.uid) throw deny('not the author');
        if (o.kind === 'delete' && before.get(p)?.uid !== state.uid && !state.owner) throw deny('not the author');
      }
    }
  }
  function apply(ops: Op[]) {
    const before = new Map(state.docs); const after = new Map(state.docs);
    for (const o of ops) {
      if (o.kind === 'delete') after.delete(o.path);
      else if (o.kind === 'set') after.set(o.path, resolve(o.data!));
      else { if (!after.has(o.path)) throw deny('missing document'); after.set(o.path, resolve(o.data!, after.get(o.path))); }
    }
    for (const o of ops) {
      const d = after.get(o.path);
      if (o.kind === 'set' && /^follows\//.test(o.path)) {
        if (before.has(o.path)) throw deny('duplicate follow');
        if (d?.followerUid !== state.uid || d?.targetUid === state.uid || o.path !== `follows/${d?.followerUid}_${d?.targetUid}`) throw deny('follow');
      }
      if (o.kind === 'set' && /^notifications\//.test(o.path) && before.has(o.path)) throw deny('duplicate notification');
      if (o.kind === 'set' && /^notifications\/([^/]+)\//.test(o.path) && o.path.split('/')[1] === state.uid) throw deny('self notification');
      if (/^users\/([^/]+)\/savedPosts\//.test(o.path) && o.path.split('/')[1] !== state.uid) throw deny('saved posts are private');
      if (o.kind === 'set' && /^communityPosts\/[^/]+\/comments\/[^/]+$/.test(o.path) && d?.parentId) {
        const parent = before.get(`${o.path.split('/').slice(0, 2).join('/')}/comments/${d.parentId}`);
        if (!parent || parent.parentId) throw deny('replies are one level deep');
      }
    }
    check(ops, before, after);
    state.docs = after;
  }
  return { Ts, state, ref, join, resolve, apply, deny, segs };
});

vi.mock('./firebase', () => ({ firebase: () => ({ db: { path: '[db]' } }), modeInfo: { mode: 'firebase' } }));
vi.mock('firebase/firestore', () => {
  const { state, ref, join, resolve, apply, Ts } = h;
  const direct = (coll: string) => [...state.docs.entries()].filter(([p]) => p.startsWith(`${coll}/`) && !p.slice(coll.length + 1).includes('/'));
  const snapDoc = (p: string, data: Record<string, unknown>) => ({ id: p.split('/').pop(), ref: ref(p), data: () => data, exists: () => true });
  function run(q: { path: string; cons: Array<{ t: string; a: unknown[] }> }) {
    let rows = direct(q.path);
    const orders: Array<[string, string]> = [];
    let max: number | undefined; let startVals: unknown[] | undefined;
    const ops: string[] = [];
    for (const c of q.cons) {
      if (c.t === 'where') {
        const [f, op, v] = c.a as [string, string, unknown]; ops.push(`${f} ${op}`);
        rows = rows.filter(([p, d]) => (f === '__name__' ? (v as string[]).includes(p.split('/').pop() as string) : op === '==' ? d[f] === v : op === 'in' ? (v as unknown[]).includes(d[f]) : true));
        if (op === 'in' && (v as unknown[]).length > 30) throw new Error('in supports at most 30 values');
      } else if (c.t === 'orderBy') orders.push(c.a as [string, string]);
      else if (c.t === 'limit') max = c.a[0] as number;
      else if (c.t === 'startAfter') startVals = c.a;
    }
    const val = (d: Record<string, unknown>, f: string) => { const v = d[f]; return v instanceof Ts ? v.ms : (v as number) ?? 0; };
    if (orders.length) rows.sort((x, y) => { for (const [f, dir] of orders) { const diff = val(x[1], f) - val(y[1], f); if (diff) return dir === 'desc' ? -diff : diff; } return 0; });
    if (startVals) rows = rows.filter(([, d]) => { for (let i = 0; i < orders.length; i++) { const [f, dir] = orders[i]; const sv = startVals![i] instanceof Ts ? (startVals![i] as InstanceType<typeof Ts>).ms : (startVals![i] as number); const dv = val(d, f); if (dv !== sv) return dir === 'desc' ? dv < sv : dv > sv; } return false; });
    state.queries.push({ path: q.path, ops, max });
    return max ? rows.slice(0, max) : rows;
  }
  return {
    Timestamp: Ts,
    serverTimestamp: () => ({ __server: true }),
    increment: (n: number) => ({ __inc: n }),
    documentId: () => '__name__',
    collection: (...p: unknown[]) => ({ path: join(p) }),
    doc: (...p: unknown[]) => ref(join(p)),
    query: (c: { path: string }, ...cons: Array<{ t: string; a: unknown[] }>) => ({ path: c.path, cons }),
    where: (...a: unknown[]) => ({ t: 'where', a }), orderBy: (...a: unknown[]) => ({ t: 'orderBy', a: [a[0], a[1] ?? 'asc'] }),
    limit: (n: number) => ({ t: 'limit', a: [n] }), startAfter: (...a: unknown[]) => ({ t: 'startAfter', a }),
    getDocs: async (q: { path: string; cons?: Array<{ t: string; a: unknown[] }> }) => { const rows = run({ path: q.path, cons: q.cons ?? [] }); return { docs: rows.map(([p, d]) => snapDoc(p, d)), size: rows.length }; },
    getDoc: async (r: { path: string; id?: string }) => { const d = state.docs.get(r.path); return d ? snapDoc(r.path, d) : { id: r.id, exists: () => false, data: () => undefined }; },
    getCountFromServer: async (q: { path: string; cons?: Array<{ t: string; a: unknown[] }> }) => ({ data: () => ({ count: run({ path: q.path, cons: (q.cons ?? []).filter((c) => c.t === 'where') }).length }) }),
    addDoc: async (c: { path: string }, data: Record<string, unknown>) => { const id = `auto${++state.auto}`; apply([{ kind: 'set', path: `${c.path}/${id}`, data }]); return { id }; },
    setDoc: async (r: { path: string }, data: Record<string, unknown>) => { apply([{ kind: 'set', path: r.path, data }]); },
    updateDoc: async (r: { path: string }, data: Record<string, unknown>) => { apply([{ kind: 'update', path: r.path, data }]); },
    deleteDoc: async (r: { path: string }) => { apply([{ kind: 'delete', path: r.path }]); },
    writeBatch: () => { const ops: Array<{ kind: 'set' | 'update' | 'delete'; path: string; data?: Record<string, unknown> }> = []; return {
      set: (r: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'set', path: r.path, data }),
      update: (r: { path: string }, data: Record<string, unknown>) => ops.push({ kind: 'update', path: r.path, data }),
      delete: (r: { path: string }) => ops.push({ kind: 'delete', path: r.path }),
      commit: async () => { apply(ops); },
    }; },
    _resolve: resolve,
  };
});

import {
  addComment, commentLikedIds, commentTotal, editComment, editPost, fetchFeedPage, follow, followCounts, followId, listFollowers, listFollowing,
  likedPostIds, loadComments, notificationFor, optimistic, postLink, removeComment, removePost, reportContent, savedPostIds, setCommentLike,
  setPostLike, setSaved, sharePost, createPost, unfollow, PAGE_SIZE, MAX_POST, MAX_COMMENT,
} from './social';

const { state } = h;
const me = (uid = 'me', name = 'Me') => { state.uid = uid; return { uid, name }; };
const seedPost = (id: string, uid: string, over: Record<string, unknown> = {}) => state.docs.set(`communityPosts/${id}`, { uid, authorName: uid, body: `post ${id}`, kind: 'text', likeCount: 0, createdAt: new h.Ts(++state.clock), ...over });
const count = (id: string) => state.docs.get(`communityPosts/${id}`)?.likeCount;
const notifs = (uid: string) => [...state.docs.keys()].filter((k) => k.startsWith(`notifications/${uid}/items/`));
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => { state.docs = new Map(); state.queries = []; state.clock = 1000; state.auto = 0; state.owner = false; state.uid = 'me'; });

describe('likes and unlikes', () => {
  it('like then unlike keeps the like document and the count in step', async () => {
    seedPost('p1', 'ann');
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me(), true);
    expect(count('p1')).toBe(1);
    expect(state.docs.has('communityPosts/p1/likes/me')).toBe(true);
    expect([...(await likedPostIds('me', ['p1', 'p2']))]).toEqual(['p1']);
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 1 }, me(), false);
    expect(count('p1')).toBe(0);
    expect(state.docs.has('communityPosts/p1/likes/me')).toBe(false);
  });
  it('a second like by the same user is rejected and the count stays at 1', async () => {
    seedPost('p1', 'ann');
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me(), true);
    await expect(setPostLike({ id: 'p1', uid: 'ann', likeCount: 1 }, me(), true)).rejects.toThrow(/duplicate like/);
    expect(count('p1')).toBe(1);
  });
  it('10 simultaneous likes from one user produce exactly one like', async () => {
    seedPost('p1', 'ann');
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me(), true)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(count('p1')).toBe(1);
  });
  it('likes from 25 different users all count', async () => {
    seedPost('p1', 'ann');
    for (let i = 0; i < 25; i++) await setPostLike({ id: 'p1', uid: 'ann', likeCount: i }, me(`u${i}`), true);
    expect(count('p1')).toBe(25);
  });
  it('cannot like as someone else, and cannot set the count directly', async () => {
    seedPost('p1', 'ann');
    state.uid = 'mallory';
    await expect(setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, { uid: 'victim', name: 'V' }, true)).rejects.toThrow(/another user/);
    const { updateDoc, doc } = await import('firebase/firestore');
    await expect(updateDoc(doc({ path: '[db]' } as never, 'communityPosts', 'p1'), { likeCount: 999 })).rejects.toThrow(/permission-denied/);
    expect(count('p1')).toBe(0);
  });
  it('unliking a legacy post whose stored count is 0 still removes the like', async () => {
    seedPost('old', 'ann', { likeCount: 0 });
    state.docs.set('communityPosts/old/likes/me', { uid: 'me' });
    await setPostLike({ id: 'old', uid: 'ann', likeCount: 0 }, me(), false);
    expect(state.docs.has('communityPosts/old/likes/me')).toBe(false);
    expect(count('old')).toBe(0);
  });
  it('optimistic updates roll back when Firestore rejects the change', async () => {
    seedPost('p1', 'ann');
    let shown = 0;
    const err = await optimistic(() => { shown += 1; }, () => { shown -= 1; }, () => setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me('x'), true).then(() => { throw new Error('x'); }));
    expect(err).toBeInstanceOf(Error);
    expect(shown).toBe(0);
    state.uid = 'me';
    let n = 0;
    const bad = await optimistic(() => { n = 1; }, () => { n = 0; }, () => setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, { uid: 'someone-else', name: 'S' }, true));
    expect(bad?.message).toMatch(/another user/);
    expect(n).toBe(0);
    expect(await optimistic(() => { n = 5; }, () => { n = 0; }, async () => undefined)).toBeNull();
    expect(n).toBe(5);
  });
});

describe('comments, replies and comment likes', () => {
  beforeEach(() => seedPost('p1', 'ann'));
  it('creates a comment with author, text, timestamp and zero likes; the total comes from count()', async () => {
    const id = await addComment({ id: 'p1', uid: 'ann' }, me('bob', 'Bob'), '  Nice post  ');
    const c = state.docs.get(`communityPosts/p1/comments/${id}`)!;
    expect(c).toMatchObject({ uid: 'bob', authorName: 'Bob', body: 'Nice post', likeCount: 0 });
    expect(c.createdAt).toBeInstanceOf(h.Ts);
    expect(await commentTotal('p1')).toBe(1);
    expect((await loadComments('p1')).comments.map((x) => x.id)).toEqual([id]);
  });
  it('validates comment text', async () => {
    await expect(addComment({ id: 'p1', uid: 'ann' }, me('bob'), '   ')).rejects.toThrow(/Write something/);
    await expect(addComment({ id: 'p1', uid: 'ann' }, me('bob'), 'x'.repeat(MAX_COMMENT + 1))).rejects.toThrow(/under/);
  });
  it('only the author edits or deletes a comment', async () => {
    const id = await addComment({ id: 'p1', uid: 'ann' }, me('bob'), 'hello');
    await editComment('p1', id, 'hello again');
    expect(state.docs.get(`communityPosts/p1/comments/${id}`)?.body).toBe('hello again');
    expect(state.docs.get(`communityPosts/p1/comments/${id}`)?.updatedAt).toBeDefined();
    state.uid = 'eve';
    await expect(editComment('p1', id, 'hacked')).rejects.toThrow(/not the author/);
    await expect(removeComment('p1', id)).rejects.toThrow(/not the author/);
    state.uid = 'bob';
    await removeComment('p1', id);
    expect(await commentTotal('p1')).toBe(0);
  });
  it('a reply points at a top-level comment; replies to replies are refused (one level only)', async () => {
    const top = await addComment({ id: 'p1', uid: 'ann' }, me('bob'), 'top');
    const reply = await addComment({ id: 'p1', uid: 'ann' }, me('cy'), 'reply', { id: top, uid: 'bob' });
    expect(state.docs.get(`communityPosts/p1/comments/${reply}`)?.parentId).toBe(top);
    await expect(addComment({ id: 'p1', uid: 'ann' }, me('dee'), 'nested', { id: reply, uid: 'cy' })).rejects.toThrow(/one level/);
    const all = (await loadComments('p1')).comments;
    expect(all.filter((c) => !c.parentId)).toHaveLength(1);
    expect(all.filter((c) => c.parentId === top)).toHaveLength(1);
  });
  it('edits and deletes replies the same way', async () => {
    const top = await addComment({ id: 'p1', uid: 'ann' }, me('bob'), 'top');
    const reply = await addComment({ id: 'p1', uid: 'ann' }, me('cy'), 'r', { id: top, uid: 'bob' });
    await editComment('p1', reply, 'r2');
    expect(state.docs.get(`communityPosts/p1/comments/${reply}`)?.body).toBe('r2');
    await removeComment('p1', reply);
    expect(state.docs.has(`communityPosts/p1/comments/${reply}`)).toBe(false);
  });
  it('comment likes: like, unlike, duplicate refused, concurrent safe, count accurate', async () => {
    const id = await addComment({ id: 'p1', uid: 'ann' }, me('bob'), 'top');
    const path = `communityPosts/p1/comments/${id}`;
    await setCommentLike('p1', { id, uid: 'bob', likeCount: 0 }, me('cy'), true);
    expect(state.docs.get(path)?.likeCount).toBe(1);
    await expect(setCommentLike('p1', { id, uid: 'bob', likeCount: 1 }, me('cy'), true)).rejects.toThrow(/duplicate/);
    expect([...(await commentLikedIds('cy', 'p1', [id]))]).toEqual([id]);
    const res = await Promise.allSettled(Array.from({ length: 8 }, () => setCommentLike('p1', { id, uid: 'bob', likeCount: 1 }, me('dee'), true)));
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(state.docs.get(path)?.likeCount).toBe(2);
    await setCommentLike('p1', { id, uid: 'bob', likeCount: 2 }, me('cy'), false);
    expect(state.docs.get(path)?.likeCount).toBe(1);
  });
});

describe('posts', () => {
  it('creates posts with a course and validates text, type and course', async () => {
    const id = await createPost({ uid: 'me', authorName: 'Me', body: 'Hi', kind: 'project', courseId: 'go' });
    expect(state.docs.get(`communityPosts/${id}`)).toMatchObject({ uid: 'me', kind: 'project', courseId: 'go', likeCount: 0 });
    await expect(createPost({ uid: 'me', authorName: 'Me', body: ' ', kind: 'text' })).rejects.toThrow();
    await expect(createPost({ uid: 'me', authorName: 'Me', body: 'x'.repeat(MAX_POST + 1), kind: 'text' })).rejects.toThrow(/under/);
    await expect(createPost({ uid: 'me', authorName: 'Me', body: 'ok', kind: 'text', courseId: 'cobol' as never })).rejects.toThrow(/course/);
    await expect(createPost({ uid: 'me', authorName: 'Me', body: 'ok', kind: 'nope' as never })).rejects.toThrow(/type/);
  });
  it('only the author edits or deletes their post', async () => {
    seedPost('p1', 'me');
    await editPost('p1', 'changed');
    expect(state.docs.get('communityPosts/p1')?.body).toBe('changed');
    state.uid = 'eve';
    await expect(editPost('p1', 'x')).rejects.toThrow(/not the author/);
    await expect(removePost('p1')).rejects.toThrow(/not the author/);
    state.uid = 'me';
    await removePost('p1');
    expect(state.docs.has('communityPosts/p1')).toBe(false);
  });
});

describe('share links', () => {
  it('uses the hash-router URL of the ORIGINAL post', () => {
    expect(postLink('abc123', { origin: 'https://codepath.example', pathname: '/' })).toBe('https://codepath.example/#/community/post/abc123');
    expect(postLink('a b', { origin: 'https://x', pathname: '/app/' })).toBe('https://x/app/#/community/post/a%20b');
  });
  it('uses the native share menu when available, otherwise copies the link', async () => {
    vi.stubGlobal('location', { origin: 'https://codepath.example', pathname: '/' });
    const share = vi.fn().mockResolvedValue(undefined);
    expect(await sharePost('p1', 'T', { share, clipboard: { writeText: vi.fn() } } as never)).toBe('shared');
    expect(share.mock.calls[0][0].url).toMatch(/#\/community\/post\/p1$/);
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await sharePost('p1', 'T', { clipboard: { writeText } } as never)).toBe('copied');
    expect(writeText.mock.calls[0][0]).toMatch(/#\/community\/post\/p1$/);
    expect(await sharePost('p1', 'T', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } } as never)).toBe('failed');
    expect(await sharePost('p1', 'T', { share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })), clipboard: { writeText } } as never)).toBe('failed');
  });
});

describe('saved posts', () => {
  it('stores a reference only, is private, and the Saved feed loads the original posts', async () => {
    seedPost('p1', 'ann'); seedPost('p2', 'ann');
    await setSaved('me', 'p1', true); await setSaved('me', 'p2', true);
    expect(Object.keys(state.docs.get('users/me/savedPosts/p1')!).sort()).toEqual(['createdAt', 'postId']);
    expect([...(await savedPostIds('me', ['p1', 'p2', 'p3']))].sort()).toEqual(['p1', 'p2']);
    const page = await fetchFeedPage({ kind: 'saved', course: 'all', uid: 'me', cursor: null });
    expect(page.posts.map((p) => p.id)).toEqual(['p2', 'p1']);
    await setSaved('me', 'p1', false);
    expect((await fetchFeedPage({ kind: 'saved', course: 'all', uid: 'me', cursor: null })).posts.map((p) => p.id)).toEqual(['p2']);
  });
  it("another user cannot write into someone else's saved posts", async () => {
    state.uid = 'eve';
    await expect(setSaved('me', 'p1', true)).rejects.toThrow(/private/);
  });
});

describe('follow and unfollow', () => {
  it('follows with a deterministic id, counts correctly, lists both directions, unfollows', async () => {
    await follow(me('me', 'Me'), 'ann');
    expect(state.docs.get('follows/me_ann')).toMatchObject({ followerUid: 'me', targetUid: 'ann' });
    me('bob'); await follow({ uid: 'bob', name: 'Bob' }, 'ann');
    expect(await followCounts('ann')).toEqual({ following: 0, followers: 2 });
    expect((await listFollowers('ann')).sort()).toEqual(['bob', 'me']);
    expect(await listFollowing('me')).toEqual(['ann']);
    state.uid = 'me';
    await unfollow('me', 'ann');
    expect(await followCounts('ann')).toEqual({ following: 0, followers: 1 });
  });
  it('cannot follow yourself, follow twice, or follow as someone else', async () => {
    await expect(follow(me('me'), 'me')).rejects.toThrow(/yourself/);
    await follow(me('me'), 'ann');
    await expect(follow(me('me'), 'ann')).rejects.toThrow(/duplicate follow/);
    state.uid = 'mallory';
    await expect(follow({ uid: 'victim', name: 'V' }, 'ann')).rejects.toThrow(/follow/);
    expect(await followCounts('ann')).toEqual({ following: 0, followers: 1 });
  });
  it('12 simultaneous follow requests create one relationship', async () => {
    const res = await Promise.allSettled(Array.from({ length: 12 }, () => follow(me('me'), 'ann')));
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await followCounts('ann')).toEqual({ following: 0, followers: 1 });
    expect(followId('me', 'ann')).toBe('me_ann');
  });
});

describe('feeds', () => {
  const seedMany = () => {
    for (let i = 1; i <= 40; i++) seedPost(`q${i}`, ['ann', 'bob', 'cy', 'dee'][i % 4], { courseId: i % 2 ? 'python' : 'java', likeCount: (i * 7) % 10 });
  };
  it('Latest is newest first and paginates 15 at a time without repeats', async () => {
    seedMany();
    const seen: string[] = [];
    let cursor = null as Awaited<ReturnType<typeof fetchFeedPage>>['cursor']; let done = false; let pages = 0;
    while (!done) { const page = await fetchFeedPage({ kind: 'latest', course: 'all', uid: 'me', cursor }); seen.push(...page.posts.map((p) => p.id)); cursor = page.cursor; done = page.done; pages++; expect(page.posts.length).toBeLessThanOrEqual(PAGE_SIZE); }
    expect(pages).toBe(3);
    expect(seen).toHaveLength(40);
    expect(new Set(seen).size).toBe(40);
    expect(seen[0]).toBe('q40');
    expect(state.queries.every((q) => q.max === PAGE_SIZE)).toBe(true); // never an unbounded read
  });
  it('Popular uses the stored like counter (ties: newest first) and cannot be influenced by client scores', async () => {
    seedMany();
    const page = await fetchFeedPage({ kind: 'popular', course: 'all', uid: 'me', cursor: null });
    const counts = page.posts.map((p) => p.likeCount ?? 0);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts[0]).toBe(9);
  });
  it('course filter, My Posts and course filter together run inside the query', async () => {
    seedMany();
    const py = await fetchFeedPage({ kind: 'latest', course: 'python', uid: 'me', cursor: null });
    expect(py.posts.every((p) => p.courseId === 'python')).toBe(true);
    const mine = await fetchFeedPage({ kind: 'mine', course: 'all', uid: 'ann', cursor: null });
    expect(mine.posts.length).toBe(10);
    expect(mine.posts.every((p) => p.uid === 'ann')).toBe(true);
    const both = await fetchFeedPage({ kind: 'mine', course: 'java', uid: 'ann', cursor: null });
    expect(both.posts.every((p) => p.uid === 'ann' && p.courseId === 'java')).toBe(true);
  });
  it('Following returns only followed authors, newest first, via bounded server queries', async () => {
    seedMany();
    await follow(me('me'), 'ann'); await follow(me('me'), 'cy');
    state.queries = [];
    const page = await fetchFeedPage({ kind: 'following', course: 'all', uid: 'me', cursor: null });
    expect(page.posts.length).toBe(15);
    expect(page.posts.every((p) => ['ann', 'cy'].includes(p.uid))).toBe(true);
    const times = page.posts.map((p) => (p.createdAt as { ms: number }).ms);
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(state.queries.filter((q) => q.path === 'communityPosts').every((q) => q.ops.includes('uid in') && q.max === PAGE_SIZE)).toBe(true);
    const next = await fetchFeedPage({ kind: 'following', course: 'all', uid: 'me', cursor: page.cursor });
    expect(next.posts.length).toBe(5);
    expect(next.posts.some((p) => page.posts.some((q) => q.id === p.id))).toBe(false);
    expect(next.done).toBe(true);
  });
  it('Following with more than 30 accounts is split into queries of at most 30 (Firestore limit)', async () => {
    seedPost('z1', 'f33');
    for (let i = 0; i < 35; i++) await follow(me('me'), `f${i}`);
    const page = await fetchFeedPage({ kind: 'following', course: 'all', uid: 'me', cursor: null });
    expect(page.posts.map((p) => p.id)).toEqual(['z1']);
  });
  it('Following is empty when you follow nobody (no posts are downloaded)', async () => {
    seedMany(); state.queries = [];
    const page = await fetchFeedPage({ kind: 'following', course: 'all', uid: 'me', cursor: null });
    expect(page).toEqual({ posts: [], cursor: null, done: true });
    expect(state.queries.some((q) => q.path === 'communityPosts')).toBe(false);
  });
});

describe('notifications', () => {
  it('builds deterministic ids and never notifies someone about their own action', () => {
    expect(notificationFor('like', { uid: 'a', name: 'A' }, { uid: 'a', postId: 'p' })).toBeNull();
    expect(notificationFor('like', { uid: 'a', name: 'A' }, { uid: 'b', postId: 'p' })?.id).toBe('like-a-p');
    expect(notificationFor('comment', { uid: 'a', name: 'A' }, { uid: 'b', postId: 'p', commentId: 'c' })?.id).toBe('comment-c');
    expect(notificationFor('reply', { uid: 'a', name: 'A' }, { uid: 'b', postId: 'p', commentId: 'c', parentId: 'x' })?.id).toBe('reply-c');
    expect(notificationFor('commentLike', { uid: 'a', name: 'A' }, { uid: 'b', postId: 'p', commentId: 'c' })?.id).toBe('clike-a-c');
    expect(notificationFor('follow', { uid: 'a', name: 'A' }, { uid: 'b' })?.id).toBe('follow-a');
  });
  it('like, comment, reply, comment like and follow each notify the right person once; own actions notify nobody', async () => {
    seedPost('p1', 'ann');
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me('bob', 'Bob'), true); await settle();
    expect(notifs('ann')).toEqual(['notifications/ann/items/like-bob-p1']);
    expect(state.docs.get('notifications/ann/items/like-bob-p1')).toMatchObject({ type: 'like', read: false, fromUid: 'bob', title: 'New like' });
    // unlike then like again: no duplicate notification
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 1 }, me('bob', 'Bob'), false);
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 0 }, me('bob', 'Bob'), true); await settle();
    expect(notifs('ann')).toHaveLength(1);
    const c = await addComment({ id: 'p1', uid: 'ann' }, me('bob', 'Bob'), 'hi'); await settle();
    expect(notifs('ann')).toContain(`notifications/ann/items/comment-${c}`);
    const r = await addComment({ id: 'p1', uid: 'ann' }, me('cy', 'Cy'), 'reply', { id: c, uid: 'bob' }); await settle();
    expect(notifs('bob')).toEqual([`notifications/bob/items/reply-${r}`]);
    await setCommentLike('p1', { id: c, uid: 'bob', likeCount: 0 }, me('cy', 'Cy'), true); await settle();
    expect(notifs('bob')).toContain(`notifications/bob/items/clike-cy-${c}`);
    await follow(me('dee', 'Dee'), 'ann'); await settle();
    expect(notifs('ann')).toContain('notifications/ann/items/follow-dee');
    // own actions
    const before = [...state.docs.keys()].filter((k) => k.startsWith('notifications/')).length;
    await setPostLike({ id: 'p1', uid: 'ann', likeCount: 1 }, me('ann', 'Ann'), true); await settle();
    await addComment({ id: 'p1', uid: 'ann' }, me('ann', 'Ann'), 'my own'); await settle();
    expect([...state.docs.keys()].filter((k) => k.startsWith('notifications/')).length).toBe(before);
  });
});

describe('reporting', () => {
  it('reports posts, comments and replies with a category, for the owner dashboard', async () => {
    await reportContent({ targetType: 'post', targetId: 'p1', postId: 'p1', category: 'spam', reason: ' ads ', uid: 'me' });
    await reportContent({ targetType: 'comment', targetId: 'c1', postId: 'p1', category: 'harassment', reason: '', uid: 'me' });
    await reportContent({ targetType: 'reply', targetId: 'r1', postId: 'p1', category: 'misleading', reason: 'x'.repeat(900), uid: 'me' });
    const reports = [...state.docs.entries()].filter(([k]) => k.startsWith('communityReports/')).map(([, v]) => v);
    expect(reports.map((r) => r.targetType)).toEqual(['post', 'comment', 'reply']);
    expect(reports[0]).toMatchObject({ status: 'pending', category: 'spam', reason: 'ads', uid: 'me' });
    expect((reports[2].reason as string).length).toBe(500);
    await expect(reportContent({ targetType: 'post', targetId: 'p', category: 'nope' as never, reason: '', uid: 'me' })).rejects.toThrow(/category/);
  });
});

// ---- rules and layout: static inspection (the rules engine itself was not executed) ------------------------------------
const block = (path: string) => {
  const start = rules.indexOf(`match ${path}`);
  expect(start, `${path} exists`).toBeGreaterThan(-1);
  const open = rules.indexOf('{', start + `match ${path}`.length);
  let depth = 0; let i = open;
  for (; i < rules.length; i++) { if (rules[i] === '{') depth++; if (rules[i] === '}' && --depth === 0) break; }
  return rules.slice(start, i + 1);
};
describe('firestore.rules (static review, not executed)', () => {
  const posts = block('/communityPosts/{postId}');
  it('ties like counts to the like document and forbids free-form counts', () => {
    expect(posts).toContain('existsAfter(/databases/$(database)/documents/communityPosts/$(postId)/likes/$(request.auth.uid))');
    expect(posts).toMatch(/affectedKeys\(\)\.hasOnly\(\['likeCount'\]\)/);
    expect(posts).toMatch(/likeCount == resource\.data\.likeCount \+ 1/);
    expect(posts).toMatch(/likeCount == resource\.data\.likeCount - 1/);
    expect(posts).toMatch(/match \/likes\/\{likeUid\}[\s\S]*request\.auth\.uid == likeUid/);
    expect(posts).toMatch(/getAfter\([\s\S]*?communityPosts\/\$\(postId\)\)\.data\.likeCount/);
    expect(posts).not.toMatch(/allow (create|update)[^;]*request\.resource\.data\.likeCount > /);
  });
  it('only the author edits text; only author or platform owner deletes; replies are one level', () => {
    expect(posts).toMatch(/resource\.data\.uid == request\.auth\.uid\s*&& request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['body', 'updatedAt'\]\)/);
    expect(posts).toMatch(/allow delete: if signedIn\(\)\s*&& \(resource\.data\.uid == request\.auth\.uid \|\| isPlatformOwner\(\)\)/);
    expect(posts).toMatch(/!\('parentId' in get\(/);
  });
  it('saved posts are owner-only references; follows hold only ids and block self-follow', () => {
    const saved = block('/users/{uid}/savedPosts/{postId}');
    expect(saved).toMatch(/allow read, delete: if isOwner\(uid\)/);
    expect(saved).toContain("keys().hasOnly(['postId', 'createdAt'])");
    const follows = block('/follows/{followId}');
    expect(follows).toContain("keys().hasOnly(['followerUid', 'targetUid', 'createdAt'])");
    expect(follows).toContain('targetUid != request.auth.uid');
    expect(follows).toContain("followId == request.auth.uid + '_' + request.resource.data.targetUid");
    expect(follows).toMatch(/allow update: if false/);
  });
  it('community notifications: fixed titles, deterministic ids, only to others, existence checks; recipients alone read/update', () => {
    const n = block('/notifications/{uid}/items/{notificationId}');
    expect(n).toContain('request.auth.uid != uid');
    expect(n).toContain('communityNotificationOk(uid, notificationId, request.resource.data)');
    expect(n).toMatch(/allow read: if isOwner\(uid\) \|\| isPlatformOwner\(\)/);
    expect(n).toContain("affectedKeys().hasOnly(['read'])");
    expect(rules).toContain("id == 'like-' + request.auth.uid");
    expect(rules).toContain("exists(/databases/$(database)/documents/follows/$(request.auth.uid + '_' + uid))");
  });
  it('reports keep the owner-only workflow and accept the new categories', () => {
    const r = block('/communityReports/{reportId}');
    expect(r).toMatch(/allow read: if isPlatformOwner\(\)/);
    expect(r).toMatch(/allow update, delete: if isPlatformOwner\(\)/);
    expect(r).toContain("targetType in ['post', 'comment', 'reply']");
    expect(r).toContain("category in ['spam', 'harassment', 'inappropriate', 'misleading', 'other']");
    expect(r).toContain("status == 'pending'");
  });
  it('existing protections are intact: private users, XP owner-only, publicProfiles, default deny, no Storage', () => {
    expect(rules).toContain('allow read: if isUser(uid) || isPlatformOwner();');
    expect(block('/xpTransactions/{transactionId}')).toMatch(/allow create: if isPlatformOwner\(\)/);
    expect(block('/publicProfiles/{uid}')).toContain("hasOnly(['displayName', 'thumb', 'updatedAt'])");
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(rules).not.toMatch(/firebase\.storage/);
    expect(block('/moderationActions/{actionId}')).toMatch(/allow create: if isPlatformOwner\(\)/);
  });
});

describe('mobile layout (CSS inspection; no browser run)', () => {
  it('has a phone breakpoint, no fixed widths wider than the screen and touch-sized controls', () => {
    expect(css).toMatch(/@media \(max-width: 640px\)/);
    expect(css).toMatch(/\.xc \{[^}]*max-width: 680px/);
    expect(css).not.toMatch(/(?<![-\w])width:\s*\d{3,}px/);
    expect(css).toMatch(/\.xc-act \{[^}]*min-height: 40px/);
    expect(css).toMatch(/\.xc-chips \{[^}]*overflow-x: auto/);
    expect(css).toMatch(/overflow-wrap: anywhere/);
    expect(css).toMatch(/#000/); expect(css).toMatch(/#16181c/); expect(css).toMatch(/#2f3336/); expect(css).toMatch(/#1d9bf0/); expect(css).toMatch(/#f91880/);
  });
});

describe('security review fixes (static; rules engine not executed)', () => {
  it('firestore.indexes.json has no single-field composite index (Firebase rejects those) and covers the feed queries', () => {
    const idx = JSON.parse(readFileSync('firestore.indexes.json', 'utf8')).indexes as Array<{ collectionGroup: string; fields: Array<{ fieldPath: string }> }>;
    expect(idx.every((i) => i.fields.length >= 2)).toBe(true);
    const has = (c: string, f: string[]) => idx.some((i) => i.collectionGroup === c && i.fields.map((x) => x.fieldPath).join() === f.join());
    for (const f of [['likeCount', 'createdAt'], ['courseId', 'createdAt'], ['courseId', 'likeCount', 'createdAt'], ['uid', 'createdAt'], ['uid', 'courseId', 'createdAt']]) expect(has('communityPosts', f)).toBe(true);
    expect(has('follows', ['followerUid', 'createdAt'])).toBe(true);
    expect(has('follows', ['targetUid', 'createdAt'])).toBe(true);
  });
  it('community notifications carry fixed text only and size-checked references', () => {
    const n = block('/notifications/{uid}/items/{notificationId}');
    expect(n).toContain("body == (request.resource.data.type == 'like' ? 'Someone liked your post.'");
    expect(n).toMatch(/postId\.size\(\) <= 150/);
    expect(n).toMatch(/commentId\.size\(\) <= 150/);
    expect(n).toMatch(/parentId\.size\(\) <= 150/);
    expect(n).toContain("type != 'follow' || request.resource.data.keys().hasOnly(['type', 'title', 'body', 'read', 'createdAt', 'fromUid'])");
    expect(notificationFor('like', { uid: 'a', name: 'Click evil.example' }, { uid: 'b', postId: 'p' })?.data.body).toBe('Someone liked your post.');
  });
  it('follow ids are restricted to alphanumeric uids so "a_b"+"c" cannot collide with "a"+"b_c"', () => {
    const f = block('/follows/{followId}');
    expect(f).toContain("request.auth.uid.matches('^[A-Za-z0-9]+$')");
    expect(f).toContain("targetUid.matches('^[A-Za-z0-9]+$')");
  });
});
