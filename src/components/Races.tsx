import { useEffect, useMemo, useRef, useState } from 'react';
import { Inline } from '../lib/markup';
import { CodeBlock, CodeLang } from './CodeBlock';
import { RunnableEditor } from './RunnableEditor';
import { KIND_LABEL } from '../lib/quiz';
import { buildQuiz, findCode, formatMs, type ChallengeSpec } from '../lib/challenge';

function useClock() {
  const t0 = useRef(Date.now());
  const [now, setNow] = useState(0);
  useEffect(() => { const h = setInterval(() => setNow(Date.now() - t0.current), 500); return () => clearInterval(h); }, []);
  return { ms: () => Date.now() - t0.current, shown: now };
}

export function QuizRace({ spec, onDone, onLeave, onProgress, initialAnswers = [], leaveLabel = 'Leave without finishing' }: {
  spec: ChallengeSpec;
  onDone: (score: number, total: number, ms: number, answers: number[]) => void;
  onLeave?: () => void;
  onProgress?: (answered: number, correct: number, answers: number[]) => void;
  initialAnswers?: number[];
  leaveLabel?: string;
}) {
  const { shown } = useMemo(() => buildQuiz(spec), [spec]);
  const clock = useClock();
  const savedAnswers = initialAnswers.slice(0, shown.length);
  const [answers, setAnswers] = useState<number[]>(savedAnswers);
  const [i, setI] = useState(savedAnswers.length);
  const [pick, setPick] = useState<number | null>(savedAnswers[savedAnswers.length] ?? null);
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const score = useRef(savedAnswers.reduce((total, answer, index) => total + (answer === shown[index]?.correct ? 1 : 0), 0));
  const q = shown[i];
  const last = i === shown.length - 1;

  const next = () => {
    if (pick === null || !q || lockedRef.current) return;
    lockedRef.current = true;
    setLocked(true);
    const nextScore = score.current + (pick === q.correct ? 1 : 0);
    score.current = nextScore;
    const nextAnswers = [...answers.slice(0, i), pick];
    setAnswers(nextAnswers);
    if (last) { onDone(nextScore, shown.length, clock.ms(), nextAnswers); return; }
    onProgress?.(i + 1, nextScore, nextAnswers);
    setI(i + 1);
    setPick(null);
    lockedRef.current = false;
    setLocked(false);
  };

  if (!q) return <p className="empty">This match does not contain enough questions for its selected course and scope.</p>;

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
            <input type="radio" name="race" checked={pick === k} disabled={locked} onChange={() => setPick(k)} />
            <span className="dot" aria-hidden="true" />
          </label>
        ))}
      </fieldset>
      <div className="actionbar btns">
        <button type="button" className="btn block" disabled={pick === null || locked} onClick={next}>{last ? 'Finish match' : 'Lock in answer'}</button>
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
    <CodeLang.Provider value={ch.courseId}>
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
    </CodeLang.Provider>
  );
}
