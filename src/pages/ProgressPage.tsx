import { Link } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { ACHIEVEMENTS } from '../lib/achievements';
import { ALL_TOPICS } from '../content';
import { COURSES, outlineTitle } from '../content/courses';
import { LANG, LANG_IDS } from '../lib/langs';
import { averagePercent, bestScore, dayKey, levelProgress, overallProgress, percentOf } from '../lib/progress';
import { streakForProgress } from '../lib/gamification';
import { KIND_LABEL } from '../lib/quiz';
import type { QuestionKind } from '../types';
import { PageHero } from '../components/PageHero';

export function ProgressPage() {
  const { progress } = useApp();
  const topicIds = ALL_TOPICS.map((topic) => topic.id);
  const written = new Set(topicIds);
  const overall = overallProgress(progress, topicIds);
  const avg = averagePercent(progress);
  const streak = streakForProgress(progress);
  const empty = progress.attempts.length === 0 && overall.done === 0;

  // Accuracy by question type across every attempt.
  const kinds: Partial<Record<QuestionKind, [number, number]>> = {};
  for (const a of progress.attempts) {
    for (const [k, v] of Object.entries(a.byKind) as [QuestionKind, [number, number]][]) {
      const cur = kinds[k] ?? [0, 0];
      kinds[k] = [cur[0] + v[0], cur[1] + v[1]];
    }
  }

  // Last 14 days of activity.
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return { key: dayKey(d.getTime()), label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) };
  });
  const active = new Set(progress.activeDays);

  return (
    <>
      <PageHero gif art="chart" eyebrow="Your journey" title="My progress" lede="Your lessons, quizzes and badges so far." />
      {empty && <p className="empty card">No progress yet. Complete a lesson or take a quiz and your scores and statistics will appear on this page.</p>}
      <div className="stats on-light">
        <div><b>{overall.done}<small>/{overall.total}</small></b><span>lessons completed</span></div>
        <div><b>{progress.attempts.length}</b><span>quiz attempts</span></div>
        <div><b>{avg === null ? '–' : `${avg}%`}</b><span>average best score</span></div>
        <div><b>{streak}</b><span>day streak</span></div>
      </div>

      <section className="card" aria-labelledby="lv-h">
        <h2 id="lv-h">Levels</h2>
        {LANG_IDS.flatMap((courseId) => COURSES[courseId].levels.flatMap((lv) => {
          const ids = COURSES[courseId].idsForLevel(lv.level).filter((id) => written.has(id));
          if (ids.length === 0) return [];
          const lp = levelProgress(progress, lv.level, written, ids);
          return [(
            <div key={`${courseId}-${lv.level}`} className="lrow">
              <span>{LANG[courseId].name} · Level {lv.level}: {lv.title}</span>
              <b>{lp.done}/{lp.total}</b>
              <div className="bar" role="img" aria-label={`${lp.done} of ${lp.total} lessons completed`}><i style={{ width: `${lp.total ? (100 * lp.done) / lp.total : 0}%` }} /></div>
            </div>
          )];
        }))}
      </section>

      <section className="card" aria-labelledby="sc-h">
        <h2 id="sc-h">Quiz scores by lesson</h2>
        <div className="tablewrap" tabIndex={0} role="region" aria-label="Quiz scores">
          <table>
            <thead><tr><th>Course</th><th>Lesson</th><th>Completed</th><th>Attempts</th><th>Best score</th></tr></thead>
            <tbody>
              {ALL_TOPICS.map((t) => {
                const best = bestScore(progress, t.id);
                const n = progress.attempts.filter((a) => a.topicId === t.id).length;
                return (
                  <tr key={t.id}>
                    <td>{LANG[t.language ?? 'java'].name}</td>
                    <td><Link to={`/lesson/${t.id}`}>{t.title}</Link></td>
                    <td>{progress.completed[t.id] ? 'Yes' : 'No'}</td>
                    <td>{n}</td>
                    <td>{best ? `${best.score}/${best.total} (${percentOf(best)}%)` : <Link to={`/quiz/${t.id}`}>Take quiz</Link>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid two">
        <section className="card" aria-labelledby="kind-h">
          <h2 id="kind-h">Accuracy by question type</h2>
          {Object.keys(kinds).length === 0 ? <p className="empty">Take a quiz to see which kinds of question need work.</p> : (
            <ul className="plain">
              {(Object.entries(kinds) as [QuestionKind, [number, number]][]).map(([k, [r, a]]) => {
                const p = Math.round((100 * r) / a);
                return <li key={k}><span>{KIND_LABEL[k]}</span><span className={p < 70 ? 'bad-text' : 'muted'}>{r}/{a} ({p}%){p < 70 ? ' · needs work' : ''}</span></li>;
              })}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="days-h">
          <h2 id="days-h">Activity, last 14 days</h2>
          <ul className="days" aria-label="Days you learned">
            {days.map((d) => <li key={d.key} className={active.has(d.key) ? 'on' : ''} title={d.label}><span className="sr">{d.label}: {active.has(d.key) ? 'active' : 'no activity'}</span></li>)}
          </ul>
          <p className="muted small">{progress.activeDays.length} active {progress.activeDays.length === 1 ? 'day' : 'days'} in total.</p>
        </section>
      </div>

      <section className="card" aria-labelledby="hist-h">
        <h2 id="hist-h">Quiz history</h2>
        {progress.attempts.length === 0 ? <p className="empty">No quizzes taken yet.</p> : (
          <ul className="plain">
            {[...progress.attempts].reverse().slice(0, 15).map((a) => (
              <li key={a.id}><Link to={`/quiz/${a.topicId}`}>{outlineTitle(a.topicId) ?? a.topicId}</Link><span className="muted small">{a.score}/{a.total} ({percentOf(a)}%) · {new Date(a.at).toLocaleString()}</span></li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ach-h2">
        <h2 id="ach-h2">Achievements</h2>
        <div className="grid badges">
          {ACHIEVEMENTS.map((a) => {
            const at = progress.achievements[a.id];
            return (
              <div key={a.id} className={`badge${at ? ' on' : ''}`}>
                <strong>{a.title}</strong>
                <span>{a.description}</span>
                <em>{at ? `Earned ${new Date(at).toLocaleDateString()}` : 'Locked'}</em>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
