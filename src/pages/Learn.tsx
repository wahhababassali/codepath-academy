import { useEffect, type CSSProperties, type PointerEvent } from 'react';
import { PLAIN } from '../content/plain';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { getTopic } from '../content';
import { COURSES } from '../content/courses';
import { LANG, LANG_IDS } from '../lib/langs';
import type { Lang } from '../types';
import { bestScore, percentOf } from '../lib/progress';
import { levelTheme, themeVars } from '../lib/theme';
import { PageHero } from '../components/PageHero';

// Duolingo-style winding path: each lesson is a round node placed on a zig-zag curve.
const PW = 420;
const ROW = 150;
const OFFSETS = [0, 56, 84, 56, 0, -56, -84, -56];
const nodePos = (i: number) => ({ x: PW / 2 + OFFSETS[i % OFFSETS.length], y: 100 + i * ROW });
const pathHeight = (n: number) => 100 + Math.max(0, n - 1) * ROW + 90;
function pathD(n: number) {
  if (n < 1) return '';
  let d = `M ${nodePos(0).x} ${nodePos(0).y}`;
  for (let i = 1; i < n; i++) {
    const a = nodePos(i - 1), b = nodePos(i), my = (a.y + b.y) / 2;
    d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
  }
  return d;
}

export function Learn({ language = 'java' }: { language?: Lang }) {
  const { levels, outline, topics, idsForLevel: idsFor } = COURSES[language];
  const info = LANG[language];
  const total = levels.reduce((n, l) => n + l.topicCount, 0);
  const { progress } = useApp();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  // Reveal each lesson node in 3D as it scrolls into view.
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.dnode:not(.in)'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nodes.forEach((n) => n.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.15 });
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [language, progress]);

  // Tilt the path a little with the pointer (mouse and pen only).
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--tx', `${(x * 10).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ty', `${(-y * 3).toFixed(2)}deg`);
  };
  const untilt = (e: PointerEvent<HTMLDivElement>) => { e.currentTarget.style.removeProperty('--tx'); e.currentTarget.style.removeProperty('--ty'); };

  const doneTotal = topics.filter((t) => progress.completed[t.id]).length;
  const currentId = levels.flatMap((l) => idsFor(l.level)).find((id) => getTopic(id) && !progress.completed[id]);

  return (
    <>
      <PageHero gif art="book" eyebrow={info.name} title={language === 'java' ? 'Learning paths' : `${info.name} learning path`}
        lede={topics.length >= total
          ? `${levels.length} levels and ${total} topics, from the basics to real projects.`
          : `${levels.length} levels and ${total} topics. ${topics.length} lessons are ready, more are coming.`}>
        <span className="phero-stat"><b>{doneTotal}</b> of {topics.length} done</span>
        <span className="phero-stat"><b>{levels.length}</b> levels</span>
        <span className="phero-stat"><b>{topics.reduce((n, t) => n + t.quiz.length, 0)}</b> quiz questions</span>
      </PageHero>
      <div className="lang-switch" role="navigation" aria-label="Choose a language">
        {LANG_IDS.map((l) => (
          <Link key={l} to={LANG[l].path} aria-current={l === language ? 'page' : undefined} className={l === language ? 'on' : ''}>{LANG[l].name}</Link>
        ))}
      </div>
      <nav className="lvjump" aria-label="Jump to a level">
        {levels.map((lv) => (
          <a key={lv.level} href={`#${info.path}#level-${lv.level}`} onClick={(e) => { e.preventDefault(); document.getElementById(`level-${lv.level}`)?.scrollIntoView({ behavior: 'smooth' }); }} style={themeVars(lv.level)}>
            <i aria-hidden="true" /> Level {lv.level}
          </a>
        ))}
      </nav>
      {levels.map((lv) => {
        const ids = idsFor(lv.level);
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
            <div className="dscene" onPointerMove={tilt} onPointerLeave={untilt}>
            <ol className="dpath" style={{ aspectRatio: `${PW} / ${pathHeight(ids.length)}` }}>
              <svg className="dpath-line" viewBox={`0 0 ${PW} ${pathHeight(ids.length)}`} preserveAspectRatio="none" aria-hidden="true">
                <path d={pathD(ids.length)} />
              </svg>
              {ids.map((id, i) => {
                const t = getTopic(id);
                const best = bestScore(progress, id);
                const pos = nodePos(i);
                const style = { left: `${(pos.x / PW) * 100}%`, top: `${(pos.y / pathHeight(ids.length)) * 100}%`, '--i': i } as CSSProperties;
                const side = pos.x > PW / 2 + 10 ? 'left' : 'right';
                if (!t) {
                  return (
                    <li key={id} className={`dnode soon label-${side}`} style={style} aria-disabled="true">
                      <span className="dnode-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>
                      <span className="dnode-label"><strong>{outline[id]}</strong><span className="sub">This lesson is being written.</span><span className="chip">Coming soon</span></span>
                    </li>
                  );
                }
                const finished = Boolean(progress.completed[id]);
                const current = id === currentId;
                return (
                  <li key={id} className={`dnode label-${side}${finished ? ' done' : ''}${current ? ' current' : ''}`} style={style}>
                    <Link to={`/lesson/${id}`} className="dnode-link" aria-label={`${finished ? 'Completed. ' : current ? 'Next lesson. ' : ''}Lesson ${i + 1}: ${t.title}`}>
                      {current && <span className="dnode-start" aria-hidden="true">Start</span>}
                      <span className="dnode-btn" aria-hidden="true">
                        {finished
                          ? <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                          : current
                            ? <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
                            : <b>{i + 1}</b>}
                      </span>
                    </Link>
                    <span className="dnode-label">
                      <strong>{t.title}</strong>
                      <span className="sub">{PLAIN[t.id]?.idea ?? t.summary}</span>
                      <span className="lcard-meta">
                        {finished ? <span className="chip good">Completed</span> : <span className="chip">{t.minutes} min</span>}
                        {best && <span className={`chip ${percentOf(best) >= 70 ? 'good' : 'warn'}`}>Quiz {percentOf(best)}%</span>}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
            </div>
          </section>
        );
      })}
    </>
  );
}
