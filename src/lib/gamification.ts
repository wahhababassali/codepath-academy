import { collection, doc, getDocs, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import { getProject, getTopic } from '../content';
import type { Lang } from '../types';
import { firebase, modeInfo } from './firebase';
import { currentStreak, type Progress } from './progress';

export type GamificationActivity = 'lesson' | 'quiz' | 'exercise' | 'project' | 'streak' | 'certificate';

export interface XpActivityContext {
  courseId: Lang | 'platform';
  topicId: string;
  activityId: string;
  supportId: string;
}

const XP: Record<GamificationActivity, number> = {
  lesson: 10,
  quiz: 20,
  exercise: 15,
  project: 100,
  streak: 50,
  certificate: 150,
};

const COURSE_PREFIX: Record<Lang, string> = {
  java: 'l',
  python: 'py',
  javascript: 'js',
  cpp: 'cpp',
  mysql: 'mysql',
  csharp: 'cs',
  kotlin: 'kt',
  go: 'go',
};

const SAFE_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_SUPPORT_ID = /^[a-zA-Z0-9_-]{1,160}$/;
const VALID_COURSES = Object.keys(COURSE_PREFIX) as Lang[];

export function exerciseCompletionId(courseId: Lang, topicId: string, exerciseId: string): string {
  return `${courseId}-${topicId}-${exerciseId}`;
}

export function xpTransactionId(uid: string, activity: GamificationActivity, context: XpActivityContext): string {
  return `${uid}-${activity}-${context.courseId}-${context.topicId}-${context.activityId}`;
}

function validContext(activity: GamificationActivity, context: XpActivityContext): boolean {
  if (!context || typeof context !== 'object' || !SAFE_ID.test(context.activityId) || !SAFE_SUPPORT_ID.test(context.supportId)) return false;
  if (!VALID_COURSES.includes(context.courseId as Lang)) return false;
  const prefix = COURSE_PREFIX[context.courseId as Lang];
  return new RegExp(`^${prefix}[1-6]-t[1-9][0-9]?$`).test(context.topicId)
    && (activity !== 'lesson' && activity !== 'quiz' || context.activityId === context.topicId)
    && (activity !== 'lesson' || context.supportId === context.topicId)
    && (activity !== 'project' || context.supportId === context.activityId);
}

function legacyTransactionId(uid: string, activity: GamificationActivity, activityId: string): string {
  return `${uid}-${activity}-${activityId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)}`;
}

function evidencePath(uid: string, activity: GamificationActivity, context: XpActivityContext): string | null {
  if (activity === 'lesson') return `users/${uid}/completed/${context.topicId}`;
  if (activity === 'quiz') return `users/${uid}/attempts/${context.supportId}`;
  if (activity === 'exercise') return `users/${uid}/exercises/${context.supportId}`;
  if (activity === 'project') return `users/${uid}/projects/${context.activityId}`;
  return null;
}

function hasValidEvidence(activity: GamificationActivity, context: XpActivityContext, data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  if (activity === 'lesson') return Number.isInteger(data.at) && Number(data.at) > 0;
  if (activity === 'quiz') {
    return data.topicId === context.topicId
      && Number.isInteger(data.score)
      && Number.isInteger(data.total)
      && Number(data.total) > 0
      && Number(data.score) / Number(data.total) >= 0.7;
  }
  if (activity === 'exercise') {
    return data.courseId === context.courseId
      && data.topicId === context.topicId
      && data.activityId === context.activityId;
  }
  if (activity === 'project') {
    return data.courseId === context.courseId
      && data.topicId === context.topicId
      && Number.isInteger(data.at)
      && Number(data.at) > 0;
  }
  return false;
}

async function isCurrentPlatformOwner(uid: string): Promise<boolean> {
  const { auth } = firebase();
  const user = auth.currentUser;
  if (user?.uid !== uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error('XP can only be awarded to the signed-in user.');
  }
  const token = await user.getIdTokenResult();
  return token.claims.owner === true;
}

/** Quiz answers (question id -> text of the chosen option) kept in memory until the attempt is sent for server grading. */
const pendingQuizAnswers = new Map<string, Record<string, string>>();
export function registerQuizAnswers(attemptId: string, answers: Record<string, string>): void {
  pendingQuizAnswers.set(attemptId, answers);
  if (pendingQuizAnswers.size > 20) pendingQuizAnswers.delete(pendingQuizAnswers.keys().next().value as string);
}

/**
 * Ask the server (api/award-xp) to award XP. The server verifies the Firebase ID token, grades quizzes itself and
 * writes the transaction with the Admin SDK. Never throws: when the server is unreachable or unconfigured, no XP is given.
 */
async function awardViaServer(uid: string, activity: GamificationActivity, context?: XpActivityContext, answers?: Record<string, string>): Promise<number> {
  try {
    const user = firebase().auth.currentUser;
    if (!user || user.uid !== uid) return 0;
    const token = await user.getIdToken();
    const response = await fetch('/api/award-xp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ activity, context, answers }),
    });
    if (!response.ok) return 0;
    const data = await response.json() as { awarded?: unknown };
    return typeof data.awarded === 'number' && data.awarded > 0 ? data.awarded : 0;
  } catch {
    return 0;
  }
}

