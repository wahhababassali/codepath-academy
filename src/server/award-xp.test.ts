import { beforeEach, describe, expect, it } from 'vitest';
import answerKeyJson from '../../api/_data/answerKey.json';
import { buildAnswerKey, type AnswerKey } from '../../api/_lib/answerKeyBuild';
import { fakeStore } from '../../api/_lib/fakeStore';
import type { ServerDeps } from '../../api/_lib/store';
import { awardXp, createHandler, gradeQuiz, parseContext } from '../../api/award-xp';

const KEY = answerKeyJson as AnswerKey;
const DAY = 86_400_000;
const NOW = Date.parse('2026-12-14T10:00:00Z');
const TODAY = Math.floor(NOW / DAY) * DAY;
let fake: ReturnType<typeof fakeStore>;
let clock = NOW;
const deps = (): ServerDeps => ({
  store: fake.store, now: () => clock,
  verify: async (t) => t.startsWith('good-') ? { uid: t.slice(5).split('-')[0], emailVerified: !t.endsWith('-unverified') } : null,
});
const lessonCtx = { courseId: 'java', topicId: 'l1-t1', activityId: 'l1-t1', supportId: 'l1-t1' };
const seedLesson = (uid: string) => fake.seed(`users/${uid}/completed/l1-t1`, { at: 5 });
const allRight = (topicId: string) => KEY.topics[topicId].answers;
const xpDocs = () => [...fake.docs().keys()].filter((k) => k.startsWith('xpTransactions/'));

beforeEach(() => { fake = fakeStore(); clock = NOW; });

describe('answer key', () => {
  it('is up to date with the course content', () => { expect(KEY).toEqual(JSON.parse(JSON.stringify(buildAnswerKey()))); });
  it('covers all eight courses', () => {
    expect(new Set(Object.values(KEY.topics).map((t) => t.course))).toEqual(new Set(['java', 'python', 'javascript', 'cpp', 'mysql', 'csharp', 'kotlin', 'go']));
  });
});

describe('quiz grading is done by the server', () => {
  const topicId = 'py1-t1';
  const ctx = { courseId: 'python', topicId, activityId: topicId, supportId: `${topicId}-123` };
  it('awards 20 XP when the submitted answers score at least 70%', async () => {
    const r = await awardXp(deps(), 'u1', { activity: 'quiz', context: ctx, answers: allRight(topicId) });
    expect(r.body).toEqual({ awarded: 20, result: 'awarded' });
    expect(fake.docs().get(`xpTransactions/u1-quiz-python-${topicId}-${topicId}`)).toMatchObject({ amount: 20, uid: 'u1' });
  });
  it('awards nothing below 70% and nothing for a claimed score', async () => {
    const answers = Object.fromEntries(Object.keys(allRight(topicId)).map((id) => [id, 'definitely wrong']));
    expect((await awardXp(deps(), 'u1', { activity: 'quiz', context: ctx, answers })).body).toMatchObject({ awarded: 0, result: 'not-eligible' });
    expect((await awardXp(deps(), 'u1', { activity: 'quiz', context: ctx, score: 99, total: 99 })).status).toBe(400);
    expect(xpDocs()).toHaveLength(0);
  });
  it('exactly 70% passes, just under fails', () => {
    const ids = Object.keys(allRight(topicId));
    const total = ids.length;
    const need = Math.ceil(total * 0.7);
    const build = (right: number) => Object.fromEntries(ids.map((id, i) => [id, i < right ? allRight(topicId)[id] : 'x']));
    expect(gradeQuiz(topicId, build(need))!.score * 10).toBeGreaterThanOrEqual(total * 7);
    expect(gradeQuiz(topicId, build(need - 1))!.score * 10).toBeLessThan(total * 7);
  });
  it('rejects answers for questions that are not in the topic, or oversized answers', () => {
    expect(gradeQuiz(topicId, { nope: 'x' })).toBeNull();
    expect(gradeQuiz(topicId, { [Object.keys(allRight(topicId))[0]]: 'x'.repeat(5000) })).toBeNull();
    expect(gradeQuiz(topicId, [1, 2])).toBeNull();
  });
});

