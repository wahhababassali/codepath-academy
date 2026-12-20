import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { getTopic } from '../content';
import type { Block, Lang } from '../types';
import { Inline } from '../lib/markup';
import { CodeBlock, CodeLang } from '../components/CodeBlock';
import { BlockView, ExampleView, ExerciseView } from '../components/LessonViews';
import { LessonPlayer } from '../components/LessonPlayer';
import { bestScore, percentOf } from '../lib/progress';
import { NotFound } from './NotFound';
import { PageHero } from '../components/PageHero';
import { levelTheme, themeVars } from '../lib/theme';
import { PLAIN } from '../content/plain';
import { LANG } from '../lib/langs';
import { COURSES, outlineTitle } from '../content/courses';
import { Scene } from '../components/Scene';

type LessonStyle = 'steps' | 'page';
const STYLE_KEY = 'codepath.lessonstyle';
function loadStyle(): LessonStyle {
  try { return localStorage.getItem(STYLE_KEY) === 'page' ? 'page' : 'steps'; } catch { return 'steps'; }
}

type ReadMode = 'short' | 'full';
const MODE_KEY = 'codepath.readmode';
function loadMode(): ReadMode {
  try { return localStorage.getItem(MODE_KEY) === 'full' ? 'full' : 'short'; } catch { return 'short'; }
}

/** Short mode keeps the first paragraph, every code sample and every tip, and tucks the rest behind one button. */
function SectionBody({ blocks, short }: { blocks: Block[]; short: boolean }) {
  if (!short) return <>{blocks.map((b, j) => <BlockView key={j} b={b} />)}</>;
  const firstP = blocks.findIndex((b) => b.type === 'p');
  const shown: { b: Block; i: number }[] = [];
  const hidden: { b: Block; i: number }[] = [];
  blocks.forEach((b, i) => ((b.type === 'code' || b.type === 'note' || i === firstP) ? shown : hidden).push({ b, i }));
  return (
    <>
      {shown.map(({ b, i }) => <BlockView key={i} b={b} />)}
      {hidden.length > 0 && (
        <details className="more-detail">
          <summary>Explain it more</summary>
          <div className="more-body">{hidden.map(({ b, i }) => <BlockView key={i} b={b} />)}</div>
        </details>
      )}
    </>
  );
}

