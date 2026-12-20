import { useEffect, useMemo, useState } from 'react';
import heroGif from '../assets/dash-hero.gif';
import heroPoster from '../assets/dash-hero-poster.jpg';
import { SkDashboard, SkeletonRegion } from '../components/Skeleton';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Heatmap, Radar, Ring, TrendChart } from '../components/charts';
import { LANG } from '../lib/langs';
import { LOGOS } from '../lib/langLogos';
import { useApp } from '../lib/auth';
import { achievementStatus, courseSummaries, lessonsCompleted, pickContinue, recentActivity, weeklyActivity, type WeekDay } from '../lib/dashboardData';
import { loadMyCertificates, type Certificate } from '../lib/certificates';
import { KIND_LABEL } from '../lib/quiz';
import { computeAnalytics } from '../lib/analytics';
import { challengeRecord, loadChallenges } from '../lib/challenge';
import { getXpTotal, streakForProgress } from '../lib/gamification';
import { averagePercent, percentOf } from '../lib/progress';
import '../dash.css';

function hello(): string {
  const hour = new Date().getHours();
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function Metric({ icon, value, label, detail }: { icon: string; value: string; label: string; detail: string }) {
  return (
    <article className="sd-metric">
      <span className="sd-metric-icon"><Icon path={icon} /></span>
      <strong className="sd-metric-value">{value}</strong>
      <span className="sd-metric-label">{label}</span>
      <span className="sd-metric-detail">{detail}</span>
    </article>
  );
}

function WeeklyActivity({ days }: { days: WeekDay[] }) {
  const maximum = Math.max(1, ...days.map((d) => d.total));
  const total = days.reduce((sum, d) => sum + d.total, 0);
  return (
    <div className="sd-weekly-chart" role="img" aria-label={`Learning activity this week: ${total} lessons, quizzes and projects. ${days.map((d) => `${d.label} ${d.total}`).join(', ')}`}>
      {days.map((d) => (
        <div className={`sd-weekly-day${d.today ? ' is-today' : ''}`} key={d.key} title={`${d.label}: ${d.lessons} lessons, ${d.quizzes} quizzes, ${d.projects} projects`}>
          <strong>{d.total || ''}</strong>
          <span className="sd-weekly-track"><i style={{ height: `${d.total ? Math.max(7, (d.total / maximum) * 100) : 0}%` }} /></span>
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { user, progress, mode, status, saveError } = useApp();
  const [xp, setXp] = useState<number | null>(null);
  const [xpLoading, setXpLoading] = useState(false);
  const [xpUnavailable, setXpUnavailable] = useState(false);
  const [certs, setCerts] = useState<{ state: 'loading' | 'na' | 'error' | 'ok'; list: Certificate[] }>({ state: 'na', list: [] });
  const [matches, setMatches] = useState(() => challengeRecord(loadChallenges()));

  useEffect(() => {
    let active = true;
    if (!user || mode.mode !== 'firebase' || user.restricted) {
      setXp(null);
      setXpLoading(false);
      setXpUnavailable(false);
      return () => { active = false; };
    }
    setXpLoading(true);
    setXpUnavailable(false);
    void getXpTotal(user.uid)
      .then((total) => { if (active) setXp(total); })
      .catch(() => { if (active) { setXp(null); setXpUnavailable(true); } })
      .finally(() => { if (active) setXpLoading(false); });
    return () => { active = false; };
  }, [user?.uid, user?.restricted, mode.mode]);

  useEffect(() => {
    let active = true;
    if (!user || mode.mode !== 'firebase' || user.restricted) { setCerts({ state: 'na', list: [] }); return () => { active = false; }; }
    setCerts({ state: 'loading', list: [] });
    loadMyCertificates(user.uid)
      .then((list) => { if (active) setCerts({ state: 'ok', list }); })
      .catch(() => { if (active) setCerts({ state: 'error', list: [] }); });
    return () => { active = false; };
  }, [user?.uid, user?.restricted, mode.mode]);

  useEffect(() => {
    setMatches(challengeRecord(loadChallenges()));
  }, []);

  const analytics = useMemo(() => computeAnalytics(progress), [progress]);
  const summaries = useMemo(() => courseSummaries(progress), [progress]);
  const week = useMemo(() => weeklyActivity(progress), [progress]);
  const weekTotal = week.reduce((sum, d) => sum + d.total, 0);
  const recent = useMemo(() => recentActivity(progress, 6), [progress]);
  const badges = useMemo(() => achievementStatus(progress), [progress]);
  const cont = pickContinue(summaries, progress);
  const nextLesson = cont?.next;
  const completedCount = lessonsCompleted(summaries);
  const totalLessons = summaries.reduce((n, c) => n + c.total, 0);
  const overallPercent = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;
  const quizAverage = averagePercent(progress);
  const currentStreak = streakForProgress(progress);
  const coursesInProgress = summaries.filter((c) => c.started && !c.complete).length;
  const startedLearning = summaries.some((c) => c.started);
  const hasData = completedCount > 0 || progress.attempts.length > 0 || Object.keys(progress.projects).length > 0 || Object.keys(progress.achievements).length > 0 || Boolean(progress.lastTopicId);
  const loadFailed = Boolean(saveError) && !hasData;
  const lastAttempt = nextLesson
    ? [...progress.attempts].filter((attempt) => attempt.topicId === nextLesson.id).sort((x, y) => y.at - x.at)[0]
    : undefined;
  const issued = certs.list.filter((c) => !c.revoked);
  const earnedCount = badges.filter((x) => x.earnedAt).length;

  const averageLabel = quizAverage === null ? '—' : `${quizAverage}%`;
  const xpLabel = xpLoading ? '…' : xp === null ? '—' : xp.toLocaleString();

  if (status === 'loading') {
    return (
      <SkeletonRegion label="Loading your dashboard"><SkDashboard /></SkeletonRegion>
    );
  }

  if (loadFailed) {
    return (
      <div className="dash sd-dash">
        <section className="card sd-error" role="alert">
          <h1>Your progress could not be loaded</h1>
          <p>{saveError}</p>
          <p className="muted small">Nothing was changed or reset. The numbers are hidden instead of showing zeros that might be wrong.</p>
          <div className="btns"><button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button></div>
        </section>
      </div>
    );
  }

  return (
    <div className="dash sd-dash">
      {saveError && <p className="card error" role="alert">{saveError}</p>}
      <section className="sd-hero" aria-labelledby="sd-title">
        <div className="sd-hero-bg" aria-hidden="true"><img className="anim" src={heroGif} alt="" decoding="async" /><img className="still" src={heroPoster} alt="" decoding="async" /></div>
        <div className="sd-hero-main">
          <div className="sd-identity">
            <Avatar name={user?.name ?? 'Learner'} picture={user?.profilePictureDataUrl} large />
            <div className="sd-identity-copy">
              <p className="eyebrow">{hello()}</p>
              <h1 id="sd-title">Welcome back, {user?.name ?? 'Learner'}</h1>
              <p className="sd-hero-sub">
                {startedLearning
                  ? 'Your learning is moving forward. Here is your progress and what to focus on next.'
                  : 'Your coding journey starts here. Choose a course and complete your first lesson.'}
              </p>
              <div className="sd-hero-facts">
                <span>Streak: {currentStreak} {currentStreak === 1 ? 'day' : 'days'}</span>
                {cont && nextLesson && <span>{cont.name} · Level {nextLesson.level}</span>}
              </div>
            </div>
          </div>
          <div className="btns">
            {nextLesson
              ? <><Link className="btn yellow" to={`/lesson/${nextLesson.id}`}>Continue learning</Link><Link className="btn sd-hero-secondary" to="/courses">Explore courses</Link></>
              : <Link className="btn yellow" to="/courses">Explore courses</Link>}
          </div>
        </div>
        <div className="sd-overall">
          <Ring value={overallPercent} size={126} stroke={11} label="Overall lesson progress" sub="completed" />
          <p><strong>{completedCount}</strong> of {totalLessons} lessons completed</p>
        </div>
      </section>

      <section className="sd-metrics" aria-label="Your learning statistics">
        <Metric icon="M4 19V5m0 14h16M8 15l3-4 3 2 5-7" value={`${completedCount}`} label="Lessons completed" detail={`Out of ${totalLessons} available lessons`} />
        <Metric icon="M12 3v18m9-9H3" value={averageLabel} label="Average quiz score" detail={quizAverage === null ? 'Complete a quiz to see your score' : `Best result per topic · ${analytics.attempts} attempts`} />
        <Metric icon="M12 2l2.8 6.2 6.7.8-5 4.7 1.3 6.6L12 17l-5.8 3.3 1.3-6.6-5-4.7 6.7-.8z" value={xpLabel} label="Total XP" detail={xpUnavailable ? 'XP total could not be loaded' : mode.mode !== 'firebase' ? 'Available with your cloud account' : 'Earn XP as you learn'} />
        <Metric icon="M12 2c1.2 3.4 5.2 5.2 5.2 10a5.2 5.2 0 1 1-10.4 0c0-2.1.9-3.7 2.4-5.2.1 2.4 1.2 3.6 2.8 4.2C12 8 10.9 5.1 12 2z" value={`${currentStreak}`} label="Current streak" detail="Consecutive learning days" />
        <Metric icon="M3 7h18M5 7V4h14v3M5 7v13h14V7m-10 4h6m-6 4h6" value={`${coursesInProgress}`} label="Courses in progress" detail={`${summaries.filter((c) => c.started).length} of ${summaries.length} courses started`} />
      </section>

      <div className="sd-main-grid">
        <section className="card sd-continue" aria-labelledby="sd-continue-title">
          <div className="sd-section-top">
            <div>
              <p className="eyebrow">{startedLearning ? 'Pick up where you left off' : 'Your first step'}</p>
              <h2 id="sd-continue-title">Continue learning</h2>
            </div>
            <span className="sd-section-icon"><Icon path="M5 12h14m-6-6 6 6-6 6" /></span>
          </div>
          {cont && nextLesson ? (
            <>
              <div className="sd-next-course">{cont.name} <span>·</span> Level {nextLesson.level}{cont.nextLevelTitle ? `: ${cont.nextLevelTitle}` : ''}</div>
              <h3 className="sd-next-title">{nextLesson.title}</h3>
              <p className="muted">{nextLesson.summary}</p>
              <div className="sd-course-progress" role="img" aria-label={`${cont.name}: ${cont.done} of ${cont.total} lessons completed`}><i style={{ width: `${cont.percent}%` }} /></div>
              <div className="sd-next-meta">
                <span>{cont.done} of {cont.total} {cont.name} lessons · {cont.percent}%</span>
                <span>{nextLesson.minutes} min lesson</span>
                {lastAttempt && <span>Latest quiz: {percentOf(lastAttempt)}%</span>}
              </div>
              <div className="btns">
                <Link className="btn" to={`/lesson/${nextLesson.id}`}>Continue lesson</Link>
                <Link className="btn alt" to={cont.path}>Open course</Link>
              </div>
            </>
          ) : startedLearning ? (
            <>
              <h3 className="sd-next-title">Every course you started is complete</h3>
              <p className="muted">Pick another language to keep learning.</p>
              <div className="btns"><Link className="btn yellow" to="/courses">Explore courses</Link></div>
            </>
          ) : (
            <>
              <h3 className="sd-next-title">Choose your first course</h3>
              <ol className="sd-steps">
                <li>Pick one of the 8 courses.</li>
                <li>Read a lesson and try the practice task.</li>
                <li>Take the quiz. Your charts fill in as you learn.</li>
              </ol>
              <div className="btns"><Link className="btn yellow" to="/courses">Explore courses</Link></div>
            </>
          )}
        </section>

        <section className="card sd-challenge" aria-labelledby="sd-challenge-title">
          <div className="sd-section-top">
            <div>
              <p className="eyebrow">Learn together</p>
              <h2 id="sd-challenge-title">Challenge a friend</h2>
            </div>
            <span className="sd-section-icon"><Icon path="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm12 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></span>
          </div>
          <p className="muted">Invite a friend to a quiz race or coding challenge. You both get the same questions.</p>
          <div className="sd-match-stats">
            <span><strong>{matches.played}</strong><small>Played</small></span>
            <span><strong>{matches.won}</strong><small>Won</small></span>
            <span><strong>{matches.lost}</strong><small>Lost</small></span>
            <span><strong>{matches.tied}</strong><small>Tied</small></span>
          </div>
          <Link className="btn yellow" to="/challenge">Start a match</Link>
        </section>
      </div>

      <section className="sd-section" aria-labelledby="sd-courses-title">
        <div className="sd-heading-row">
          <div><p className="eyebrow">Your learning paths</p><h2 id="sd-courses-title">My courses</h2></div>
          <Link className="linkish" to="/courses">Browse all courses</Link>
        </div>
        <div className="sd-course-grid">
          {summaries.map((course) => {
            const language = LANG[course.id];
            const logo = LOGOS[course.id];
            const state = course.complete ? 'Completed' : course.started ? 'In progress' : 'Not started';
            return (
              <article className="sd-course-card" key={course.id}>
                <div className="sd-course-head">
                  <span className="sd-course-logo">
                    {logo ? <img src={logo} alt="" width="42" height="42" loading="lazy" /> : language.name.slice(0, 2)}
                  </span>
                  <span className={`sd-course-state${course.complete ? ' is-complete' : ''}`}>{state}</span>
                </div>
                <h3><Link to={language.path} aria-label={`Open the ${language.name} course`}>{language.name}</Link></h3>
                <p className="muted small">{course.started && course.next ? `Level ${course.next.level}${course.nextLevelTitle ? `: ${course.nextLevelTitle}` : ''}` : course.complete ? 'All levels complete' : 'Starts at Level 1'}</p>
                {course.next && <p className="sd-course-next">{course.started ? 'Next' : 'First lesson'}: {course.next.title}</p>}
                <div className="sd-course-progress" role="img" aria-label={`${language.name}: ${course.percent}% complete`}>
                  <i style={{ width: `${course.percent}%` }} />
                </div>
                <div className="sd-course-foot">
                  <span>{course.done}/{course.total} lessons</span>
                  <strong>{course.percent}%</strong>
                </div>
                <Link className="sd-course-link" to={course.started && course.next ? `/lesson/${course.next.id}` : language.path}>{course.complete ? 'Review course' : course.started ? 'Continue' : 'Start course'} <span aria-hidden="true">→</span></Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="sd-section" aria-labelledby="sd-performance-title">
        <div className="sd-heading-row">
          <div><p className="eyebrow">Understand your progress</p><h2 id="sd-performance-title">Learning analytics</h2></div>
          <Link className="linkish" to="/progress">Detailed progress</Link>
        </div>
        <div className="sd-analytics-grid">
          <section className="card" aria-labelledby="sd-week-title">
            <div className="sd-card-heading"><div><h3 id="sd-week-title">Weekly learning activity</h3><p className="muted small">Lessons, quizzes and projects this week (Monday to Sunday, UTC)</p></div></div>
            {weekTotal === 0
              ? <p className="empty chart-empty">No lessons, quizzes or projects yet this week. Finish one and it will appear here.</p>
              : <WeeklyActivity days={week} />}
          </section>
          <section className="card sd-analytics-wide" aria-labelledby="sd-trend-title">
            <div className="sd-card-heading">
              <div><h3 id="sd-trend-title">Quiz performance</h3><p className="muted small">Your most recent quiz attempts</p></div>
              {analytics.bestPercent !== null && <span className="sd-best-score">Best: {analytics.bestPercent}%</span>}
            </div>
            {analytics.trend.length === 0
              ? <p className="empty chart-empty">Your quiz performance chart will appear after your first quiz.</p>
              : <TrendChart points={analytics.trend} />}
          </section>
          <section className="card" aria-labelledby="sd-activity-title">
            <div className="sd-card-heading"><div><h3 id="sd-activity-title">Learning activity</h3><p className="muted small">Your last 16 weeks</p></div></div>
            {analytics.activeDays === 0
              ? <p className="empty chart-empty">Your activity calendar will fill in as you complete lessons and quizzes.</p>
              : <Heatmap heat={analytics.heat} />}
            {analytics.activeDays > 0 && <p className="muted small sd-chart-caption">Each square is one day. Lessons, quizzes, projects and achievements count.</p>}
          </section>
          <section className="card" aria-labelledby="sd-skills-title">
            <div className="sd-card-heading"><div><h3 id="sd-skills-title">Skills by question type</h3><p className="muted small">Based on your quiz answers</p></div></div>
            {analytics.byKind.length < 3
              ? <p className="empty chart-empty">Complete more quizzes to see your strengths across different question types.</p>
              : <><Radar axes={analytics.byKind.map((item) => ({ label: KIND_LABEL[item.kind], value: item.percent }))} /><p className="muted small sd-chart-caption">A larger shape indicates stronger performance in that question type.</p></>}
          </section>

        </div>
      </section>

      <div className="sd-bottom-grid">
        <section className="card" aria-labelledby="sd-recent-title">
          <div className="sd-heading-row">
            <div><p className="eyebrow">Your latest activity</p><h2 id="sd-recent-title">Recent activity</h2></div>
            <Link className="linkish" to="/progress">View progress</Link>
          </div>
          {recent.length === 0 ? (
            <p className="empty">No activity yet. Complete a lesson or quiz and it will appear here.</p>
          ) : (
            <ul className="sd-activity-list">
              {recent.map((item) => (
                <li key={item.id}>
                  <span className={`sd-activity-dot ${item.kind}`} />
                  <div><Link to={item.to}>{item.text}</Link><small>{item.detail} · {new Date(item.at).toLocaleDateString()}</small></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="sd-achievements-title">
          <div className="sd-heading-row">
            <div><p className="eyebrow">Milestones</p><h2 id="sd-achievements-title">Achievements</h2></div>
            <Link className="linkish" to="/progress">All achievements</Link>
          </div>
          <p className="muted small">{earnedCount} of {badges.length} earned</p>
          <ul className="sd-achievement-list">
            {badges.map((achievement) => {
              const isEarned = Boolean(achievement.earnedAt);
              return (
                <li key={achievement.id} className={isEarned ? 'is-earned' : 'is-locked'}>
                  <span className="sd-achievement-mark"><Icon path={isEarned ? 'M12 2l2.8 6.2 6.7.8-5 4.7 1.3 6.6L12 17l-5.8 3.3 1.3-6.6-5-4.7 6.7-.8z' : 'M7 10V7a5 5 0 0 1 10 0v3m-11 0h12v11H6z'} /></span>
                  <span><strong>{achievement.title}</strong><small>{achievement.description}</small></span>
                  <em>{isEarned ? 'Earned' : 'Locked'}</em>
                </li>
              );
            })}
          </ul>
          <p className="sd-certificate-note">
            <strong>Certificates: </strong>
            {certs.state === 'loading' ? 'checking…' : certs.state === 'error' ? 'could not be checked right now.' : certs.state === 'na' ? 'issued in the online version.' : issued.length === 0 ? 'none issued yet (the platform owner issues them).' : `${issued.map((c) => c.courseName).join(', ')} issued.`}{' '}
            <Link to="/certificates">View certificates</Link>
          </p>
        </section>
      </div>

      <section className="sd-quick-links" aria-label="Quick links">
        <Link to="/editor"><Icon path="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3M16 3h5v5M10 14 21 3m-7 0h7v7" /><span>Code Editor</span></Link>
        <Link to="/glossary"><Icon path="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5zM4 5.5v12M8 7h8m-8 4h8" /><span>Glossary</span></Link>
        <Link to="/projects"><Icon path="M3 7h18M5 7V4h14v3m-14 0v13h14V7m-10 4h6m-6 4h6" /><span>Projects</span></Link>
        <Link to="/challenge"><Icon path="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zM7 7H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" /><span>Challenges</span></Link>
        <Link to="/community"><Icon path="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /><span>Community</span></Link>
      </section>

      {quizAverage !== null && <p className="sd-footnote">Quiz average uses each topic's best recorded attempt. The weekly chart counts lessons, quizzes and projects. The activity calendar also counts achievements. Practice exercises are not stored with a date, so they are not listed.</p>}
    </div>
  );
}
