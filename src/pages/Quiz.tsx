import { useMemo, useState } from 'react';
import { playSound } from '../lib/sounds';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { getTopic } from '../content';
import { Inline } from '../lib/markup';
import { CodeBlock, CodeLang } from '../components/CodeBlock';
import { outlineTitle } from '../content/courses';
import { KIND_LABEL, mulberry32, present, shuffle, summarize, weakAreas, type AnswerRecord, type AttemptSummary, type ShownQuestion } from '../lib/quiz';
import { bestScore, percentOf } from '../lib/progress';
import { registerQuizAnswers } from '../lib/gamification';
import type { Topic } from '../types';
import { NotFound } from './NotFound';

export function Quiz() {
  const { id } = useParams();
  const topic = getTopic(id);
  if (!topic) {
    const title = id ? outlineTitle(id) : undefined;
    return title ? (
      <>
        <h1>{title}</h1>
        <p className="lede">The quiz for this lesson is not available yet because the lesson is still being written.</p>
        <Link className="btn" to="/learn">Back to learning paths</Link>
      </>
    ) : <NotFound />;
  }
  return <CodeLang.Provider value={topic.language ?? 'java'}><QuizRunner key={topic.id} topic={topic} /></CodeLang.Provider>;
}

function newRound(topic: Topic): ShownQuestion[] {
  const rng = mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  // Keep the easy-to-hard progression: shuffle only within each difficulty band.
  const bands = [1, 2, 3].map((d) => shuffle(topic.quiz.filter((q) => q.difficulty === d), rng));
  return bands.flat().map((q) => present(q, rng));
}

