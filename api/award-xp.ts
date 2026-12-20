// POST /api/award-xp  — awards XP on the server so a browser cannot write its own XP.
// Header: Authorization: Bearer <Firebase ID token>.  Body: { activity, context, answers? }.
import answerKeyJson from './_data/answerKey.json' with { type: 'json' };
import type { AnswerKey } from './_lib/answerKeyBuild.js';
import { productionDeps } from './_lib/firebaseServer.js';
import { bearerToken, parseJsonBody, type ApiRequest, type ApiResponse } from './_lib/http.js';
import { checkLimits, SERVER_TIME, type LimitWindow, type ServerDeps, type Tx } from './_lib/store.js';

const KEY = answerKeyJson as AnswerKey;

export type XpActivity = 'lesson' | 'quiz' | 'exercise' | 'project' | 'streak';
const XP: Record<XpActivity, number> = { lesson: 10, quiz: 20, exercise: 15, project: 100, streak: 50 };
const PREFIX: Record<string, string> = { java: 'l', python: 'py', javascript: 'js', cpp: 'cpp', mysql: 'mysql', csharp: 'cs', kotlin: 'kt', go: 'go' };
const SAFE_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_SUPPORT_ID = /^[a-zA-Z0-9_-]{1,160}$/;
const MAX_BODY_CHARS = 40_000;
const MAX_OPTION_CHARS = 600;
const DAY = 86_400_000;
const LIMITS: LimitWindow[] = [
  { name: 'min', ms: 60_000, max: 20 },
  { name: 'day', ms: DAY, max: 400 },
];

interface Context { courseId: string; topicId: string; activityId: string; supportId: string }
export type AwardResult = { status: number; body: { awarded?: number; result?: 'awarded' | 'duplicate' | 'not-eligible'; error?: string } };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const err = (status: number, error: string): AwardResult => ({ status, body: { error } });

export function txId(uid: string, activity: XpActivity, c: Context): string {
  return `${uid}-${activity}-${c.courseId}-${c.topicId}-${c.activityId}`;
}
const legacyId = (uid: string, activity: XpActivity, activityId: string) => `${uid}-${activity}-${activityId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)}`;

export function parseContext(activity: XpActivity, raw: unknown): Context | null {
  if (!isRecord(raw)) return null;
  const { courseId, topicId, activityId, supportId } = raw;
  if (typeof courseId !== 'string' || typeof topicId !== 'string' || typeof activityId !== 'string' || typeof supportId !== 'string') return null;
  if (!SAFE_ID.test(activityId) || !SAFE_SUPPORT_ID.test(supportId) || !SAFE_ID.test(topicId)) return null;
  const prefix = PREFIX[courseId];
  if (!prefix || !new RegExp(`^${prefix}[1-6]-t[1-9][0-9]?$`).test(topicId)) return null;
  const topic = KEY.topics[topicId];
  if (!topic || topic.course !== courseId) return null;
  if ((activity === 'lesson' || activity === 'quiz') && activityId !== topicId) return null;
  if (activity === 'lesson' && supportId !== topicId) return null;
  if (activity === 'project' && (supportId !== activityId || KEY.projects[activityId] !== topicId)) return null;
  if (activity === 'exercise' && (!topic.exercises.includes(activityId) || supportId !== `${courseId}-${topicId}-${activityId}`)) return null;
  return { courseId, topicId, activityId, supportId };
}

/** Server-side grading: score = answers that equal the correct option text; unanswered questions count as wrong. */
export function gradeQuiz(topicId: string, answers: unknown): { score: number; total: number } | null {
  const topic = KEY.topics[topicId];
  if (!topic || !isRecord(answers)) return null;
  const ids = Object.keys(topic.answers);
  const given = Object.keys(answers);
  if (given.length > ids.length) return null;
  let score = 0;
  for (const id of given) {
    const chosen = answers[id];
    if (!(id in topic.answers) || typeof chosen !== 'string' || chosen.length > MAX_OPTION_CHARS) return null;
    if (chosen === topic.answers[id]) score += 1;
  }
  return { score, total: ids.length };
}

const positiveInt = (v: unknown) => Number.isInteger(v) && (v as number) > 0;

async function evaluate(tx: Tx, uid: string, activity: XpActivity, c: Context, answers: unknown): Promise<{ ok: boolean }> {
  if (activity === 'quiz') {
    const grade = gradeQuiz(c.topicId, answers);
    return { ok: !!grade && grade.total > 0 && grade.score * 10 >= grade.total * 7 };
  }
  if (activity === 'lesson') {
    const d = await tx.get(`users/${uid}/completed/${c.topicId}`);
    return { ok: !!d && positiveInt(d.at) };
  }
  if (activity === 'exercise') {
    const d = await tx.get(`users/${uid}/exercises/${c.supportId}`);
    return { ok: !!d && d.courseId === c.courseId && d.topicId === c.topicId && d.activityId === c.activityId };
  }
  if (activity === 'project') {
    const d = await tx.get(`users/${uid}/projects/${c.activityId}`);
    return { ok: !!d && d.courseId === c.courseId && d.topicId === c.topicId && positiveInt(d.at) };
  }
  return { ok: false };
}

