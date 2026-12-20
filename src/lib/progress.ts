import type { QuestionKind } from '../types';
import { ALL_TOPIC_IDS, topicIdsForLevel } from '../content/curriculum';

export interface Attempt {
  id: string;
  topicId: string;
  score: number;
  total: number;
  at: number;
  missed: string[];
  byKind: Partial<Record<QuestionKind, [number, number]>>;
}

export interface Progress {
  completed: Record<string, number>; // topicId -> time completed
  attempts: Attempt[];
  projects: Record<string, number>; // projectId -> time completed
  lastTopicId?: string;
  activeDays: string[]; // "YYYY-MM-DD", sorted
  streakCount?: number; // server-validated streak, when loaded from Firestore
  streakLastDay?: number; // UTC epoch-millisecond day boundary
  achievements: Record<string, number>; // achievementId -> time earned
}

export const emptyProgress = (): Progress => ({ completed: {}, attempts: [], projects: {}, activeDays: [], achievements: {} });

export const dayKey = (t: number): string => new Date(t).toISOString().slice(0, 10);

export function withActiveDay(days: string[], t: number): string[] {
  const k = dayKey(t);
  return days.includes(k) ? days : [...days, k].sort();
}

/** Consecutive active days ending today or yesterday. */
export function currentStreak(days: string[], now = Date.now()): number {
  const set = new Set(days);
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  if (!set.has(dayKey(d.getTime()))) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(dayKey(d.getTime()))) {
    n += 1;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

export function bestScore(p: Progress, topicId: string): Attempt | undefined {
  let best: Attempt | undefined;
  for (const a of p.attempts) {
    if (a.topicId !== topicId) continue;
    if (!best || a.score / a.total > best.score / best.total) best = a;
  }
  return best;
}

export const percentOf = (a: Attempt): number => (a.total ? Math.round((100 * a.score) / a.total) : 0);

export function levelProgress(
  p: Progress,
  level: number,
  writtenIds: Set<string>,
  courseTopicIds: string[] = topicIdsForLevel(level),
): { done: number; available: number; total: number } {
  const ids = courseTopicIds;
  return {
    done: ids.filter((id) => p.completed[id]).length,
    available: ids.filter((id) => writtenIds.has(id)).length,
    total: ids.length,
  };
}

export function overallProgress(p: Progress, topicIds: string[] = ALL_TOPIC_IDS): { done: number; total: number } {
  return { done: topicIds.filter((id) => p.completed[id]).length, total: topicIds.length };
}

export function averagePercent(p: Progress): number | null {
  if (!p.attempts.length) return null;
  const best = new Map<string, number>();
  for (const a of p.attempts) best.set(a.topicId, Math.max(best.get(a.topicId) ?? 0, percentOf(a)));
  const vals = [...best.values()];
  return Math.round(vals.reduce((x, y) => x + y, 0) / vals.length);
}