async function notifyAward(uid: string, amount: number): Promise<void> {
  try {
    await addNotification(uid, 'XP awarded', `You earned ${amount} XP.`);
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
    throw new Error(`XP was recorded, but its notification could not be saved (${code}).`);
  }
}

export async function awardGamificationXp(
  uid: string,
  activity: GamificationActivity,
  context: XpActivityContext,
): Promise<number> {
  if (activity === 'certificate') return 0;
  if (activity === 'streak') throw new Error('Streak XP requires a verified streak milestone.');
  if (!Object.prototype.hasOwnProperty.call(XP, activity)) throw new Error('Unknown XP activity.');
  if (!validContext(activity, context)) throw new Error('Invalid XP award context.');
  if (modeInfo.mode !== 'firebase') return 0;
  if (!await isCurrentPlatformOwner(uid)) {
    const attemptId = context.supportId;
    const answers = activity === 'quiz' ? pendingQuizAnswers.get(attemptId) : undefined;
    if (activity === 'quiz' && !answers) return 0;
    const awarded = await awardViaServer(uid, activity, context, answers);
    if (activity === 'quiz' && awarded > 0) pendingQuizAnswers.delete(attemptId);
    return awarded;
  }
  const { db } = firebase();

  const ref = doc(db, 'xpTransactions', xpTransactionId(uid, activity, context));
  const oldRef = doc(db, 'xpTransactions', legacyTransactionId(uid, activity, context.activityId));
  const proofPath = evidencePath(uid, activity, context);
  if (!proofPath) return 0;
  const proofRef = doc(db, proofPath);
  const award = await runTransaction(db, async (transaction) => {
    const [existing, old, proof] = await Promise.all([
      transaction.get(ref),
      transaction.get(oldRef),
      transaction.get(proofRef),
    ]);
    if (existing.exists() || old.exists() || !hasValidEvidence(activity, context, proof.data())) return 0;
    transaction.set(ref, {
      uid,
      activity,
      courseId: context.courseId,
      topicId: context.topicId,
      activityId: context.activityId,
      supportId: context.supportId,
      amount: XP[activity],
      at: serverTimestamp(),
    });
    return XP[activity];
  });
  if (award > 0) await notifyAward(uid, award);
  return award;
}

