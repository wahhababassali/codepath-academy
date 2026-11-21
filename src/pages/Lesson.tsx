import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { getTopic, TOPICS } from '../content';
import { OUTLINE } from '../content/curriculum';
import type { Block, Example, Exercise } from '../types';
import { Inline } from '../lib/markup';
import { CodeBlock, NumberedCode } from '../components/CodeBlock';
import { RunnableEditor } from '../components/RunnableEditor';
import { bestScore, percentOf } from '../lib/progress';
import { NotFound } from './NotFound';
import { PageHero } from '../components/PageHero';
import { levelTheme, themeVars } from '../lib/theme';
import { LEVELS } from '../content/curriculum';

function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case 'p': return <p><Inline text={b.text} /></p>;
    case 'list': {
      const items = b.items.map((it, i) => <li key={i}><Inline text={it} /></li>);
      return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case 'code': return <figure className="captioned"><CodeBlock code={b.code} />{b.caption && <figcaption className="caption">{b.caption}</figcaption>}</figure>;
    case 'note': {
      const label = b.kind === 'tip' ? 'Tip' : b.kind === 'warning' ? 'Watch out' : 'Java version';
      const icon = b.kind === 'tip' ? 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z' : b.kind === 'warning' ? 'M12 3l10 18H2zM12 10v5M12 18h.01' : 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zM12 8h.01M11 12h1v5h1';
      return <aside className={`note ${b.kind}`}><svg className="note-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg><div><span className="lab">{label}</span><p><Inline text={b.text} /></p></div></aside>;
    }
    case 'table':
      return (
        <div className="tablewrap" tabIndex={0} role="region" aria-label="Reference table">
          <table>
            <thead><tr>{b.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}

function ExampleView({ ex }: { ex: Example }) {
  const nav = useNavigate();
  const [notes, setNotes] = useState(false);
  const [expected, setExpected] = useState(false);
  const Code = ex.lineByLine ? NumberedCode : CodeBlock;
  return (
    <article className="example card" aria-labelledby={`ex-${ex.id}`}>
      <h3 id={`ex-${ex.id}`}>{ex.title}</h3>
      <p><Inline text={ex.description} /></p>
      <Code code={ex.code}>
        {ex.runnable && (
          <button type="button" className="mini" onClick={() => nav('/editor', { state: { code: ex.code, stdin: ex.stdin ?? '', title: ex.title } })}>Open in editor</button>
        )}
      </Code>
      {ex.runnable ? (
        <>
          <button type="button" className="linkish" onClick={() => setExpected((v) => !v)} aria-expanded={expected}>{expected ? 'Hide expected output' : 'Show expected output'}</button>
          {expected && (
            <div className="out static">
              <div className="lab">Expected output <i>checked with a real JDK</i></div>
              {ex.stdin && <p className="stdin-note">Program input: {ex.stdin.trim().split('\n').join(' ⏎ ')}</p>}
              <pre>{ex.expectedOutput}</pre>
            </div>
          )}
        </>
      ) : (
        <aside className="note version"><span className="lab">Needs setup</span><p><Inline text={ex.requires ?? 'This example needs extra setup.'} /></p>
          {ex.verifiedLocally && ex.expectedOutput && (
            <div className="out static"><div className="lab">Output when run on your computer <i>checked with a real JDK</i></div><pre>{ex.expectedOutput}</pre></div>
          )}
        </aside>
      )}
      {ex.lineByLine && (
        <>
          <button type="button" className="linkish" onClick={() => setNotes((v) => !v)} aria-expanded={notes}>{notes ? 'Hide line-by-line explanation' : 'Show line-by-line explanation'}</button>
          {notes && (
            <ol className="lines">
              {ex.lineByLine.map((n, i) => <li key={i}><span className="range">Line {n.lines}</span><span><Inline text={n.text} /></span></li>)}
            </ol>
          )}
        </>
      )}
    </article>
  );
}

function ExerciseView({ ex, index }: { ex: Exercise; index: number }) {
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <article className="exercise card" aria-labelledby={`exr-${ex.id}`}>
      <h3 id={`exr-${ex.id}`}>Exercise {index + 1}: {ex.title} {done && <span className="chip good">Solved</span>}</h3>
      <p><Inline text={ex.prompt} /></p>
      <RunnableEditor initialCode={ex.starterCode} initialStdin={ex.stdin} expectedOutput={ex.expectedOutput} label={`Code for exercise ${index + 1}`} onPass={() => setDone(true)} />
      <div className="btns">
        <button type="button" className="mini dark" onClick={() => setHint((v) => !v)} aria-expanded={hint}>{hint ? 'Hide hint' : 'Show hint'}</button>
        <button type="button" className="mini dark" onClick={() => setSolution((v) => !v)} aria-expanded={solution}>{solution ? 'Hide solution' : 'Show solution'}</button>
      </div>
      {hint && <aside className="note tip"><span className="lab">Hint</span><p><Inline text={ex.hint} /></p></aside>}
      {solution && <CodeBlock code={ex.solution} title="Solution" />}
    </article>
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

  useEffect(() => {
    if (topic) visitTopic(topic.id);
  }, [topic, visitTopic]);

  if (!topic) {
    const title = id ? OUTLINE[id] : undefined;
    return title ? (
      <>
        <PageHero art="book" title={title} lede="This lesson is being written and is not available yet." />
        <Link className="btn" to="/learn">Back to learning paths</Link>
      </>
    ) : <NotFound />;
  }

  const idx = TOPICS.findIndex((t) => t.id === topic.id);
  const prev = TOPICS[idx - 1];
  const next = TOPICS[idx + 1];
  const best = bestScore(progress, topic.id);
  const done = Boolean(progress.completed[topic.id]);

  const lv = LEVELS.find((l) => l.level === topic.level);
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
    <div className="lesson-wrap" style={themeVars(topic.level)}>
      <ReadingBar />
      <article className="lesson">
      <Link to="/learn" className="back">← Learning paths</Link>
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

      <section className="card obj" aria-labelledby="obj-h">
        <h2 id="obj-h">What you will learn</h2>
        <ul className="checks">{topic.objectives.map((o, i) => <li key={i}><Inline text={o} /></li>)}</ul>
      </section>

      <div className="intro">{topic.intro.map((p, i) => <p key={i}><Inline text={p} /></p>)}</div>

      {topic.sections.map((s, i) => (
        <section key={i} className="lsec" aria-labelledby={`sec-${i}`}>
          <h2 id={`sec-${i}`}><span className="secno" aria-hidden="true">{i + 1}</span>{s.heading}</h2>
          {s.body.map((b, j) => <BlockView key={j} b={b} />)}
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
        <p className="muted">Edit the starter code, press Run, and your output is compared with the expected output.</p>
        {topic.exercises.map((e, i) => <ExerciseView key={e.id} ex={e} index={i} />)}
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
        {next ? <Link to={`/lesson/${next.id}`}>{next.title} →</Link> : <Link to="/learn">All learning paths →</Link>}
      </nav>
      </article>
      <nav className="outline" aria-label="On this page">
        <p className="outline-h">On this page</p>
        <ol>{outline.map((o) => <li key={o.id}><a href={`#${o.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(o.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{o.label}</a></li>)}</ol>
      </nav>
    </div>
  );
}