describe('duplicates and concurrency', () => {
  it('awards a lesson once, then reports duplicate', async () => {
    seedLesson('u1');
    const a = await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx });
    const b = await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx });
    expect([a.body, b.body]).toEqual([{ awarded: 10, result: 'awarded' }, { awarded: 0, result: 'duplicate' }]);
    expect(xpDocs()).toEqual(['xpTransactions/u1-lesson-java-l1-t1-l1-t1']);
  });
  it('20 simultaneous identical requests create exactly one award and one notification', async () => {
    seedLesson('u1');
    const results = await Promise.all(Array.from({ length: 20 }, () => awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx })));
    const awarded = results.filter((r) => r.body.awarded === 10);
    expect(awarded).toHaveLength(1);
    expect(results.filter((r) => r.status === 200 && r.body.result === 'duplicate')).toHaveLength(19);
    expect(xpDocs()).toHaveLength(1);
    expect([...fake.docs().keys()].filter((k) => k.startsWith('notifications/u1/items/'))).toHaveLength(1);
  });
  it('concurrent requests for different activities all succeed once each', async () => {
    fake.seed('users/u1/completed/l1-t1', { at: 1 });
    fake.seed('users/u1/completed/l1-t2', { at: 1 });
    const mk = (t: string) => ({ activity: 'lesson', context: { courseId: 'java', topicId: t, activityId: t, supportId: t } });
    const rs = await Promise.all([awardXp(deps(), 'u1', mk('l1-t1')), awardXp(deps(), 'u1', mk('l1-t2')), awardXp(deps(), 'u1', mk('l1-t1'))]);
    expect(rs.filter((r) => r.body.awarded === 10)).toHaveLength(2);
    expect(xpDocs()).toHaveLength(2);
  });
  it('does not double-award when an old-format transaction already exists', async () => {
    seedLesson('u1');
    fake.seed('xpTransactions/u1-lesson-l1-t1', { uid: 'u1' });
    expect((await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx })).body.result).toBe('duplicate');
  });
});

describe('plausibility-only awards and validation', () => {
  it('lesson without completion evidence is not awarded', async () => {
    expect((await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx })).body).toMatchObject({ awarded: 0, result: 'not-eligible' });
  });
  it("one user's evidence cannot be used by another", async () => {
    seedLesson('u1');
    expect((await awardXp(deps(), 'u2', { activity: 'lesson', context: lessonCtx })).body.awarded).toBe(0);
  });
  it('exercise XP is 15 and needs an existing exercise id plus matching evidence', async () => {
    const topic = 'py1-t1'; const ex = KEY.topics[topic].exercises[0];
    const ctx = { courseId: 'python', topicId: topic, activityId: ex, supportId: `python-${topic}-${ex}` };
    fake.seed(`users/u1/exercises/${ctx.supportId}`, { courseId: 'python', topicId: topic, activityId: ex });
    expect((await awardXp(deps(), 'u1', { activity: 'exercise', context: ctx })).body.awarded).toBe(15);
    expect((await awardXp(deps(), 'u1', { activity: 'exercise', context: { ...ctx, activityId: 'made-up', supportId: 'python-py1-t1-made-up' } })).status).toBe(400);
  });
  it('project XP is 100', async () => {
    const [pid, topic] = Object.entries(KEY.projects)[0];
    fake.seed(`users/u1/projects/${pid}`, { courseId: 'java', topicId: topic, at: 3 });
    const r = await awardXp(deps(), 'u1', { activity: 'project', context: { courseId: 'java', topicId: topic, activityId: pid, supportId: pid } });
    expect(r.body.awarded).toBe(100);
  });
  it('streak XP is 50 only for a 7-day milestone today, once', async () => {
    fake.seed('users/u1/streakState/current', { count: 7, lastDay: TODAY });
    for (let i = 0; i < 7; i++) fake.seed(`users/u1/streakDays/${TODAY - i * DAY}`, { at: 1 });
    const a = await awardXp(deps(), 'u1', { activity: 'streak' });
    const b = await awardXp(deps(), 'u1', { activity: 'streak' });
    expect([a.body.awarded, b.body.awarded]).toEqual([50, 0]);
    fake.seed('users/u2/streakState/current', { count: 6, lastDay: TODAY });
    expect((await awardXp(deps(), 'u2', { activity: 'streak' })).body.awarded).toBe(0);
  });
  it('certificates and unknown activities are refused; amounts cannot be chosen by the client', async () => {
    for (const activity of ['certificate', 'admin', '__proto__', 'constructor']) expect((await awardXp(deps(), 'u1', { activity, context: lessonCtx })).status).toBe(400);
    seedLesson('u1');
    await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx, amount: 99999 });
    expect(fake.docs().get('xpTransactions/u1-lesson-java-l1-t1-l1-t1')).toMatchObject({ amount: 10 });
  });
  it('rejects context for the wrong course, malformed ids and path tricks', () => {
    expect(parseContext('lesson', { ...lessonCtx, courseId: 'python' })).toBeNull();
    expect(parseContext('lesson', { ...lessonCtx, topicId: '../x', activityId: '../x', supportId: '../x' })).toBeNull();
    expect(parseContext('lesson', { ...lessonCtx, topicId: 'l9-t1' })).toBeNull();
    expect(parseContext('lesson', null)).toBeNull();
  });
  it('rate limits a user per minute and still allows other users', async () => {
    seedLesson('u1');
    let limited = 0;
    for (let i = 0; i < 25; i++) if ((await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx })).status === 429) limited += 1;
    expect(limited).toBe(5);
    expect((await awardXp(deps(), 'u2', { activity: 'lesson', context: lessonCtx })).status).toBe(200);
    clock += 61_000;
    expect((await awardXp(deps(), 'u1', { activity: 'lesson', context: lessonCtx })).status).toBe(200);
  });
});

