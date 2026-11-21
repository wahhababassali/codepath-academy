import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { LEVELS, OUTLINE, topicIdsForLevel } from '../content/curriculum';
import { getTopic, TOPICS } from '../content';
import { bestScore, percentOf } from '../lib/progress';
import { levelTheme, themeVars } from '../lib/theme';
import { PageHero } from '../components/PageHero';

export function Learn() {
  const { progress } = useApp();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const doneTotal = TOPICS.filter((t) => progress.completed[t.id]).length;

  return (
    <>
      <PageHero art="book" eyebrow="Java" title="Learning paths"
        lede={`Six levels, 35 topics, from your first program to real-world Java. All ${TOPICS.length} lessons are available, each with runnable code and a quiz.`}>
        <span className="phero-stat"><b>{doneTotal}</b> of {TOPICS.length} done</span>
        <span className="phero-stat"><b>6</b> levels</span>
        <span className="phero-stat"><b>{TOPICS.reduce((n, t) => n + t.quiz.length, 0)}</b> quiz questions</span>
      </PageHero>
      <nav className="lvjump" aria-label="Jump to a level">
        {LEVELS.map((lv) => (
          <a key={lv.level} href={`#/learn#level-${lv.level}`} onClick={(e) => { e.preventDefault(); document.getElementById(`level-${lv.level}`)?.scrollIntoView({ behavior: 'smooth' }); }} style={themeVars(lv.level)}>
            <i aria-hidden="true" /> Level {lv.level}
          </a>
        ))}
      </nav>
      {LEVELS.map((lv) => {
        const ids = topicIdsForLevel(lv.level);
        const done = ids.filter((id) => progress.completed[id]).length;
        const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
        const th = levelTheme(lv.level);
        return (
          <section key={lv.level} id={`level-${lv.level}`} className="lvl" style={themeVars(lv.level)} aria-labelledby={`lv-${lv.level}`}>
            <div className="lvl-head">
              <svg className="lvl-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={th.icon} /></svg>
              <div className="lvl-text">
                <p className="lvl-eyebrow">Level {lv.level}</p>
                <h2 id={`lv-${lv.level}`}>{lv.title}</h2>
                <p>{lv.blurb}</p>
              </div>
              <div className="lvl-prog" role="img" aria-label={`${done} of ${ids.length} lessons completed`}>
                <b>{done}/{ids.length}</b>
                <span className="bar"><span style={{ width: `${pct}%` }} /></span>
              </div>
            </div>
            <ol className="lcards">
              {ids.map((id, i) => {
                const t = getTopic(id);
                const best = bestScore(progress, id);
                if (!t) {
                  return (
                    <li key={id} className="lcard soon" aria-disabled="true">
                      <span className="lnum">{i + 1}</span>
                      <strong>{OUTLINE[id]}</strong>
                      <span className="sub">This lesson is being written.</span>
                      <span className="chip">Coming soon</span>
                    </li>
                  );
                }
                const finished = Boolean(progress.completed[id]);
                return (
                  <li key={id} className={`lcard${finished ? ' done' : ''}`}>
                    <Link to={`/lesson/${id}`} className="lcard-link">
                      <span className="lnum" aria-hidden="true">{finished ? '✓' : i + 1}</span>
                      <strong>{t.title}</strong>
                      <span className="sub">{t.summary}</span>
                    </Link>
                    <span className="lcard-meta">
                      {finished ? <span className="chip good">Completed</span> : <span className="chip">{t.minutes} min</span>}
                      {best && <span className={`chip ${percentOf(best) >= 70 ? 'good' : 'warn'}`}>Quiz {percentOf(best)}%</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </>
  );
}
