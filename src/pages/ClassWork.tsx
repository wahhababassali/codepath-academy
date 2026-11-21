import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CHAPTERS, PROJECT_TASKS, TASKS, chapterTasks, getChapter, getTask } from '../content/classwork';
import type { ClassQuestion, ClassTask } from '../content/classwork/types';
import { PageHero } from '../components/PageHero';
import { CodeBlock } from '../components/CodeBlock';
import { RunnableEditor } from '../components/RunnableEditor';
import { Inline } from '../lib/markup';
import { shuffle, mulberry32 } from '../lib/quiz';
import { NotFound } from './NotFound';

const TIPS = 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5';

function TaskCard({ t }: { t: ClassTask }) {
  return (
    <li className="lcard">
      <Link to={`/class/task/${t.id}`} className="lcard-link">
        <span className="lnum" aria-hidden="true">{'</>'}</span>
        <strong>{t.title}</strong>
        <span className="sub">{t.kind}</span>
      </Link>
    </li>
  );
}

export function ClassHub() {
  const total = CHAPTERS.reduce((n, c) => n + c.questions.length, 0);
  return (
    <>
      <PageHero art="folder" eyebrow="From your class" title="Class resources"
        lede="Practice material from your Java course: chapter quizzes, programming exercises and the ShopV projects. Every programming task runs in the editor and checks your output.">
        <span className="phero-stat"><b>{total}</b> quiz questions</span>
        <span className="phero-stat"><b>{TASKS.length}</b> programming tasks</span>
      </PageHero>
      <div className="lcards chap-cards">
        {CHAPTERS.map((c) => (
          <Link key={c.id} to={`/class/${c.id}`} className="card chap">
            <span className="eyebrow">Chapter {c.number}</span>
            <h2>{c.title}</h2>
            <p className="muted">{c.blurb}</p>
            <p><span className="chip">{c.questions.length} questions</span> <span className="chip">{chapterTasks(c.number).length} {chapterTasks(c.number).length === 1 ? 'program' : 'programs'}</span></p>
          </Link>
        ))}
        <section className="card chap">
          <span className="eyebrow">Course project</span>
          <h2>ShopV1.0 to ShopV2.1</h2>
          <p className="muted">Build a small shop program step by step: Product, then Store, then methods over arrays.</p>
          <ol className="plain">{PROJECT_TASKS.map((t) => <li key={t.id}><Link to={`/class/task/${t.id}`}>{t.title}</Link></li>)}</ol>
        </section>
      </div>
    </>
  );
}

export function ClassChapter() {
  const { id } = useParams();
  const ch = getChapter(id);
  if (!ch) return <NotFound />;
  const tasks = chapterTasks(ch.number);
  return (
    <>
      <Link to="/class" className="back">← Class resources</Link>
      <PageHero art="book" eyebrow={`Chapter ${ch.number}`} title={ch.title} lede={ch.blurb} />
      <section className="card" aria-labelledby="cq-h">
        <h2 id="cq-h">Chapter quiz</h2>
        <p className="muted">{ch.questions.length} multiple-choice questions from your class. Answers are explained as you go.</p>
        <div className="btns"><Link className="btn yellow" to={`/class/quiz/${ch.id}`}>Start the quiz</Link></div>
      </section>
      <h2>Programming exercises</h2>
      <ol className="lcards plainlist">{tasks.map((t) => <TaskCard key={t.id} t={t} />)}</ol>
    </>
  );
}

