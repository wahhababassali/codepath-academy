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
  achievements: Record<string, number>; // achievementId -> time earned
}

export const emptyProgress = (): Progress => ({ completed: {}, attempts: [], projects: {}, activeDays: [], achievements: {} });

export const dayKey = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function withActiveDay(days: string[], t: number): string[] {
  const k = dayKey(t);
  return days.includes(k) ? days : [...days, k].sort();
}

/** Consecutive active days ending today or yesterday. */
export function currentStreak(days: string[], now = Date.now()): number {
  const set = new Set(days);
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  if (!set.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d.getTime()))) {
    n += 1;
    d.setDate(d.getDate() - 1);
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

export function levelProgress(p: Progress, level: number, writtenIds: Set<string>): { done: number; available: number; total: number } {
  const ids = topicIdsForLevel(level);
  return {
    done: ids.filter((id) => p.completed[id]).length,
    available: ids.filter((id) => writtenIds.has(id)).length,
    total: ids.length,
  };
}

export function overallProgress(p: Progress): { done: number; total: number } {
  return { done: ALL_TOPIC_IDS.filter((id) => p.completed[id]).length, total: ALL_TOPIC_IDS.length };
}

export function averagePercent(p: Progress): number | null {
  if (!p.attempts.length) return null;
  const best = new Map<string, number>();
  for (const a of p.attempts) best.set(a.topicId, Math.max(best.get(a.topicId) ?? 0, percentOf(a)));
  const vals = [...best.values()];
  return Math.round(vals.reduce((x, y) => x + y, 0) / vals.length);
}
