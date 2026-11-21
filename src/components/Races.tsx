import { useEffect, useMemo, useRef, useState } from 'react';
import { Inline } from '../lib/markup';
import { CodeBlock } from './CodeBlock';
import { RunnableEditor } from './RunnableEditor';
import { KIND_LABEL } from '../lib/quiz';
import { buildQuiz, findCode, formatMs, type ChallengeSpec } from '../lib/challenge';

function useClock() {
  const t0 = useRef(Date.now());
  const [now, setNow] = useState(0);
  useEffect(() => { const h = setInterval(() => setNow(Date.now() - t0.current), 500); return () => clearInterval(h); }, []);
  return { ms: () => Date.now() - t0.current, shown: now };
}

export function QuizRace({ spec, onDone, onLeave, onProgress, leaveLabel = 'Leave without finishing' }: { spec: ChallengeSpec; onDone: (score: number, total: number, ms: number) => void; onLeave?: () => void; onProgress?: (answered: number, correct: number) => void; leaveLabel?: string }) {
  const { shown } = useMemo(() => buildQuiz(spec), [spec]);
  const clock = useClock();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const score = useRef(0);
  const q = shown[i];
  const last = i === shown.length - 1;

  const next = () => {
    if (pick === null) return;
    if (pick === q.correct) score.current += 1;
    if (last) { onDone(score.current, shown.length, clock.ms()); return; }
    onProgress?.(i + 1, score.current);
    setI(i + 1);
    setPick(null);
  };

  return (
    <>
      <div className="qhead">
        <span>Question {i + 1} of {shown.length}</span>
        <span className="chip">{KIND_LABEL[q.question.kind]}</span>
        <span className="chip" aria-label="Time">{formatMs(clock.shown)}</span>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={shown.length} aria-valuenow={i} aria-label="Match progress"><i style={{ width: `${(100 * i) / shown.length}%` }} /></div>
      <section className="card qcard">
        <p className="q-text"><Inline text={q.question.question} /></p>
        {q.question.code && <CodeBlock code={q.question.code} />}
      </section>
      <fieldset className="opts">
        <legend className="sr">Choose one answer</legend>
        {q.options.map((o, k) => (
          <label key={k} className={`opt ${pick === k ? 'picked' : ''}`}>
            <span className="t"><Inline text={o} /></span>
            <input type="radio" name="race" checked={pick === k} onChange={() => setPick(k)} />
            <span className="dot" aria-hidden="true" />
          </label>
        ))}
      </fieldset>
      <div className="actionbar btns">
        <button type="button" className="btn block" disabled={pick === null} onClick={next}>{last ? 'Finish match' : 'Lock in answer'}</button>
      </div>
      {onLeave && <p><button type="button" className="mini dark" onClick={onLeave}>{leaveLabel}</button></p>}
    </>
  );
}

export function CodeRace({ spec, onDone, onLeave }: { spec: ChallengeSpec; onDone: (score: number, ms: number) => void; onLeave?: () => void }) {
  const ch = findCode(spec.ex);
  const clock = useClock();
  const [solvedAt, setSolvedAt] = useState<number | null>(null);
  if (!ch) return <p className="empty">This exercise is not available in this version of the site.</p>;
  const ex = ch.exercise;
  return (
    <>
      <p className="eyebrow">Code challenge · <span aria-label="Time">{formatMs(solvedAt ?? clock.shown)}</span></p>
      <h1>{ex.title}</h1>
      <section className="card"><p className="pre"><Inline text={ex.prompt} /></p></section>
      <section className="card">
        <RunnableEditor initialCode={ex.starterCode} expectedOutput={ex.expectedOutput} label="Your solution" rows={12}
          onPass={() => setSolvedAt(clock.ms())} />
      </section>
      {solvedAt !== null && (
        <div className="feedback ok" role="status">
          <b>Solved in {formatMs(solvedAt)}.</b>
          <div className="btns"><button type="button" className="btn yellow" onClick={() => onDone(1, solvedAt)}>Submit my result</button></div>
        </div>
      )}
      <div className="btns">
        <button type="button" className="mini dark" onClick={() => onDone(0, clock.ms())}>Give up and submit as not solved</button>
        {onLeave && <button type="button" className="mini dark" onClick={onLeave}>Leave without finishing</button>}
      </div>
    </>
  );
}