/** A thin bar at the top of the window that fills as you scroll down the lesson. */
function ReadingBar() {
  const [w, setW] = useState(0);
  useEffect(() => {
    const on = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setW(h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  return <div className="readbar" aria-hidden="true"><span style={{ width: `${w}%` }} /></div>;
}

export function Lesson() {
  const { id } = useParams();
  const topic = getTopic(id);
  const { progress, completeTopic, visitTopic } = useApp();
  const [style, setStyle] = useState<LessonStyle>(loadStyle);
  const pickStyle = (m: LessonStyle) => { setStyle(m); try { localStorage.setItem(STYLE_KEY, m); } catch { /* not saved */ } };
  const [mode, setMode] = useState<ReadMode>(loadMode);
  const short = mode === 'short';
  const pickMode = (m: ReadMode) => { setMode(m); try { localStorage.setItem(MODE_KEY, m); } catch { /* not saved */ } };

  useEffect(() => {
    if (topic) visitTopic(topic.id);
  }, [topic, visitTopic]);

  if (!topic) {
    const title = id ? outlineTitle(id) : undefined;
    return title ? (
      <>
        <PageHero art="book" title={title} lede="This lesson is being written and is not available yet." />
        <Link className="btn" to="/learn">Back to learning paths</Link>
      </>
    ) : <NotFound />;
  }

  const lang: Lang = topic.language ?? 'java';
  const course = COURSES[lang];
  const list = course.topics;
  const idx = list.findIndex((t) => t.id === topic.id);
  const prev = list[idx - 1];
  const next = list[idx + 1];
  const home = LANG[lang].path;
  const best = bestScore(progress, topic.id);
  const done = Boolean(progress.completed[topic.id]);

  if (style === 'steps') {
    return <LessonPlayer key={topic.id} topic={topic} lang={lang} exitTo={home} onFullPage={() => pickStyle('page')} nextId={next?.id} nextTitle={next?.title} />;
  }

  const lv = course.levels.find((l) => l.level === topic.level);
  const th = levelTheme(topic.level);
  const outline: { id: string; label: string }[] = [
    { id: 'obj-h', label: 'What you will learn' },
    ...topic.sections.map((s, i) => ({ id: `sec-${i}`, label: s.heading })),
    { id: 'ex-h', label: 'Worked examples' },
    { id: 'mis-h', label: 'Common mistakes' },
    { id: 'exr-h', label: 'Practice exercises' },
    { id: 'sum-h', label: 'Summary' },
  ];

  return (
    <CodeLang.Provider value={lang}>
    <div className="lesson-wrap" style={themeVars(topic.level)}>
      <ReadingBar />
      <article className="lesson">
      <Link to={home} className="back">← {lang === 'java' ? 'Learning paths' : `${LANG[lang].name} learning path`}</Link>
      <PageHero art="code" from={th.from} to={th.to}
        eyebrow={`Level ${topic.level} · ${lv?.title ?? ''} · Lesson ${topic.order}`}
        title={topic.title} lede={topic.summary}>
        <span className="phero-stat"><b>{topic.minutes}</b> min</span>
        <span className="phero-stat"><b>{topic.examples.length}</b> examples</span>
        <span className="phero-stat"><b>{topic.exercises.length}</b> exercises</span>
        <span className="phero-stat"><b>{topic.quiz.length}</b> quiz questions</span>
        {topic.javaVersion && <span className="phero-stat">{topic.javaVersion}</span>}
        {done && <span className="phero-stat ok">✓ Completed</span>}
      </PageHero>

      {PLAIN[topic.id] && (
        <section className="nutshell" aria-labelledby="nut-h">
          <h2 id="nut-h">In a nutshell</h2>
          <Scene scene={PLAIN[topic.id].scene} layout={PLAIN[topic.id].layout} title={`Picture story: ${topic.title}`} />
          <p className="idea">{PLAIN[topic.id].idea}</p>
          <ul className="tags">{PLAIN[topic.id].tags.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      )}

      <div className="readmode" role="group" aria-label="Lesson style">
        <span>Lesson style:</span>
        <span className="seg">
          <button type="button" aria-pressed={false} onClick={() => pickStyle('steps')}>Step by step</button>
          <button type="button" aria-pressed={true}>Full page</button>
        </span>
      </div>
      <div className="readmode" role="group" aria-label="Reading mode">
        <span>Reading mode:</span>
        <span className="seg">
          <button type="button" aria-pressed={short} onClick={() => pickMode('short')}>Short</button>
          <button type="button" aria-pressed={!short} onClick={() => pickMode('full')}>Full lesson</button>
        </span>
        <span>{short ? 'Shows the main idea and the code. Tap "Explain it more" for detail.' : 'Shows everything.'}</span>
      </div>

      {short ? (
        <details className="card obj more-detail" aria-labelledby="obj-h">
          <summary id="obj-h">What you will learn ({topic.objectives.length})</summary>
          <ul className="checks more-body">{topic.objectives.map((o, i) => <li key={i}><Inline text={o} /></li>)}</ul>
        </details>
      ) : (
        <section className="card obj" aria-labelledby="obj-h">
          <h2 id="obj-h">What you will learn</h2>
          <ul className="checks">{topic.objectives.map((o, i) => <li key={i}><Inline text={o} /></li>)}</ul>
        </section>
      )}

      {short ? (
        <details className="more-detail">
          <summary>Read the introduction</summary>
          <div className="more-body intro">{topic.intro.map((p, i) => <p key={i}><Inline text={p} /></p>)}</div>
        </details>
      ) : (
        <div className="intro">{topic.intro.map((p, i) => <p key={i}><Inline text={p} /></p>)}</div>
      )}

      {topic.sections.map((s, i) => (
        <section key={i} className="lsec" aria-labelledby={`sec-${i}`}>
          <h2 id={`sec-${i}`}><span className="secno" aria-hidden="true">{i + 1}</span>{s.heading}</h2>
          <SectionBody blocks={s.body} short={short} />
        </section>
      ))}

      <section className="band ex-band" aria-labelledby="ex-h">
        <h2 id="ex-h"><span className="bandico" aria-hidden="true">{'</>'}</span>Worked examples</h2>
        {topic.examples.map((e) => <ExampleView key={e.id} ex={e} />)}
      </section>

      <section className="band mis-band" aria-labelledby="mis-h">
        <h2 id="mis-h"><span className="bandico" aria-hidden="true">!</span>Common mistakes</h2>
        {topic.mistakes.map((m, i) => (
          <article key={i} className="card mistake">
            <h3>{m.title}</h3>
            <div className="two-code">
              <div><span className="tag bad">Wrong</span><CodeBlock code={m.wrong} title="Problem" /></div>
              <div><span className="tag good">Fixed</span><CodeBlock code={m.fix} title="Fix" /></div>
            </div>
            <p><Inline text={m.explanation} /></p>
          </article>
        ))}
      </section>

      <section className="band exr-band" aria-labelledby="exr-h">
        <h2 id="exr-h"><span className="bandico" aria-hidden="true">✎</span>Practice exercises</h2>
        <p className="muted">{topic.exercises.every((exercise) => exercise.interactive === false)
          ? 'Complete each practical task in your local development environment; CodePath Academy does not run or verify these programs.'
          : topic.exercises.some((exercise) => exercise.interactive === false)
            ? 'Run the available browser exercises here. Tasks marked self-assessed are completed in your local development environment.'
            : 'Edit the starter code, press Run, and your output is compared with the expected output.'}</p>
        {topic.exercises.map((e, i) => <ExerciseView key={e.id} ex={e} index={i} courseId={lang} topicId={topic.id} />)}
      </section>

      <section className="card" aria-labelledby="sum-h">
        <h2 id="sum-h">Summary</h2>
        <ul className="checks">{topic.summaryPoints.map((s, i) => <li key={i}><Inline text={s} /></li>)}</ul>
        <p><strong>Next step:</strong> <Inline text={topic.nextStep} /></p>
      </section>

      <section className="card finish" aria-labelledby="fin-h">
        <h2 id="fin-h">Finish this lesson</h2>
        <p className="muted">{topic.quiz.length} quiz questions{best ? ` · your best score is ${percentOf(best)}%` : ''}</p>
        <div className="btns">
          <Link className="btn yellow" to={`/quiz/${topic.id}`}>Take the quiz</Link>
          <button type="button" className="btn alt" disabled={done} onClick={() => completeTopic(topic.id)}>{done ? 'Lesson completed' : 'Mark lesson complete'}</button>
        </div>
      </section>

      <nav className="pager" aria-label="Lessons">
        {prev ? <Link to={`/lesson/${prev.id}`}>← {prev.title}</Link> : <span />}
        {next ? <Link to={`/lesson/${next.id}`}>{next.title} →</Link> : <Link to={home}>All learning paths →</Link>}
      </nav>
      </article>
      <nav className="outline" aria-label="On this page">
        <p className="outline-h">On this page</p>
        <ol>{outline.map((o) => <li key={o.id}><a href={`#${o.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(o.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{o.label}</a></li>)}</ol>
      </nav>
    </div>
    </CodeLang.Provider>
  );
}