export function ClassTaskPage() {
  const { id } = useParams();
  const t = getTask(id);
  const [hint, setHint] = useState(false);
  const [sol, setSol] = useState(false);
  const [done, setDone] = useState(false);
  if (!t) return <NotFound />;
  const back = t.chapter ? `/class/ch${t.chapter}` : '/class';
  return (
    <article className="lesson" key={t.id}>
      <Link to={back} className="back">← {t.chapter ? `Chapter ${t.chapter}` : 'Class resources'}</Link>
      <PageHero art="code" eyebrow={t.kind} title={t.title}>{done && <span className="phero-stat ok">✓ Output matches</span>}</PageHero>
      <section className="card" aria-labelledby="tk-h">
        <h2 id="tk-h">The task</h2>
        {t.brief.map((p, i) => <p key={i}><Inline text={p} /></p>)}
        <h3 className="small-h">Requirements</h3>
        <ul className="checks">{t.requirements.map((r, i) => <li key={i}><Inline text={r} /></li>)}</ul>
      </section>
      <section className="band exr-band" aria-labelledby="tk-code">
        <h2 id="tk-code"><span className="bandico" aria-hidden="true">✎</span>Your code</h2>
        <p className="muted">Edit the code, press Run, and your output is compared with the expected output.{t.stdin ? ' Sample input is filled in for you.' : ''}</p>
        <RunnableEditor initialCode={t.starterCode} initialStdin={t.stdin} expectedOutput={t.expectedOutput} label={`Code for ${t.title}`} onPass={() => setDone(true)} />
        <div className="btns">
          <button type="button" className="mini dark" onClick={() => setHint((v) => !v)} aria-expanded={hint}>{hint ? 'Hide hint' : 'Show hint'}</button>
          <button type="button" className="mini dark" onClick={() => setSol((v) => !v)} aria-expanded={sol}>{sol ? 'Hide solution' : 'Show solution'}</button>
        </div>
        {hint && <aside className="note tip"><svg className="note-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={TIPS} /></svg><div><span className="lab">Hint</span><p><Inline text={t.hint} /></p></div></aside>}
        {sol && <CodeBlock code={t.solution} title="Solution (Main.java)" />}
      </section>
    </article>
  );
}

export function ClassQuiz() {
  const { id } = useParams();
  const ch = getChapter(id);
  if (!ch) return <NotFound />;
  return <Runner key={ch.id} chId={ch.id} />;
}

function Runner({ chId }: { chId: string }) {
  const ch = getChapter(chId)!;
  const [round, setRound] = useState(0);
  const qs = useMemo<ClassQuestion[]>(() => (round === 0 ? ch.questions : shuffle(ch.questions, mulberry32((Date.now() >>> 0) ^ round))), [ch, round]);
  const [i, setI] = useState(-1);
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [log, setLog] = useState<{ q: ClassQuestion; pick: number }[]>([]);

  const begin = () => { setI(0); setChosen(null); setChecked(false); setLog([]); };
  const again = () => { setRound((r) => r + 1); begin(); };

  if (i === -1) {
    return (
      <>
        <Link to={`/class/${ch.id}`} className="back">← Chapter {ch.number}</Link>
        <PageHero art="trophy" eyebrow={`Chapter ${ch.number} quiz`} title={ch.title} lede={`${qs.length} questions from your class, in the original order. Pick an answer, check it, and read the explanation.`} />
        <button type="button" className="btn yellow" onClick={begin}>Start quiz</button>
      </>
    );
  }
  if (i >= qs.length) {
    const right = log.filter((l) => l.pick === l.q.answer).length;
    const missed = log.filter((l) => l.pick !== l.q.answer);
    const pct = Math.round((100 * right) / qs.length);
    return (
      <>
        <PageHero art="trophy" eyebrow="Results" title={`${right} / ${qs.length} (${pct}%)`} lede={pct >= 70 ? 'Good job. Review the ones you missed below.' : 'Keep practising. Look at the questions you missed, then try again.'} />
        <div className="btns"><button type="button" className="btn yellow" onClick={again}>Retake (shuffled)</button><Link className="btn alt" to={`/class/${ch.id}`}>Back to chapter</Link></div>
        {missed.length > 0 && <h2>Questions you missed</h2>}
        {missed.map((m) => (
          <article key={m.q.id} className="card review">
            <p className="q-text"><Inline text={m.q.question} /></p>
            {m.q.code && <CodeBlock code={m.q.code} />}
            <p><span className="tag bad">Your answer</span> <span className="pre"><Inline text={m.q.options[m.pick]} /></span></p>
            <p><span className="tag good">Correct answer</span> <span className="pre"><Inline text={m.q.options[m.q.answer]} /></span></p>
            <p className="muted"><Inline text={m.q.explanation} /></p>
          </article>
        ))}
      </>
    );
  }
  const q = qs[i];
  const last = i === qs.length - 1;
  return (
    <>
      <p className="eyebrow">Chapter {ch.number} quiz</p>
      <div className="qhead"><span>Question {i + 1} of {qs.length}</span></div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={qs.length} aria-valuenow={i} aria-label="Quiz progress"><i style={{ width: `${(100 * i) / qs.length}%` }} /></div>
      <section className="card qcard">
        <p className="q-text"><Inline text={q.question} /></p>
        {q.code && <CodeBlock code={q.code} />}
      </section>
      <fieldset className="opts" disabled={checked}>
        <legend className="sr">Choose one answer</legend>
        {q.options.map((o, k) => {
          const state = checked ? (k === q.answer ? 'right' : k === chosen ? 'wrong' : '') : chosen === k ? 'picked' : '';
          return (
            <label key={k} className={`opt ${state}`}>
              <span className="t"><Inline text={o} /></span>
              <input type="radio" name="answer" checked={chosen === k} onChange={() => setChosen(k)} />
              <span className="dot" aria-hidden="true" />
            </label>
          );
        })}
      </fieldset>
      {checked && (
        <div className={`feedback ${chosen === q.answer ? 'ok' : 'no'}`} role="status">
          <b>{chosen === q.answer ? 'Correct.' : 'Not quite.'}</b>
          <p><Inline text={q.explanation} /></p>
        </div>
      )}
      <div className="actionbar">
        {!checked ? (
          <button type="button" className="btn block" disabled={chosen === null} onClick={() => { setChecked(true); setLog((l) => [...l, { q, pick: chosen as number }]); }}>Check answer</button>
        ) : (
          <button type="button" className="btn block" onClick={() => { setI(i + 1); setChosen(null); setChecked(false); window.scrollTo(0, 0); }}>{last ? 'See results' : 'Next question'}</button>
        )}
      </div>
    </>
  );
}
