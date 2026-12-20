import type { Lang, QuestionKind } from '../types';
import { ALL_TOPICS } from '../content';
import { COURSES, outlineTitle } from '../content/courses';
import { LANG, LANG_IDS } from './langs';
import { dayKey, percentOf, type Progress } from './progress';

export interface TrendPoint { label: string; value: number; at: number }
export interface LevelStat { courseId: Lang; level: number; title: string; done: number; total: number; lessonPercent: number; quizPercent: number | null }
export interface WeakTopic { topicId: string; title: string; percent: number }

export interface Analytics {
  attempts: number;
  questionsAnswered: number;
  accuracy: number | null; // all attempts together, percent
  bestPercent: number | null;
  trend: TrendPoint[]; // newest last, at most 12
  trendDelta: number | null; // last 3 attempts versus the 3 before, in percentage points
  byKind: { kind: QuestionKind; percent: number; asked: number }[];
  levels: LevelStat[];
  weakTopics: WeakTopic[];
  heat: Record<string, number>; // day key -> activity count
  activeDays: number;
  studyMinutes: number; // estimated: the stated length of every completed lesson
  perfectQuizzes: number;
}

const KINDS: QuestionKind[] = ['concept', 'trace', 'output', 'debug', 'practical'];

export function computeAnalytics(p: Progress): Analytics {
  const attempts = [...p.attempts].sort((a, b) => a.at - b.at);
  let right = 0;
  let asked = 0;
  const kindTotals: Record<string, [number, number]> = {};
  for (const a of attempts) {
    right += a.score;
    asked += a.total;
    for (const [k, v] of Object.entries(a.byKind)) {
      if (!v) continue;
      const cur = kindTotals[k] ?? [0, 0];
      cur[0] += v[0];
      cur[1] += v[1];
      kindTotals[k] = cur;
    }
  }

  const trend = attempts.slice(-12).map((a, i) => ({ label: `#${attempts.length - Math.min(12, attempts.length) + i + 1}`, value: percentOf(a), at: a.at }));
  let trendDelta: number | null = null;
  if (attempts.length >= 4) {
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    const pct = attempts.map(percentOf);
    const last = pct.slice(-3);
    const before = pct.slice(-6, -3);
    if (before.length) trendDelta = Math.round(avg(last) - avg(before));
  }

  const bestByTopic = new Map<string, number>();
  for (const a of attempts) bestByTopic.set(a.topicId, Math.max(bestByTopic.get(a.topicId) ?? 0, percentOf(a)));

  const writtenIds = new Set(ALL_TOPICS.map((topic) => topic.id));
  const levels: LevelStat[] = LANG_IDS.flatMap((courseId) =>
    COURSES[courseId].levels.flatMap((lv) => {
      const ids = COURSES[courseId].idsForLevel(lv.level).filter((id) => writtenIds.has(id));
      if (ids.length === 0) return [];
      const done = ids.filter((id) => p.completed[id]).length;
      const scores = ids.map((id) => bestByTopic.get(id)).filter((v): v is number => v !== undefined);
      return [{
        courseId,
        level: lv.level,
        title: `${LANG[courseId].name} · ${lv.title}`,
        done,
        total: ids.length,
        lessonPercent: ids.length ? Math.round((100 * done) / ids.length) : 0,
        quizPercent: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null,
      }];
    }),
  );

  const weakTopics = [...bestByTopic.entries()]
    .filter(([, v]) => v < 70)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 4)
    .map(([topicId, percent]) => ({ topicId, title: outlineTitle(topicId) ?? topicId, percent }));

  const heat: Record<string, number> = {};
  const bump = (t: number) => { const k = dayKey(t); heat[k] = (heat[k] ?? 0) + 1; };
  Object.values(p.completed).forEach(bump);
  Object.values(p.projects).forEach(bump);
  Object.values(p.achievements).forEach(bump);
  attempts.forEach((a) => bump(a.at));
  for (const d of p.activeDays) heat[d] = Math.max(heat[d] ?? 0, 1);

  const minutes = new Map(ALL_TOPICS.map((t) => [t.id, t.minutes]));
  const studyMinutes = Object.keys(p.completed).reduce((s, id) => s + (minutes.get(id) ?? 0), 0);

  return {
    attempts: attempts.length,
    questionsAnswered: asked,
    accuracy: asked ? Math.round((100 * right) / asked) : null,
    bestPercent: attempts.length ? Math.max(...attempts.map(percentOf)) : null,
    trend,
    trendDelta,
    byKind: KINDS.filter((k) => kindTotals[k]).map((k) => ({ kind: k, percent: Math.round((100 * kindTotals[k][0]) / kindTotals[k][1]), asked: kindTotals[k][1] })),
    levels,
    weakTopics,
    heat,
    activeDays: new Set([...p.activeDays, ...Object.keys(heat)]).size,
    studyMinutes,
    perfectQuizzes: attempts.filter((a) => a.total > 0 && a.score === a.total).length,
  };
}

/** The last `weeks` weeks as columns of 7 days (Monday first), ending with the current week. */
export function heatGrid(heat: Record<string, number>, weeks = 16, now = Date.now()): { key: string; count: number; future: boolean }[][] {
  const end = new Date(now);
  end.setHours(12, 0, 0, 0);
  const mondayOffset = (end.getDay() + 6) % 7;
  const start = new Date(end);
  start.setDate(end.getDate() - mondayOffset - (weeks - 1) * 7);
  const cols: { key: string; count: number; future: boolean }[][] = [];
  const d = new Date(start);
  for (let w = 0; w < weeks; w++) {
    const col: { key: string; count: number; future: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const key = dayKey(d.getTime());
      col.push({ key, count: heat[key] ?? 0, future: d.getTime() > end.getTime() });
      d.setDate(d.getDate() + 1);
    }
    cols.push(col);
  }
  return cols;
}
