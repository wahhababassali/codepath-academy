import { Link } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { GLOSSARY, PROJECTS, TOPICS, TOTAL_QUESTIONS } from '../content';
import { LEVELS } from '../content/curriculum';
import { CHAPTERS } from '../content/classwork';
import { levelTheme, themeVars } from '../lib/theme';
import { SOCIAL } from '../content/social';

const PILLARS = [
  { t: 'Learn', d: 'Plain-language lessons with complete, runnable code and line-by-line explanations.', i: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z' },
  { t: 'Practise', d: 'Write and run your own Java in the built-in editor and check your output against the expected result.', i: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  { t: 'Test', d: 'Quizzes that explain every answer, show what you missed and track your scores over time.', i: 'M5 12l4 4 10-10' },
  { t: 'Build', d: 'Small projects with a goal, steps, hints and an expected output, so you finish real programs.', i: 'M4 7h16v12H4zM9 7V4h6v3' },
];

const ICONS: { key: keyof typeof SOCIAL; label: string; path: string }[] = [
  { key: 'instagram', label: 'Instagram', path: 'M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z' },
  { key: 'linkedin', label: 'LinkedIn', path: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11.5H3zM9.75 9.75h3.83v1.57h.05c.53-1 1.84-2.07 3.78-2.07 4.04 0 4.79 2.66 4.79 6.12v5.88h-4v-5.2c0-1.24-.02-2.83-1.73-2.83-1.73 0-2 1.35-2 2.74v5.29h-4z' },
  { key: 'github', label: 'GitHub', path: 'M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1-.07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z' },
];

export function About() {
  return (
    <div className="about">
      <PageHero art="info" eyebrow="About" title="About CodePath Academy" lede="CodePath Academy is a free Java learning platform designed to help students and beginners learn Java through structured lessons, practical coding, assessments, and projects.">
        <Link className="btn yellow small" to="/learn">Start learning</Link>
      </PageHero>

      <div className="ab-stats" role="list">
        {[[TOPICS.length, 'lessons'], [LEVELS.length, 'levels'], [TOTAL_QUESTIONS + CHAPTERS.reduce((n, c) => n + c.questions.length, 0), 'quiz questions'], [GLOSSARY.length, 'glossary terms'], [PROJECTS.length, 'projects']].map(([n, l]) => (
          <div key={l as string} role="listitem" className="ab-stat"><b>{n}</b><span>{l}</span></div>
        ))}
      </div>

      <section className="card ab-mission" aria-labelledby="mission-h">
        <p className="eyebrow">Our mission</p>
        <h2 id="mission-h">Make Java easier to understand</h2>
        <p>To make Java easier to understand through structured learning and practical application. Every lesson explains an idea in plain language, shows complete code you can run, and checks your understanding with a quiz that explains each answer.</p>
      </section>

      <h2 className="ab-h">How learning works here</h2>
      <div className="ab-pillars">
        {PILLARS.map((p) => (
          <article key={p.t} className="card ab-pillar">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={p.i} /></svg>
            <h3>{p.t}</h3>
            <p className="muted">{p.d}</p>
          </article>
        ))}
      </div>

      <h2 className="ab-h">Your path through Java</h2>
      <ol className="ab-path">
        {LEVELS.map((lv) => (
          <li key={lv.level} style={themeVars(lv.level)}>
            <span className="ab-dot" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={levelTheme(lv.level).icon} /></svg></span>
            <div><strong>Level {lv.level}: {lv.title}</strong><p className="muted">{lv.blurb}</p></div>
          </li>
        ))}
      </ol>

      <section className="ab-creator" aria-labelledby="creator-h">
        <span className="ab-avatar" aria-hidden="true">WA</span>
        <div className="ab-who">
          <p className="eyebrow">The person behind it</p>
          <h2 id="creator-h">Creator and developer</h2>
          <p className="ab-name">Wahhab Abdulai Ali</p>
          <dl className="facts">
            <div><dt>Name</dt><dd>Wahhab Abdulai Ali</dd></div>
            <div><dt>Role</dt><dd>Computer Science Student</dd></div>
            <div><dt>Institution</dt><dd>Nanjing University of Information Science and Technology (NUIST), China</dd></div>
          </dl>
          <div className="ab-social" aria-label="Social profiles">
            {ICONS.map((ic) => {
              const url = SOCIAL[ic.key];
              const svg = <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={ic.path} /></svg>;
              return url ? (
                <a key={ic.key} className="ab-soc" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${ic.label} (opens in a new tab)`}>{svg}<span>{ic.label}</span></a>
              ) : (
                <button key={ic.key} type="button" className="ab-soc off" disabled title={`${ic.label} link not added yet`} aria-label={`${ic.label}: link not added yet`}>{svg}<span>{ic.label}</span></button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card ab-next" aria-labelledby="next-h">
        <h2 id="next-h">What is next</h2>
        <p>Java is the first language on the Academy. The site is built to grow into a place where students can learn several programming languages. Those other languages are planned and are not available yet.</p>
        <div className="btns"><Link className="btn" to="/learn">Start learning</Link><Link className="btn alt" to="/courses">See the languages</Link><Link className="btn alt" to="/glossary">Open the glossary</Link><Link className="btn alt" to="/feedback">Rate the Academy</Link></div>
      </section>
    </div>
  );
}
