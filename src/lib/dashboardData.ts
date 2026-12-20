import type { Lang, Topic } from '../types';
import { COURSES, outlineTitle } from '../content/courses';
import { getProject } from '../content';
import { LANG, LANG_IDS } from './langs';
import { ACHIEVEMENTS, titleOf } from './achievements';
import { dayKey, percentOf, type Progress } from './progress';

/** Pure helpers for the student dashboard. Everything here is derived from the stored Progress; nothing is invented. */

export interface CourseSummary {
  id: Lang;
  name: string;
  path: string;
  total: number;        // lessons that are written for this course
  done: number;         // lessons with a completion record
  percent: number;
  started: boolean;     // any lesson completed, any quiz attempt, or last visited lesson in this course
  complete: boolean;
  next?: Topic;         // lesson to open next (the last visited one if unfinished, else the first unfinished)
  nextLevelTitle?: string;
  lastAt: number;       // time of the most recent completion or quiz attempt in this course (0 if none)
  quizzesTaken: number;
  bestQuizAverage: number | null; // mean of the best score per topic, same rule as averagePercent()
}

const sortTopics = (topics: Topic[]) => [...topics].sort((a, b) => a.level - b.level || a.order - b.order);

export function courseSummaries(p: Progress): CourseSummary[] {
  return LANG_IDS.map((id) => {
    const topics = sortTopics(COURSES[id].topics);
    const ids = new Set(topics.map((t) => t.id));
    const done = topics.filter((t) => p.completed[t.id]).length;
    const attempts = p.attempts.filter((a) => ids.has(a.topicId));
    const completionTimes = topics.map((t) => p.completed[t.id]).filter((t): t is number => typeof t === 'number');
    const lastAt = Math.max(0, ...completionTimes, ...attempts.map((a) => a.at));
    const lastHere = p.lastTopicId && ids.has(p.lastTopicId) ? topics.find((t) => t.id === p.lastTopicId) : undefined;
    const resume = lastHere && !p.completed[lastHere.id] ? lastHere : undefined;
    const next = resume ?? topics.find((t) => !p.completed[t.id]);
    const best = new Map<string, number>();
    for (const a of attempts) best.set(a.topicId, Math.max(best.get(a.topicId) ?? 0, percentOf(a)));
    const vals = [...best.values()];
    return {
      id,
      name: LANG[id].name,
      path: LANG[id].path,
      total: topics.length,
      done,
      percent: topics.length ? Math.round((100 * done) / topics.length) : 0,
      started: done > 0 || attempts.length > 0 || Boolean(lastHere),
      complete: topics.length > 0 && done === topics.length,
      next,
      nextLevelTitle: next ? COURSES[id].levels.find((l) => l.level === next.level)?.title : undefined,
      lastAt,
      quizzesTaken: attempts.length,
      bestQuizAverage: vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null,
    };
  });
}

/** The most relevant next lesson: the last visited unfinished lesson, otherwise the most recently active unfinished course. */
export function pickContinue(summaries: CourseSummary[], p: Progress): CourseSummary | null {
  const open = summaries.filter((s) => s.started && !s.complete && s.next);
  if (open.length === 0) return null;
  const viaLast = open.find((s) => p.lastTopicId && s.next?.id === p.lastTopicId);
  if (viaLast) return viaLast;
  return [...open].sort((a, b) => b.lastAt - a.lastAt)[0];
}

export function lessonsCompleted(summaries: CourseSummary[]): number {
  return summaries.reduce((n, s) => n + s.done, 0);
}

export interface WeekDay { key: string; label: string; lessons: number; quizzes: number; projects: number; total: number; today: boolean; future: boolean }

const LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monday to Sunday of the current week. Days are UTC days, the same convention as the streak and activeDays. */
export function weeklyActivity(p: Progress, now = Date.now()): WeekDay[] {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  const monday = d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000;
  const todayKey = dayKey(now);
  const count = (times: number[], key: string) => times.filter((t) => dayKey(t) === key).length;
  const lessonTimes = Object.values(p.completed);
  const quizTimes = p.attempts.map((a) => a.at);
  const projectTimes = Object.values(p.projects);
  return LABELS.map((label, i) => {
    const key = dayKey(monday + i * 86_400_000);
    const lessons = count(lessonTimes, key);
    const quizzes = count(quizTimes, key);
    const projects = count(projectTimes, key);
    return { key, label, lessons, quizzes, projects, total: lessons + quizzes + projects, today: key === todayKey, future: key > todayKey };
  });
}

export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of sorted) {
    const t = Date.parse(`${k}T00:00:00Z`);
    run = prev !== null && t - prev === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export interface ActivityItem { id: string; at: number; kind: 'lesson' | 'quiz' | 'project' | 'achievement'; text: string; detail?: string; to: string; good?: boolean }

export function recentActivity(p: Progress, limit = 8): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const [id, at] of Object.entries(p.completed)) items.push({ id: `l-${id}`, at, kind: 'lesson', text: outlineTitle(id) ?? id, detail: 'Lesson completed', to: `/lesson/${id}` });
  const seen = new Set<string>();
  for (const a of p.attempts) {
    if (seen.has(a.id)) continue; // never list one attempt twice
    seen.add(a.id);
    const pct = percentOf(a);
    items.push({ id: `q-${a.id}`, at: a.at, kind: 'quiz', text: outlineTitle(a.topicId) ?? a.topicId, detail: `Quiz ${a.score}/${a.total} (${pct}%)`, to: `/quiz/${a.topicId}`, good: pct >= 70 });
  }
  for (const [id, at] of Object.entries(p.projects)) items.push({ id: `p-${id}`, at, kind: 'project', text: getProject(id)?.title ?? id, detail: 'Project completed', to: `/projects/${id}` });
  for (const [id, at] of Object.entries(p.achievements)) items.push({ id: `a-${id}`, at, kind: 'achievement', text: titleOf(id), detail: 'Achievement earned', to: '/progress' });
  return items.sort((x, y) => y.at - x.at).slice(0, limit);
}

export function achievementStatus(p: Progress) {
  return ACHIEVEMENTS.map((a) => ({ id: a.id, title: a.title, description: a.description, earnedAt: p.achievements[a.id] ?? null }));
}
