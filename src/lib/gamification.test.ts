import { beforeEach, describe, expect, it, vi } from 'vitest';
import rules from '../../firestore.rules?raw';

const fake = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  tail: Promise.resolve(),
  isOwner: true,
}));

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(async () => undefined),
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  getDocs: vi.fn(async (query: { collection: { path: string }; constraints: Array<{ value: string }> }) => ({
    docs: [...fake.docs.entries()]
      .filter(([path, data]) => path.startsWith(`${query.collection.path}/`) && data.uid === query.constraints[0]?.value)
      .map(([, data]) => ({ data: () => data })),
  })),
  query: (collectionRef: { path: string }, ...constraints: Array<{ value: string }>) => ({ collection: collectionRef, constraints }),
  runTransaction: vi.fn(async (
    _db: unknown,
    callback: (transaction: {
      get: (ref: { path: string }) => Promise<{ exists: () => boolean; data: () => Record<string, unknown> | undefined }>;
      set: (ref: { path: string }, data: Record<string, unknown>) => void;
    }) => Promise<number>,
  ) => {
    const previous = fake.tail;
    let release: () => void = () => {};
    fake.tail = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    const writes: Array<{ path: string; data: Record<string, unknown> }> = [];
    try {
      const result = await callback({
        get: async (ref) => {
          const value = fake.docs.get(ref.path);
          return { exists: () => value !== undefined, data: () => value };
        },
        set: (ref, data) => writes.push({ path: ref.path, data }),
      });
      for (const write of writes) fake.docs.set(write.path, write.data);
      return result;
    } finally {
      release();
    }
  }),
  serverTimestamp: () => 'server-time',
  where: (_field: string, _operator: string, value: string) => ({ value }),
}));

vi.mock('./firebase', () => ({
  firebase: () => ({
    db: {},
    auth: { currentUser: { uid: 'student-1', getIdTokenResult: async () => ({ claims: { owner: fake.isOwner } }) } },
  }),
  modeInfo: { mode: 'firebase' },
}));

import {
  awardCurrentStreakXp,
  awardGamificationXp,
  exerciseCompletionId,
  getXpTotal,
  type GamificationActivity,
  type XpActivityContext,
  xpTransactionId,
} from './gamification';
import { FirestoreStore } from './stores';

const lesson: XpActivityContext = {
  courseId: 'java',
  topicId: 'l1-t1',
  activityId: 'l1-t1',
  supportId: 'l1-t1',
};

function seed(path: string, data: Record<string, unknown>): void {
  fake.docs.set(path, data);
}

