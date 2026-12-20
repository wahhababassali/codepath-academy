import { describe, expect, it } from 'vitest';
import { emptyProgress, type Progress } from './progress';
import { courseSummaries, lessonsCompleted, longestStreak, pickContinue, recentActivity, weeklyActivity } from './dashboardData';
import { COURSES } from '../content/courses';

const DAY = 86_400_000;
const attempt = (id: string, topicId: string, score: number, at: number) => ({ id, topicId, score, total: 10, at, missed: [], byKind: {} });
const firstIds = (course: 'java' | 'python') => [...COURSES[course].topics].sort((a, b) => a.level - b.level || a.order - b.order).map((t) => t.id);

describe('dashboard data', () => {
  it('a new student has no started course, no continue target and no recent activity', () => {
    const p = emptyProgress();
    const s = courseSummaries(p);
    expect(s).toHaveLength(8);
    expect(s.every((c) => !c.started && c.done === 0 && c.percent === 0)).toBe(true);
    expect(pickContinue(s, p)).toBeNull();
    expect(recentActivity(p)).toEqual([]);
  });
  it('counts only real completions and keeps courses separate', () => {
    const [j1] = firstIds('java'); const [p1, p2] = firstIds('python');
    const p: Progress = { ...emptyProgress(), completed: { [j1]: 1, [p1]: 2, [p2]: 3, 'not-a-lesson': 4 } };
    const s = courseSummaries(p);
    expect(s.find((c) => c.id === 'java')!.done).toBe(1);
    expect(s.find((c) => c.id === 'python')!.done).toBe(2);
    expect(lessonsCompleted(s)).toBe(3); // the unknown id is not counted
    expect(s.find((c) => c.id === 'go')!.started).toBe(false);
  });
  it('continues at the last visited unfinished lesson, otherwise the next unfinished one in the most recent course', () => {
    const [p1, p2, p3] = firstIds('python');
    const base: Progress = { ...emptyProgress(), completed: { [p1]: 10 } };
    expect(pickContinue(courseSummaries({ ...base, lastTopicId: p3 }), { ...base, lastTopicId: p3 })!.next!.id).toBe(p3);
    expect(pickContinue(courseSummaries({ ...base, lastTopicId: p1 }), { ...base, lastTopicId: p1 })!.next!.id).toBe(p2);
  });
  it('a finished course is never offered as the next activity', () => {
    const ids = firstIds('python');
    const p: Progress = { ...emptyProgress(), completed: Object.fromEntries(ids.map((id) => [id, 5])) };
    const s = courseSummaries(p);
    expect(s.find((c) => c.id === 'python')!.complete).toBe(true);
    expect(pickContinue(s, p)).toBeNull();
  });
  it('weekly activity is Monday to Sunday of the current week and counts lessons, quizzes and projects only', () => {
    const wed = Date.parse('2026-12-16T10:00:00Z'); // a Wednesday
    const [j1, j2] = firstIds('java');
    const mon = Date.parse('2026-12-14T08:00:00Z');
    const p: Progress = { ...emptyProgress(), completed: { [j1]: mon, [j2]: wed - 8 * DAY }, attempts: [attempt('a', j1, 8, wed)], projects: { x: wed }, achievements: { 'first-lesson': wed } };
    const w = weeklyActivity(p, wed);
    expect(w.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(w[0].key).toBe('2026-12-14');
    expect(w[0].lessons).toBe(1);
    expect(w[2]).toMatchObject({ quizzes: 1, projects: 1, total: 2, today: true });
    expect(w.reduce((n, d) => n + d.total, 0)).toBe(3); // last week's lesson and the achievement are excluded
    expect(w[3].future).toBe(true);
  });
  it('longest streak finds the longest run of consecutive days', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-11'])).toBe(3);
    expect(longestStreak(['2026-12-01', '2026-12-01'])).toBe(1);
  });
  it('recent activity lists each attempt once, newest first, with real scores', () => {
    const [j1] = firstIds('java');
    const a1 = attempt('same', j1, 9, 300);
    const p: Progress = { ...emptyProgress(), completed: { [j1]: 100 }, attempts: [a1, a1, attempt('b', j1, 4, 200)] };
    const r = recentActivity(p);
    expect(r.map((x) => x.id)).toEqual(['q-same', 'q-b', `l-${j1}`]);
    expect(r[0].detail).toBe('Quiz 9/10 (90%)');
    expect(r[1].good).toBe(false);
  });
  it('quiz average per course uses the best score per topic', () => {
    const [p1, p2] = firstIds('python');
    const p: Progress = { ...emptyProgress(), attempts: [attempt('1', p1, 4, 1), attempt('2', p1, 8, 2), attempt('3', p2, 6, 3)] };
    expect(courseSummaries(p).find((c) => c.id === 'python')!.bestQuizAverage).toBe(70); // (80 + 60) / 2
  });
});