describe('HTTP handler', () => {
  const call = (headers: Record<string, string>, body: unknown, method = 'POST', d: ServerDeps | null = deps()) => new Promise<{ code: number; body: any }>((resolve) => {
    const out = { code: 0, body: null as unknown };
    const res = { status(c: number) { out.code = c; return res; }, json(b: unknown) { resolve({ code: out.code, body: b as any }); } };
    void createHandler(() => d)({ method, headers, body }, res);
  });
  const token = 'good-u1-aaaaaaaaaaaaaaaaaaaa';
  it('requires POST, a bearer token and a valid, verified identity', async () => {
    expect((await call({}, {}, 'GET')).code).toBe(405);
    expect((await call({}, { activity: 'lesson', context: lessonCtx })).code).toBe(401);
    expect((await call({ authorization: 'Bearer bad token!' }, {})).code).toBe(401);
    expect((await call({ authorization: 'Bearer forged-aaaaaaaaaaaaaaaaaaaaaaaa' }, { activity: 'lesson', context: lessonCtx })).code).toBe(401);
    expect(xpDocs()).toHaveLength(0);
  });
  it('rejects unverified email, oversized bodies and unconfigured servers', async () => {
    const d: ServerDeps = { ...deps(), verify: async () => ({ uid: 'u1', emailVerified: false }) };
    expect((await call({ authorization: `Bearer ${token}` }, { activity: 'lesson', context: lessonCtx }, 'POST', d)).code).toBe(401);
    expect((await call({ authorization: `Bearer ${token}` }, { activity: 'quiz', pad: 'x'.repeat(50_000) })).code).toBe(400);
    expect((await call({ authorization: `Bearer ${token}` }, {}, 'POST', null)).code).toBe(503);
  });
  it('uses the uid from the verified token, never one sent in the body', async () => {
    fake.seed('users/u1/completed/l1-t1', { at: 1 });
    const r = await call({ authorization: 'Bearer good-u1-aaaaaaaaaaaaaaaaaaaa' }, { activity: 'lesson', context: lessonCtx, uid: 'victim' });
    expect(r.code).toBe(200);
    expect(xpDocs()).toEqual(['xpTransactions/u1-lesson-java-l1-t1-l1-t1']);
  });
});
