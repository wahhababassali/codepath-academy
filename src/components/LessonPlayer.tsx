import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { Lang, Topic } from '../types';
import { useApp } from '../lib/auth';
import { Inline } from '../lib/markup';
import { PLAIN } from '../content/plain';
import { CodeBlock } from './CodeBlock';
import { BlockView, ExampleView, ExerciseView, EditorBridge } from './LessonViews';
import { CodeLang } from './CodeBlock';
import { RunnableEditor } from './RunnableEditor';
import { LineIcon } from './LineIcon';
import '../player.css';

/** Picks a picture for a section from the words in its heading. */
/** First sentences of a paragraph, and whatever is left over for the "Read more" button. */
function splitLead(text: string, n = 2): [string, string] {
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z`"'(*\[])/);
  if (parts.length <= n) return [text, ''];
  return [parts.slice(0, n).join(' '), parts.slice(n).join(' ')];
}

/** One short section: heading, one sentence, the code, and everything else behind "Read more". */
function SectionCard({ s, k }: { s: Topic['sections'][number]; k: number }) {
  const firstP = s.body.findIndex((b) => b.type === 'p');
  const lead = firstP >= 0 && s.body[firstP].type === 'p' ? splitLead((s.body[firstP] as { text: string }).text, 1) : ['', ''];
  const shown = s.body.map((b, j) => ({ b, j })).filter(({ b }) => b.type === 'code');
  const hidden = s.body.map((b, j) => ({ b, j })).filter(({ b, j }) => b.type !== 'code' && j !== firstP);
  const more = lead[1] || hidden.length > 0;
  return (
    <section className="lp-sec" aria-labelledby={`lp-sec-${k}`}>
      <h2 id={`lp-sec-${k}`}><span className="lp-num" aria-hidden="true">{k + 1}</span>{s.heading}</h2>
      {lead[0] && <p className="lp-lead"><Inline text={lead[0]} /></p>}
      {shown.map(({ b, j }) => <BlockView key={j} b={b} />)}
      {more && (
        <details className="lp-more">
          <summary><span className="lp-more-open">Read more</span><span className="lp-more-close">Show less</span></summary>
          <div className="lp-more-body">
            {lead[1] && <p><Inline text={lead[1]} /></p>}
            {hidden.map(({ b, j }) => <BlockView key={j} b={b} />)}
          </div>
        </details>
      )}
    </section>
  );
}

interface Step { key: string; kicker: string; title: string; body: ReactNode; more?: ReactNode; wide?: boolean }

export function LessonPlayer({ topic, lang, exitTo, onFullPage, nextId, nextTitle }: {
  topic: Topic; lang: Lang; exitTo: string; onFullPage: () => void; nextId?: string; nextTitle?: string;
}) {
  const { progress, completeTopic } = useApp();
  const done = Boolean(progress.completed[topic.id]);
  const plain = PLAIN[topic.id];
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const mainRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const steps = useMemo<Step[]>(() => {
    const out: Step[] = [];
    const [introLead, introRest] = splitLead(topic.intro[0] ?? topic.summary, 2);
    out.push({
      key: 'start', kicker: `Lesson ${topic.order} · ${topic.minutes} min`, title: topic.title,
      body: (
        <>
          <p className="lp-lead">{plain ? plain.idea : <Inline text={introLead} />}</p>
          <h2 className="lp-h2">What you will learn</h2>
          <ul className="lp-goals">{topic.objectives.map((o, k) => <li key={k}><span aria-hidden="true" className="lp-tick" /><Inline text={o} /></li>)}</ul>
        </>
      ),
      more: (
        <>
          {plain && <p>{plain.tags.join(' · ')}.</p>}
          <p><Inline text={topic.summary} /></p>
          {introRest && <p><Inline text={introRest} /></p>}
          {topic.intro.slice(1).map((p, k) => <p key={k}><Inline text={p} /></p>)}
          {plain && topic.intro[0] && <p><Inline text={topic.intro[0]} /></p>}
        </>
      ),
    });
    const n = topic.sections.length;
    const groups = Math.min(3, Math.max(1, Math.ceil(n / 3)));
    const size = Math.ceil(n / groups);
    for (let g = 0; g < groups; g++) {
      const slice = topic.sections.slice(g * size, (g + 1) * size);
      if (!slice.length) continue;
      out.push({
        key: `learn${g}`, kicker: groups > 1 ? `Learn it · ${g + 1} of ${groups}` : 'Learn it', title: groups > 1 ? (g === 0 ? 'The big ideas' : g === groups - 1 ? 'Putting it together' : 'Going deeper') : 'The big ideas',
        wide: true,
        body: <div className="lp-secs">{slice.map((s, k) => <SectionCard key={g * size + k} s={s} k={g * size + k} />)}</div>,
      });
    }
    if (topic.examples.length || topic.mistakes.length) {
      out.push({
        key: 'see', kicker: 'See it', title: topic.examples.length ? 'Worked examples' : 'Watch out', wide: true,
        body: (
          <div className="lp-secs">
            {topic.examples.map((e, k) => (
              <section key={e.id} className="lp-sec" aria-label={e.title}>
                <h2><span className="lp-num" aria-hidden="true">{k + 1}</span>{e.title}</h2>
                <ExampleView ex={e} bare />
              </section>
            ))}
            {topic.mistakes.length > 0 && <h2 className="lp-h2">Common mistakes</h2>}
            {topic.mistakes.map((m, k) => {
              const [lead, rest] = splitLead(m.explanation, 1);
              return (
                <section key={k} className="lp-sec" aria-label={m.title}>
                  <h3>{m.title}</h3>
                  <div className="two-code">
                    <div><span className="tag bad">Wrong</span><CodeBlock code={m.wrong} title="Problem" /></div>
                    <div><span className="tag good">Fixed</span><CodeBlock code={m.fix} title="Fix" /></div>
                  </div>
                  <p className="lp-lead"><Inline text={lead} /></p>
                  {rest && <details className="lp-inline-more"><summary>Read more</summary><p><Inline text={rest} /></p></details>}
                </section>
              );
            })}
          </div>
        ),
      });
    }
    if (topic.exercises.length) {
      out.push({
        key: 'practice', kicker: 'Practice', title: 'Your turn', wide: true,
        body: (
          <div className="lp-secs">
            {topic.exercises.map((x, k) => {
              const [lead, rest] = splitLead(x.prompt, 1);
              return (
                <section key={x.id} className="lp-sec" aria-label={x.title}>
                  <h2><span className="lp-num" aria-hidden="true">{k + 1}</span>{x.title}</h2>
                  <p className="lp-lead"><Inline text={lead} /></p>
                  {rest && <details className="lp-inline-more"><summary>Read the full task</summary><p><Inline text={rest} /></p></details>}
                  <ExerciseView ex={x} index={k} courseId={lang} topicId={topic.id} bare />
                </section>
              );
            })}
          </div>
        ),
      });
    }
    out.push({
      key: 'sum', kicker: 'Recap', title: 'Lesson summary',
      body: (
        <>
          <ul className="lp-goals">{topic.summaryPoints.map((s, k) => <li key={k}><span aria-hidden="true" className="lp-tick" /><Inline text={s} /></li>)}</ul>
          <p className="lp-next"><strong>Next step:</strong> <Inline text={topic.nextStep} /></p>
        </>
      ),
    });
    return out;
  }, [topic, lang, plain]);

  // Docked code editor: available on every step.
  const seeds = useMemo(() => {
    const list: { title: string; code: string; stdin: string }[] = [];
    topic.examples.filter((e) => e.runnable).forEach((e) => list.push({ title: `Example: ${e.title}`, code: e.code, stdin: e.stdin ?? '' }));
    topic.exercises.filter((x) => x.interactive !== false).forEach((x) => list.push({ title: `Exercise: ${x.title}`, code: x.starterCode, stdin: x.stdin ?? '' }));
    return list;
  }, [topic]);
  const canCode = seeds.length > 0;
  const [dock, setDock] = useState<{ open: boolean; seed: number; custom?: { title: string; code: string; stdin: string }; key: number }>({ open: false, seed: 0, key: 0 });
  const [dockUsed, setDockUsed] = useState(false);
  const active = dock.custom ?? seeds[dock.seed];
  const toggleDock = () => { setDockUsed(true); setDock((d) => ({ ...d, open: !d.open })); };
  const bridge = canCode
    ? (code: string, stdin: string, title: string) => { setDockUsed(true); setDock((d) => ({ open: true, seed: d.seed, custom: { title, code, stdin }, key: d.key + 1 })); }
    : null;

  const last = i === steps.length - 1;
  const step = steps[i];

  const go = (to: number) => {
    const n = Math.max(0, Math.min(steps.length - 1, to));
    if (n === i) return;
    setDir(n > i ? 'next' : 'prev');
    setI(n);
  };

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    titleRef.current?.focus({ preventScroll: true });
  }, [i]);

  useEffect(() => {
    document.body.classList.add('lp-open');
    return () => document.body.classList.remove('lp-open');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || t.closest('.cm-editor'))) return;
      if (e.key === 'ArrowRight') go(i + 1);
      if (e.key === 'ArrowLeft') go(i - 1);
      if (e.key === 'Escape') window.location.hash = `#${exitTo}`;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pct = ((i + 1) / steps.length) * 100;

  return createPortal(
    <CodeLang.Provider value={lang}>
    <EditorBridge.Provider value={bridge}>
    <div className={`lp${dock.open ? ' docked' : ''}`} role="dialog" aria-modal="true" aria-label={`Lesson: ${topic.title}`}>
      <header className="lp-top">
        <Link to={exitTo} className="lp-x" aria-label="Close lesson and go back to the learning path">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        <div className="lp-bar" role="progressbar" aria-label="Lesson progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-valuetext={`Step ${i + 1} of ${steps.length}`}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="lp-count" aria-hidden="true">Step {i + 1} of {steps.length}</span>
        <button type="button" className="lp-full" onClick={onFullPage}>Full page</button>
      </header>

      <main className="lp-main" ref={mainRef}>
        <section key={step.key} className={`lp-card ${dir}${step.wide ? ' wide' : ''}`} aria-labelledby="lp-title">
          <p className="lp-kicker">{step.kicker}</p>
          <h1 id="lp-title" className="lp-title" tabIndex={-1} ref={titleRef}>{step.title}</h1>
          <div className="lp-body">{step.body}</div>
          {step.more && (
            <details className="lp-more">
              <summary><span className="lp-more-open">Read more</span><span className="lp-more-close">Show less</span></summary>
              <div className="lp-more-body">{step.more}</div>
            </details>
          )}
          {last && (
            <div className="lp-finish">
              <Link className="lp-btn" to={`/quiz/${topic.id}`}>Take the quiz</Link>
              <button type="button" className="lp-btn alt" disabled={done} onClick={() => completeTopic(topic.id)}>{done ? 'Lesson completed ✓' : 'Mark lesson complete'}</button>
              {nextId && <Link className="lp-btn ghost" to={`/lesson/${nextId}`}>Next: {nextTitle} →</Link>}
            </div>
          )}
        </section>
      </main>

      <footer className="lp-foot">
        <button type="button" className="lp-btn ghost" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
        {canCode
          ? <button type="button" className={`lp-code-btn${dock.open ? ' on' : ''}`} onClick={toggleDock} aria-expanded={dock.open} aria-controls="lp-dock">Try code</button>
          : <span />}
        {last
          ? <Link className="lp-btn" to={exitTo}>Finish</Link>
          : <button type="button" className="lp-btn" onClick={() => go(i + 1)}>Continue</button>}
      </footer>

      {canCode && dockUsed && active && (
        <aside id="lp-dock" className={`lp-dock${dock.open ? ' open' : ''}`} aria-label="Code editor" aria-hidden={!dock.open}>
          <div className="lp-dock-head">
            <strong>Try code</strong>
            <select aria-label="Load code" value={dock.custom ? 'custom' : String(dock.seed)} onChange={(e) => setDock((d) => ({ ...d, seed: Number(e.target.value), custom: undefined, key: d.key + 1 }))}>
              {dock.custom && <option value="custom">{dock.custom.title}</option>}
              {seeds.map((sd, k) => <option key={k} value={k}>{sd.title}</option>)}
            </select>
            <button type="button" className="lp-dock-x" onClick={toggleDock} aria-label="Close editor"><LineIcon name="x" size={18} stroke={2.4} /></button>
          </div>
          <div className="lp-dock-body">
            <RunnableEditor key={dock.key} initialCode={active.code} initialStdin={active.stdin} label="Practice editor" rows={10} />
          </div>
        </aside>
      )}
      <p className="sr-only" aria-live="polite">Step {i + 1} of {steps.length}: {step.title}</p>
    </div>
    </EditorBridge.Provider>
    </CodeLang.Provider>,
    document.body,
  );
}