export async function awardCurrentStreakXp(uid: string): Promise<number> {
  if (modeInfo.mode !== 'firebase') return 0;
  if (!await isCurrentPlatformOwner(uid)) return awardViaServer(uid, 'streak');
  const { db } = firebase();

  const stateRef = doc(db, 'users', uid, 'streakState', 'current');
  const amount = await runTransaction(db, async (transaction) => {
    const state = await transaction.get(stateRef);
    if (!state.exists()) return 0;
    const data = state.data();
    const milestone = data.count;
    const lastDay = data.lastDay;
    const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    if (!Number.isInteger(milestone) || milestone < 7 || milestone % 7 !== 0 || lastDay !== today) return 0;

    const activityId = `day-${lastDay}`;
    const context: XpActivityContext = {
      courseId: 'platform',
      topicId: 'streak',
      activityId,
      supportId: activityId,
    };
    const ref = doc(db, 'xpTransactions', xpTransactionId(uid, 'streak', context));
    const milestoneRef = doc(db, 'users', uid, 'streakMilestones', String(lastDay));
    const dayRefs = Array.from({ length: 7 }, (_, index) =>
      doc(db, 'users', uid, 'streakDays', String(lastDay - (6 - index) * 86_400_000)),
    );
    const [existing, milestoneDoc, ...days] = await Promise.all([
      transaction.get(ref),
      transaction.get(milestoneRef),
      ...dayRefs.map((dayRef) => transaction.get(dayRef)),
    ]);
    if (existing.exists() || milestoneDoc.exists() || days.some((day) => !day.exists())) return 0;

    transaction.set(milestoneRef, {
      activityId,
      milestone,
      at: serverTimestamp(),
    });
    transaction.set(ref, {
      uid,
      activity: 'streak',
      courseId: 'platform',
      topicId: 'streak',
      activityId,
      supportId: activityId,
      amount: XP.streak,
      at: serverTimestamp(),
    });
    return XP.streak;
  });
  if (amount > 0) await notifyAward(uid, amount);
  return amount;
}

export async function addNotification(uid: string, title: string, body: string): Promise<void> {
  if (modeInfo.mode !== 'firebase') return;
  const { db } = firebase();
  const { addDoc } = await import('firebase/firestore');
  await addDoc(collection(db, `notifications/${uid}/items`), {
    title,
    body,
    read: false,
    type: 'xp',
    createdAt: serverTimestamp(),
  });
}

export async function getXpTotal(uid: string): Promise<number> {
  if (modeInfo.mode !== 'firebase') return 0;
  const { db, auth } = firebase();
  if (!auth.currentUser) throw new Error('Sign in to view XP totals.');
  const snapshot = await getDocs(query(collection(db, 'xpTransactions'), where('uid', '==', uid)));
  return snapshot.docs.reduce((total, transaction) => {
    const data = transaction.data();
    return Number.isInteger(data.amount) && data.amount > 0 ? total + data.amount : total;
  }, 0);
}

export async function awardVerifiedProgress(uid: string, activity: GamificationActivity, key: string, progress: Progress): Promise<void> {
  if (activity === 'certificate' || activity === 'streak') return;
  if (!uid) return;
  let qualifiesForStreak = false;
  const awards: Promise<number>[] = [];

  if (activity === 'lesson' && progress.completed[key]) {
    const topic = getTopic(key);
    if (!topic) return;
    const courseId = topic.language ?? 'java';
    awards.push(awardGamificationXp(uid, 'lesson', {
      courseId,
      topicId: key,
      activityId: key,
      supportId: key,
    }));
    qualifiesForStreak = true;
  }
  if (activity === 'quiz') {
    const attempt = progress.attempts.find((candidate) =>
      candidate.topicId === key && candidate.total > 0 && candidate.score / candidate.total >= 0.7,
    );
    const topic = getTopic(key);
    if (attempt && topic) {
      awards.push(awardGamificationXp(uid, 'quiz', {
        courseId: topic.language ?? 'java',
        topicId: key,
        activityId: key,
        supportId: attempt.id,
      }));
    }
    qualifiesForStreak = progress.attempts.some((candidate) => candidate.topicId === key);
  }
  if (activity === 'project' && progress.projects[key]) {
    const project = getProject(key);
    const topicId = project?.topics[0];
    if (!topicId) return;
    awards.push(awardGamificationXp(uid, 'project', {
      courseId: 'java',
      topicId,
      activityId: key,
      supportId: key,
    }));
    qualifiesForStreak = true;
  }

  if (qualifiesForStreak) awards.push(awardCurrentStreakXp(uid));
  const results = await Promise.allSettled(awards);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed?.status === 'rejected') throw failed.reason;
}

export function streakForProgress(progress: Progress): number {
  if (typeof progress.streakCount !== 'number') return currentStreak(progress.activeDays);
  if (typeof progress.streakLastDay !== 'number') return 0;
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  return progress.streakLastDay >= today - 86_400_000 && progress.streakLastDay <= today
    ? progress.streakCount
    : 0;
}
