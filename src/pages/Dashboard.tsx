import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { ACHIEVEMENTS, titleOf } from '../lib/achievements';
import { LEVELS, OUTLINE, topicIdsForLevel } from '../content/curriculum';
import { getTopic, TOPICS } from '../content';
import { averagePercent, bestScore, currentStreak, levelProgress, overallProgress, percentOf } from '../lib/progress';
import { computeAnalytics } from '../lib/analytics';
import { challengeRecord, loadChallenges } from '../lib/challenge';
import { KIND_LABEL } from '../lib/quiz';
import { BarRow, Heatmap, Radar, Ring, TrendChart } from '../components/charts';
import '../dash.css';

function hello(): string {
  const h = new Date().getHours();
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function Kpi({ icon, value, label, hint }: { icon: string; value: string; label: string; hint?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg></span>
      <b>{value}</b>
      <span className="kpi-l">{label}</span>
      {hint && <span className="kpi-h">{hint}</span>}
    </div>
  );
}

export function Dashboard() {
  const { user, progress } = useApp();
  const written = new Set(TOPICS.map((t) => t.id));
  const overall = overallProgress(progress);
  const avg = averagePercent(progress);
  const streak = currentStreak(progress.activeDays);
  const a = useMemo(() => computeAnalytics(progress), [progress]);
  const started = Object.keys(progress.completed).length > 0 || progress.attempts.length > 0 || !!progress.lastTopicId;
  const [record, setRecord] = useState(() => challengeRecord(loadChallenges()));
  useEffect(() => setRecord(challengeRecord(loadChallenges())), []);

  const last = getTopic(progress.lastTopicId);
  const next = last && !progress.completed[last.id] ? last : TOPICS.find((t) => !progress.completed[t.id]) ?? last;
  const lastAttempt = next ? bestScore(progress, next.id) : undefined;
  const overallPct = overall.total ? Math.round((100 * overall.done) / overall.total) : 0;

  const recent = [
    ...Object.entries(progress.completed).map(([id, at]) => ({ at, text: `Completed lesson: ${OUTLINE[id] ?? id}`, to: `/lesson/${id}` })),
    ...progress.attempts.map((x) => ({ at: x.at, text: `Quiz: ${OUTLINE[x.topicId] ?? x.topicId}, ${x.score}/${x.total}`, to: `/quiz/${x.topicId}` })),
    ...Object.entries(progress.achievements).map(([id, at]) => ({ at, text: `Achievement: ${titleOf(id)}`, to: '/progress' })),
  ].sort((x, y) => y.at - x.at).slice(0, 5);
  const earned = ACHIEVEMENTS.filter((x) => progress.achievements[x.id]);
  const hours = a.studyMinutes >= 60 ? `${(a.studyMinutes / 60).toFixed(1)} h` : `${a.studyMinutes} min`;

  return (
    <div className="dash">
      <section className="dash-hero" aria-labelledby="dash-h">
        <div className="dash-hero-bg" aria-hidden="true"><i /><i /><i /></div>
        <div className="dash-hero-copy">
          <p className="eyebrow light">{hello()}</p>
          <h1 id="dash-h">Hi, {user ? user.name : 'there'}</h1>
          <p className="hero-sub">{started ? 'Here is how you are doing. Pick up where you stopped, or challenge a friend.' : 'Start with your first lesson. Each one has runnable code and a quiz.'}</p>
          <div className="btns">
            {next && <Link className="btn yellow" to={`/lesson/${next.id}`}>{progress.completed[next.id] ? 'Review lesson' : started ? 'Continue learning' : 'Start lesson 1'}</Link>}
            <Link className="btn ghost" to="/challenge">Challenge a friend</Link>
          </div>
        </div>
        <div className="dash-hero-ring">
          <Ring value={overallPct} size={150} stroke={13} label="Course completed" sub="of the course" />
          <p>{overall.done} of {overall.total} lessons</p>
        </div>
      </section>

      <div className="kpis" aria-label="Your numbers">
        <Kpi icon="M5 20V10M12 20V4M19 20v-7" value={a.accuracy === null ? '–' : `${a.accuracy}%`} label="Quiz accuracy" hint={a.questionsAnswered ? `${a.questionsAnswered} questions answered` : 'Take a quiz to start'} />
        <Kpi icon="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z" value={`${streak}`} label="Day streak" hint={`${a.activeDays} active ${a.activeDays === 1 ? 'day' : 'days'} in total`} />
        <Kpi icon="M12 8v5l3 2M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z" value={hours} label="Estimated study time" hint="from finished lessons" />
        <Kpi icon="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" value={`${a.perfectQuizzes}`} label="Perfect quizzes" hint={a.bestPercent === null ? undefined : `best score ${a.bestPercent}%`} />
      </div>

      <div className="dash-row">
        <section className="card continue" aria-labelledby="cont-h">
          <p className="eyebrow">{started ? 'Continue learning' : 'Start here'}</p>
          {next ? (
            <>
              <h2 id="cont-h">{next.title}</h2>
              <p>{next.summary}</p>
              <p className="muted small">Level {next.level} · {next.minutes} min{lastAttempt ? ` · best quiz score ${percentOf(lastAttempt)}%` : ''}</p>
              <div className="btns">
                <Link className="btn" to={`/lesson/${next.id}`}>{progress.completed[next.id] ? 'Review lesson' : started ? 'Continue lesson' : 'Start lesson'}</Link>
                <Link className="btn alt" to={`/quiz/${next.id}`}>Take the quiz</Link>
              </div>
            </>
          ) : (
            <p id="cont-h">No lessons are available yet.</p>
          )}
        </section>

        <section className="card duel" aria-labelledby="duel-h">
          <p className="eyebrow">Coding competition</p>
          <h2 id="duel-h">Challenge a friend</h2>
          <p>Send a quiz race or a coding challenge. You both get the same questions, and the faster, more accurate player wins.</p>
          <div className="duel-stats">
            <span><b>{record.played}</b>played</span>
            <span><b>{record.won}</b>won</span>
            <span><b>{record.lost}</b>lost</span>
            <span><b>{record.tied}</b>tied</span>
          </div>
          <div className="btns">
            <Link className="btn yellow" to="/challenge">Start a match</Link>
          </div>
        </section>
      </div>

      <h2 className="section-h">Your performance</h2>
      <div className="an-grid">
        <section className="card an-wide" aria-labelledby="trend-h">
          <div className="an-head">
            <div><h3 id="trend-h">Quiz scores over time</h3><p className="muted small">Your last {a.trend.length || 12} quizzes</p></div>
            {a.trendDelta !== null && <span className={`delta ${a.trendDelta >= 0 ? 'up' : 'down'}`}>{a.trendDelta >= 0 ? '▲' : '▼'} {Math.abs(a.trendDelta)} points vs. before</span>}
          </div>
          {a.trend.length === 0 ? <p className="empty chart-empty">Take your first quiz and your scores will be drawn here.</p> : <TrendChart points={a.trend} />}
        </section>

        <section className="card" aria-labelledby="skills-h">
          <h3 id="skills-h">Skills by question type</h3>
          {a.byKind.length < 3 ? (
            <p className="empty chart-empty">After a few quizzes you will see how you do on concepts, tracing code, predicting output, finding bugs and practical choices.</p>
          ) : (
            <>
              <Radar axes={a.byKind.map((k) => ({ label: KIND_LABEL[k.kind], value: k.percent }))} />
              <p className="muted small">The bigger the shape, the stronger you are. Each corner is one question type.</p>
            </>
          )}
        </section>

        <section className="card an-wide" aria-labelledby="heat-h">
          <div className="an-head"><div><h3 id="heat-h">Activity, last 16 weeks</h3><p className="muted small">Each square is a day. Lessons, quizzes and achievements count.</p></div></div>
          <Heatmap heat={a.heat} />
          <div className="heat-legend" aria-hidden="true">Less <i className="heat-cell l0" /><i className="heat-cell l1" /><i className="heat-cell l2" /><i className="heat-cell l3" /><i className="heat-cell l4" /> More</div>
        </section>

        <section className="card" aria-labelledby="lvl-h">
          <h3 id="lvl-h">Progress by level</h3>
          <div className="lvl-bars">
            {a.levels.map((l) => (
              <BarRow key={l.level} label={`Level ${l.level}: ${l.title}`} value={l.lessonPercent} note={`${l.done}/${l.total}${l.quizPercent !== null ? ` · quiz ${l.quizPercent}%` : ''}`} tone={l.lessonPercent === 100 ? 'good' : 'teal'} />
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="weak-h">
          <h3 id="weak-h">Needs more practice</h3>
          {a.weakTopics.length === 0 ? (
            <p className="empty">{a.attempts ? 'Nothing under 70%. Great work!' : 'Quiz scores under 70% will be listed here, so you know what to review.'}</p>
          ) : (
            <ul className="plain weak">
              {a.weakTopics.map((w) => (
                <li key={w.topicId}><span>{w.title}</span><span className="weak-act"><b>{w.percent}%</b><Link className="mini dark" to={`/lesson/${w.topicId}`}>Review</Link></span></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <h2 className="section-h">Learning paths</h2>
      <div className="grid paths">
        {LEVELS.map((lv) => {
          const lp = levelProgress(progress, lv.level, written);
          const first = topicIdsForLevel(lv.level).find((id) => written.has(id));
          const pct = lp.total ? Math.round((100 * lp.done) / lp.total) : 0;
          return (
            <article key={lv.level} className="card path lift">
              <p className="eyebrow">Level {lv.level}</p>
              <h3>{lv.title}</h3>
              <p className="muted small">{lv.blurb}</p>
              <div className="bar" role="img" aria-label={`${lp.done} of ${lp.total} lessons completed`}><i style={{ width: `${pct}%` }} /></div>
              <p className="small">{lp.done} of {lp.total} completed</p>
              <Link className="btn alt small" to={first ? `/learn#level-${lv.level}` : '/learn'}>View lessons</Link>
            </article>
          );
        })}
      </div>

      <div className="grid two">
        <section className="card" aria-labelledby="act-h">
          <h2 id="act-h">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="empty">Nothing yet. Finish a lesson or a quiz and it will show up here.</p>
          ) : (
            <ul className="plain">
              {recent.map((r, i) => <li key={i}><Link to={r.to}>{r.text}</Link><span className="muted small">{new Date(r.at).toLocaleDateString()}</span></li>)}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="ach-h">
          <h2 id="ach-h">Achievements</h2>
          {earned.length === 0 ? (
            <p className="empty">No achievements yet. Complete your first lesson to earn “First lesson”.</p>
          ) : (
            <ul className="plain">
              {earned.map((x) => <li key={x.id}><strong>{x.title}</strong><span className="muted small">{x.description}</span></li>)}
            </ul>
          )}
          <Link className="linkish" to="/progress">All achievements →</Link>
        </section>
      </div>

      <h2 className="section-h">Quick links</h2>
      <div className="grid quick">
        <Link className="card quicklink lift" to="/editor"><strong>Java editor</strong><span className="muted small">Write and run any program.</span></Link>
        <Link className="card quicklink lift" to="/glossary"><strong>Glossary</strong><span className="muted small">Search Java terms with examples.</span></Link>
        <Link className="card quicklink lift" to="/projects"><strong>Projects</strong><span className="muted small">Practise with small builds.</span></Link>
        <Link className="card quicklink lift" to="/challenge"><strong>Challenges</strong><span className="muted small">Race a friend.</span></Link>
        <Link className="card quicklink lift" to="/courses"><strong>More languages</strong><span className="muted small">Python, JavaScript and others are coming soon.</span></Link>
      </div>
      <p className="muted small avg-note">{avg === null ? '' : `Average best quiz score: ${avg}%.`}</p>
    </div>
  );
}
