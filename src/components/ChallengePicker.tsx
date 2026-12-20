import { useMemo, useState, type ReactNode } from 'react';
import { COURSES } from '../content/courses';
import { LANG, LANG_IDS } from '../lib/langs';
import type { Lang } from '../types';
import {
  codeChallengeSupported, codeChoices, DIFFICULTY_LABEL, questionCountOptions, questionPool,
  type ChallengeKind, type ChallengeSpec, type Difficulty,
} from '../lib/challenge';

type Picked = Pick<ChallengeSpec, 'courseId' | 'scope' | 'difficulty' | 'n' | 'ex' | 'pool'>;

/**
 * The course, topic, difficulty and exercise choices shared by the offline challenge form and the live match form.
 * It never changes the course the player picked: if a course has nothing to offer it says so and blocks creating.
 */
export function useChallengePicker(kind: ChallengeKind, idPrefix: string): {
  fields: ReactNode;
  /** The parts of a ChallengeSpec this form decides, or null while the selection cannot be played. */
  picked: Picked | null;
  problem: string | null;
} {
  const [courseId, setCourseId] = useState<Lang>('java');
  const [scope, setScope] = useState('all');
  const [difficulty, setDifficulty] = useState<0 | Difficulty>(0);
  const [n, setN] = useState(10);
  const [exChoice, setExChoice] = useState('');

  const choices = useMemo(() => codeChoices(courseId), [courseId]);
  const ex = choices.some((c) => c.ref === exChoice) ? exChoice : choices[0]?.ref ?? '';
  const pool = questionPool(scope, courseId, difficulty || undefined).length;
  const counts = questionCountOptions(pool);
  const count = counts.includes(n) ? n : counts[counts.length - 1] ?? 0;
  const name = LANG[courseId].name;

  let problem: string | null = null;
  if (kind === 'quiz') {
    if (pool === 0) problem = `There are no ${name} questions${difficulty ? ` at ${DIFFICULTY_LABEL[difficulty as Difficulty].toLowerCase()} difficulty` : ''} for this selection. Pick another topic or difficulty. Questions from another course are never used instead.`;
  } else if (!codeChallengeSupported(courseId)) {
    problem = `${name} challenges are quiz-only for now: this site has no genuine ${name} execution engine, so code cannot be run or checked. Switch to Quiz race, or pick another course.`;
  } else if (choices.length === 0) {
    problem = `No ${name} exercise is set up for code challenges yet.`;
  }

  const fields = (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-course`}>Course</label>
        <select id={`${idPrefix}-course`} value={courseId} onChange={(event) => { setCourseId(event.target.value as Lang); setScope('all'); setDifficulty(0); }}>
          {LANG_IDS.map((id) => <option key={id} value={id}>{LANG[id].name}{kind === 'code' && !codeChallengeSupported(id) ? ' (quiz only)' : ''}</option>)}
        </select>
      </div>
      {kind === 'quiz' ? (
        <>
          <div className="field">
            <label htmlFor={`${idPrefix}-scope`}>Topics</label>
            <select id={`${idPrefix}-scope`} value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="all">All topics</option>
              {COURSES[courseId].levels.map((level) => <option key={level.level} value={`L${level.level}`}>{`Level ${level.level}: ${level.title}`}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${idPrefix}-diff`}>Difficulty</label>
            <select id={`${idPrefix}-diff`} value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value) as 0 | Difficulty)}>
              <option value={0}>All difficulties</option>
              {([1, 2, 3] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${idPrefix}-n`}>Number of questions</label>
            <select id={`${idPrefix}-n`} value={count} onChange={(e) => setN(Number(e.target.value))}>
              {counts.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <p className="muted small">{pool} {name} questions are available for this selection. The match never uses questions from another course.</p>
          <p className="muted small">Most correct answers wins. If you tie, the faster player wins.</p>
        </>
      ) : (
        <>
          {choices.length > 0 && (
            <div className="field">
              <label htmlFor={`${idPrefix}-ex`}>Exercise</label>
              <select id={`${idPrefix}-ex`} value={ex} onChange={(e) => setExChoice(e.target.value)}>
                {choices.map((c) => <option key={c.ref} value={c.ref}>{c.label}</option>)}
              </select>
            </div>
          )}
          {!problem && <p className="muted small">Both of you write a {name} program that prints the expected output. It runs through the same online runner as the lessons. The first correct solution by time wins; a solution that works beats one that does not.</p>}
        </>
      )}
      {problem && <p className="ch-note bad" role="alert">{problem}</p>}
    </>
  );

  const picked: Picked | null = problem ? null : kind === 'quiz'
    ? { courseId, scope, ...(difficulty ? { difficulty: difficulty as Difficulty } : {}), n: count, ex: '', pool }
    : { courseId, scope: 'all', n: 1, ex, pool: 0 };
  return { fields, picked, problem };
}