async function evaluateStreak(tx: Tx, uid: string, now: number): Promise<{ ok: boolean; context?: Context; milestone?: number }> {
  const state = await tx.get(`users/${uid}/streakState/current`);
  const today = Math.floor(now / DAY) * DAY;
  if (!state || !Number.isInteger(state.count) || !Number.isInteger(state.lastDay)) return { ok: false };
  const count = state.count as number;
  const lastDay = state.lastDay as number;
  if (count < 7 || count % 7 !== 0 || lastDay !== today) return { ok: false };
  const days = await Promise.all(Array.from({ length: 7 }, (_, i) => tx.get(`users/${uid}/streakDays/${lastDay - (6 - i) * DAY}`)));
  const done = await tx.get(`users/${uid}/streakMilestones/${lastDay}`);
  if (done || days.some((d) => !d)) return { ok: false };
  const activityId = `day-${lastDay}`;
  return { ok: true, milestone: count, context: { courseId: 'platform', topicId: 'streak', activityId, supportId: activityId } };
}

export async function awardXp(deps: ServerDeps, uid: string, body: unknown): Promise<AwardResult> {
  if (!isRecord(body) || typeof body.activity !== 'string' || !Object.prototype.hasOwnProperty.call(XP, body.activity)) return err(400, 'Invalid request');
  const activity = body.activity as XpActivity;
  const parsed = activity === 'streak' ? null : parseContext(activity, body.context);
  if (activity !== 'streak' && !parsed) return err(400, 'Invalid request');
  if (activity === 'quiz' && !gradeQuiz(parsed!.topicId, body.answers)) return err(400, 'Invalid request');

  const now = deps.now();
  const limiterPath = `rateLimits/xp-${uid}`;
  return deps.store.run(async (tx): Promise<AwardResult> => {
    // all reads first
    const limiter = await tx.get(limiterPath);
    const { allowed, next } = checkLimits(limiter, LIMITS, now);
    if (!allowed) return err(429, 'Too many requests, please try again shortly');

    let context = parsed;
    let milestone = 0;
    let streakEligible = true;
    if (activity === 'streak') {
      const s = await evaluateStreak(tx, uid, now);
      streakEligible = s.ok;
      context = s.context ?? null;
      milestone = s.milestone ?? 0;
    }
    if (!context) {
      tx.set(limiterPath, next);
      return { status: 200, body: { awarded: 0, result: 'not-eligible' } };
    }
    const id = txId(uid, activity, context);
    const [existing, old] = await Promise.all([tx.get(`xpTransactions/${id}`), tx.get(`xpTransactions/${legacyId(uid, activity, context.activityId)}`)]);
    const evidence = activity === 'streak' ? { ok: streakEligible } : await evaluate(tx, uid, activity, context, body.answers);

    tx.set(limiterPath, next);
    if (existing || old) return { status: 200, body: { awarded: 0, result: 'duplicate' } };
    if (!evidence.ok) return { status: 200, body: { awarded: 0, result: 'not-eligible' } };

    const amount = XP[activity];
    if (activity === 'streak') tx.create(`users/${uid}/streakMilestones/${context.activityId.slice(4)}`, { activityId: context.activityId, milestone, at: SERVER_TIME });
    tx.create(`xpTransactions/${id}`, { uid, activity, courseId: context.courseId, topicId: context.topicId, activityId: context.activityId, supportId: context.supportId, amount, at: SERVER_TIME });
    tx.create(`notifications/${uid}/items/xp-${id}`.slice(0, 300), { title: 'XP awarded', body: `You earned ${amount} XP.`, read: false, type: 'xp', createdAt: SERVER_TIME });
    return { status: 200, body: { awarded: amount, result: 'awarded' } };
  });
}

export function createHandler(getDeps: () => ServerDeps | null) {
  return async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
    if (request.method !== 'POST') { response.status(405).json({ error: 'Method not allowed' }); return; }
    const token = bearerToken(request);
    if (!token) { response.status(401).json({ error: 'Sign in to earn XP' }); return; }
    const deps = getDeps();
    if (!deps) { response.status(503).json({ error: 'XP service is not configured' }); return; }
    const body = parseJsonBody(request.body, MAX_BODY_CHARS);
    if (body === undefined) { response.status(400).json({ error: 'Invalid request' }); return; }
    const identity = await deps.verify(token);
    if (!identity || !identity.emailVerified) { response.status(401).json({ error: 'Sign in to earn XP' }); return; }
    try {
      const result = await awardXp(deps, identity.uid, body);
      response.status(result.status).json(result.body);
    } catch {
      response.status(500).json({ error: 'Something went wrong, please try again' });
    }
  };
}

export default createHandler(productionDeps);