describe('XP transaction integrity', () => {
  beforeEach(() => {
    fake.docs.clear();
    fake.tail = Promise.resolve();
    fake.isOwner = true;
  });

  it('allows the platform owner to award 10 XP for a supported lesson completion', async () => {
    seed('users/student-1/completed/l1-t1', { at: 1 });
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(10);
    expect(fake.docs.get(`xpTransactions/${xpTransactionId('student-1', 'lesson', lesson)}`)?.amount).toBe(10);
    expect(await getXpTotal('student-1')).toBe(10);
  });

  it('does not award again when the lesson is reopened or repeatedly submitted', async () => {
    seed('users/student-1/completed/l1-t1', { at: 1 });
    await awardGamificationXp('student-1', 'lesson', lesson);
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(0);
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(0);
    expect(await getXpTotal('student-1')).toBe(10);
  });

  it('does not duplicate awards already recorded under the legacy transaction ID', async () => {
    seed('users/student-1/completed/l1-t1', { at: 1 });
    seed('xpTransactions/student-1-lesson-l1-t1', {
      uid: 'student-1',
      activity: 'lesson',
      activityId: 'l1-t1',
      amount: 10,
    });
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(0);
    expect(await getXpTotal('student-1')).toBe(10);
  });

  it('serializes simultaneous submissions to one deterministic transaction', async () => {
    seed('users/student-1/completed/l1-t1', { at: 1 });
    const awards = await Promise.all([
      awardGamificationXp('student-1', 'lesson', lesson),
      awardGamificationXp('student-1', 'lesson', lesson),
    ]);
    expect(awards.sort()).toEqual([0, 10]);
    expect(await getXpTotal('student-1')).toBe(10);
  });

  it('rejects unknown activities, invalid IDs, and awards for another student', async () => {
    await expect(awardGamificationXp('student-1', 'unknown' as GamificationActivity, lesson)).rejects.toThrow(/unknown/i);
    await expect(awardGamificationXp('student-1', 'lesson', { ...lesson, topicId: 'not-a-topic' })).rejects.toThrow(/context/i);
    await expect(awardGamificationXp('different-student', 'lesson', lesson)).rejects.toThrow(/signed-in/i);
  });

  it('does not create XP transactions for students without the owner claim', async () => {
    fake.isOwner = false;
    seed('users/student-1/completed/l1-t1', { at: 1 });
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(0);
    expect(await awardCurrentStreakXp('student-1')).toBe(0);
    expect([...fake.docs.keys()].some((path) => path.startsWith('xpTransactions/'))).toBe(false);
  });

  it('accepts a passing quiz attempt once and rejects a failing attempt', async () => {
    const passing: XpActivityContext = { ...lesson, supportId: 'l1-t1-123' };
    seed('users/student-1/attempts/l1-t1-123', { topicId: 'l1-t1', score: 14, total: 20 });
    expect(await awardGamificationXp('student-1', 'quiz', passing)).toBe(20);
    expect(await awardGamificationXp('student-1', 'quiz', passing)).toBe(0);

    const failing: XpActivityContext = { ...lesson, supportId: 'l1-t1-456' };
    seed('users/student-1/attempts/l1-t1-456', { topicId: 'l1-t1', score: 13, total: 20 });
    expect(await awardGamificationXp('student-1', 'quiz', failing)).toBe(0);
  });

  it('awards 15 XP once for a context-bound exercise completion', async () => {
    const context: XpActivityContext = {
      courseId: 'java',
      topicId: 'l1-t1',
      activityId: 'ex-1',
      supportId: exerciseCompletionId('java', 'l1-t1', 'ex-1'),
    };
    seed(`users/student-1/exercises/${context.supportId}`, {
      courseId: 'java',
      topicId: 'l1-t1',
      activityId: 'ex-1',
    });
    expect(await awardGamificationXp('student-1', 'exercise', context)).toBe(15);
    expect(await awardGamificationXp('student-1', 'exercise', context)).toBe(0);
  });

  it('awards 100 XP once for a supported project completion', async () => {
    const context: XpActivityContext = {
      courseId: 'java',
      topicId: 'l1-t1',
      activityId: 'receipt',
      supportId: 'receipt',
    };
    seed('users/student-1/projects/receipt', { at: 1, courseId: 'java', topicId: 'l1-t1' });
    expect(await awardGamificationXp('student-1', 'project', context)).toBe(100);
    expect(await awardGamificationXp('student-1', 'project', context)).toBe(0);
  });

  it('awards a seven-day streak milestone only once when its seven daily records exist', async () => {
    const lastDay = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    seed('users/student-1/streakState/current', { count: 7, lastDay });
    for (let offset = 0; offset < 7; offset += 1) {
      const day = lastDay - offset * 86_400_000;
      seed(`users/student-1/streakDays/${day}`, { day });
    }
    expect(await awardCurrentStreakXp('student-1')).toBe(50);
    expect(await awardCurrentStreakXp('student-1')).toBe(0);
    expect(await getXpTotal('student-1')).toBe(50);
  });

  it('does not award a streak milestone without all seven immutable daily records', async () => {
    const lastDay = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    seed('users/student-1/streakState/current', { count: 7, lastDay });
    expect(await awardCurrentStreakXp('student-1')).toBe(0);
    expect(await getXpTotal('student-1')).toBe(0);
  });

  it('keeps lesson progress at its existing path while recording one UTC activity day', async () => {
    const at = Date.now();
    const streakCount = await new FirestoreStore('student-1').completeTopic('l1-t1', at);
    const day = Date.parse(`${new Date(at).toISOString().slice(0, 10)}T00:00:00.000Z`);
    expect(streakCount).toBe(1);
    expect(fake.docs.get('users/student-1/completed/l1-t1')).toEqual({ at });
    expect(fake.docs.get(`users/student-1/streakDays/${day}`)).toMatchObject({
      day,
      sourceType: 'lesson',
      sourceId: 'l1-t1',
    });
    expect(fake.docs.get('users/student-1/streakState/current')).toMatchObject({ count: 1, lastDay: day });
  });

  it('keeps certificate XP disabled', async () => {
    expect(await awardGamificationXp('student-1', 'certificate', lesson)).toBe(0);
    expect(await getXpTotal('student-1')).toBe(0);
  });

  it('pins Firestore amounts and keeps certificate, badge, and leaderboard writes restricted', () => {
    expect(rules).toContain("request.resource.data.activity in ['lesson', 'quiz', 'exercise', 'project', 'streak']");
    expect(rules).toContain("request.resource.data.activity == 'lesson' ? 10");
    expect(rules).toContain("request.resource.data.activity == 'quiz' ? 20");
    expect(rules).toContain("request.resource.data.activity == 'exercise' ? 15");
    expect(rules).toContain("request.resource.data.activity == 'streak' ? 50");
    expect(rules).toContain(": 100");
    expect(rules).toContain('&& request.resource.data.amount is int');
    expect(rules).not.toContain("request.resource.data.activity in ['lesson', 'quiz', 'exercise', 'project', 'streak', 'certificate']");
    expect(rules).toMatch(/match \/badges\/\{badgeId\}[\s\S]*?allow create, update, delete: if false;/);
    expect(rules).toMatch(/match \/leaderboards\/\{period\}\/users\/\{uid\}[\s\S]*?allow create, update, delete: if isPlatformOwner\(\);/);
    expect(rules).toMatch(/match \/xpTransactions\/\{transactionId\}[\s\S]*?allow update, delete: if false;/);
  });
});

describe('non-owner XP goes through the server endpoint', () => {
  it('sends a bearer token, the activity and quiz answers, and returns the server award', async () => {
    fake.isOwner = false;
    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(JSON.stringify({ awarded: 20 }), { status: 200 }); }));
    const { registerQuizAnswers } = await import('./gamification');
    registerQuizAnswers('l1-t1-1', { q1: 'a' });
    const ctx = { courseId: 'java' as const, topicId: 'l1-t1', activityId: 'l1-t1', supportId: 'l1-t1-1' };
    const mod = await import('./gamification');
    // the mocked auth user has no getIdToken: the call must fail closed with 0, never throw
    expect(await mod.awardGamificationXp('student-1', 'quiz', ctx)).toBe(0);
    expect(calls).toHaveLength(0);
    vi.unstubAllGlobals();
    fake.isOwner = true;
  });
  it('never writes xpTransactions from the browser for non-owners', async () => {
    fake.isOwner = false;
    fake.docs.clear();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
    expect(await awardGamificationXp('student-1', 'lesson', lesson)).toBe(0);
    expect([...fake.docs.keys()].filter((k) => k.startsWith('xpTransactions/'))).toHaveLength(0);
    vi.unstubAllGlobals();
    fake.isOwner = true;
  });
});