function QuizRunner({ topic }: { topic: Topic }) {
  const { progress, recordAttempt } = useApp();
  const [round, setRound] = useState(0);
  const questions = useMemo(() => newRound(topic), [topic, round]);
  const [index, setIndex] = useState(-1); // -1 = start screen, questions.length = results
  const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [summary, setSummary] = useState<AttemptSummary | null>(null);

  const best = bestScore(progress, topic.id);
  const history = progress.attempts.filter((a) => a.topicId === topic.id).slice(-5).reverse();

  const start = () => {
    setIndex(0);
    setChosen(null);
    setAnswers([]);
    setSummary(null);
  };
  const retake = () => {
    setRound((r) => r + 1);
    setIndex(0);
    setChosen(null);
    setAnswers([]);
    setSummary(null);
  };

  if (index === -1) {
    return (
      <>
        <Link to={`/lesson/${topic.id}`} className="back">← Back to the lesson</Link>
        <p className="eyebrow">Quiz · Level {topic.level}</p>
        <h1>{topic.title}</h1>
        <div className="card">
          <p><strong>{topic.quiz.length} questions</strong> mixing concepts, code tracing, output prediction, debugging and practical choices. Questions get harder as you go, and the answer order is shuffled every time.</p>
          {best && <p className="muted">Your best score: <strong>{best.score}/{best.total} ({percentOf(best)}%)</strong></p>}
          {history.length > 0 && (
            <>
              <h2 className="small-h">Recent attempts</h2>
              <ul className="plain">{history.map((a) => <li key={a.id}><span>{a.score}/{a.total} ({percentOf(a)}%)</span><span className="muted small">{new Date(a.at).toLocaleString()}</span></li>)}</ul>
            </>
          )}
          <button type="button" className="btn yellow" onClick={start}>Start quiz</button>
        </div>
      </>
    );
  }

  if (index >= questions.length) {
    const s = summary as AttemptSummary;
    const weak = weakAreas(s.byKind);
    const missed = questions.filter((q) => s.missed.includes(q.question.id));
    return (
      <>
        <p className="eyebrow">Results · {topic.title}</p>
        <section className="results card" aria-live="polite">
          <div className="scorecircle" role="img" aria-label={`${s.score} out of ${s.total}`}>{s.score}<small>/{s.total}</small></div>
          <h1>{s.percent >= 90 ? 'Excellent work' : s.percent >= 70 ? 'Good job' : 'Keep practising'}: {s.percent}%</h1>
          <p>{s.percent >= 70 ? 'You passed this quiz. Review any missed questions below, then move on.' : 'Re-read the lesson and look at the questions you missed, then try again. The questions come in a new order.'}</p>
          <div className="btns">
            <button type="button" className="btn yellow" onClick={retake}>Retake the quiz</button>
            <Link className="btn alt" to={`/lesson/${topic.id}`}>Review the lesson</Link>
            <Link className="btn alt" to="/progress">My progress</Link>
          </div>
        </section>
        <section className="card" aria-labelledby="areas-h">
          <h2 id="areas-h">Areas to improve</h2>
          {weak.length === 0 ? <p className="empty">No weak areas. Every question type scored at least 70%.</p> : (
            <ul className="plain">{weak.map((w) => <li key={w.kind}><strong>{KIND_LABEL[w.kind]}</strong><span className="muted small">{w.right} of {w.asked} correct</span></li>)}</ul>
          )}
          <h3 className="small-h">By question type</h3>
          <ul className="plain">{(Object.entries(s.byKind) as [keyof typeof KIND_LABEL, [number, number]][]).map(([k, [r, a]]) => <li key={k}><span>{KIND_LABEL[k]}</span><span className="muted small">{r}/{a}</span></li>)}</ul>
        </section>
        {missed.length > 0 && (
          <section aria-labelledby="miss-h">
            <h2 id="miss-h">Questions you missed</h2>
            {missed.map((m) => {
              const a = answers.find((x) => x.questionId === m.question.id);
              return (
                <article key={m.question.id} className="card review">
                  <p className="q-text"><Inline text={m.question.question} /></p>
                  {m.question.code && <CodeBlock code={m.question.code} />}
                  <p><span className="tag bad">Your answer</span> {a && a.chosen >= 0 ? <span className="pre"><Inline text={m.options[a.chosen]} /></span> : 'No answer'}</p>
                  <p><span className="tag good">Correct answer</span> <span className="pre"><Inline text={m.options[m.correct]} /></span></p>
                  <p className="muted"><Inline text={m.question.explanation} /></p>
                </article>
              );
            })}
          </section>
        )}
      </>
    );
  }

  const q = questions[index];
  const answered = chosen !== null;
  const isLast = index === questions.length - 1;

  const check = () => {
    if (chosen === null) return;
    playSound(chosen === q.correct ? 'correct' : 'wrong');
    setAnswers((a) => [...a, { questionId: q.question.id, chosen, correct: chosen === q.correct }]);
  };
  const next = () => {
    if (isLast) {
      const s = summarize(topic.quiz, answers);
      setSummary(s);
      const attemptId = `${topic.id}-${Date.now()}`;
      registerQuizAnswers(attemptId, Object.fromEntries(answers.flatMap((a) => {
        const shown = questions.find((x) => x.question.id === a.questionId);
        return shown && a.chosen >= 0 ? [[a.questionId, shown.options[a.chosen]]] : [];
      })));
      recordAttempt({ id: attemptId, topicId: topic.id, score: s.score, total: s.total, at: Date.now(), missed: s.missed, byKind: s.byKind });
      setIndex(questions.length);
    } else {
      setIndex(index + 1);
      setChosen(null);
    }
    window.scrollTo(0, 0);
  };
  const checked = answers.length === index + 1;

  return (
    <>
      <p className="eyebrow">Quiz · {topic.title}</p>
      <div className="qhead">
        <span>Question {index + 1} of {questions.length}</span>
        <span className="chip">{KIND_LABEL[q.question.kind]}</span>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index} aria-label="Quiz progress"><i style={{ width: `${(100 * index) / questions.length}%` }} /></div>
      <section className="card qcard">
        <p className="q-text"><Inline text={q.question.question} /></p>
        {q.question.code && <CodeBlock code={q.question.code} />}
      </section>
      <fieldset className="opts" disabled={checked}>
        <legend className="sr">Choose one answer</legend>
        {q.options.map((o, i) => {
          const state = checked ? (i === q.correct ? 'right' : i === chosen ? 'wrong' : '') : chosen === i ? 'picked' : '';
          return (
            <label key={i} className={`opt ${state}`}>
              <span className="t"><Inline text={o} /></span>
              <input type="radio" name="answer" checked={chosen === i} onChange={() => setChosen(i)} />
              <span className="dot" aria-hidden="true" />
            </label>
          );
        })}
      </fieldset>
      {checked && (
        <div className={`feedback ${chosen === q.correct ? 'ok' : 'no'}`} role="status">
          <b>{chosen === q.correct ? 'Correct.' : 'Not quite.'}</b>
          <p><Inline text={q.question.explanation} /></p>
        </div>
      )}
      <div className="actionbar">
        {!checked ? (
          <button type="button" className="btn block" disabled={!answered} onClick={check}>Check answer</button>
        ) : (
          <button type="button" className="btn block" onClick={next}>{isLast ? 'See results' : 'Next question'}</button>
        )}
      </div>
    </>
  );
}
