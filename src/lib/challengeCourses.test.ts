import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALL_TOPICS } from '../content';
import {
  buildQuiz, challengeProblem, codeChallengeSupported, codeChoices, decide, decodeResult, decodeSpec, encodeResult, encodeSpec,
  findCode, questionPool, specTitle, type ChallengeResult, type ChallengeSpec, type Difficulty,
} from './challenge';
import { LANG, LANG_IDS } from './langs';
import type { Lang } from '../types';

const courseOf = (topicId: string) => (ALL_TOPICS.find((t) => t.id === topicId)?.language ?? 'java') as Lang;
const quizSpec = (courseId: Lang, over: Partial<ChallengeSpec> = {}): ChallengeSpec => {
  const scope = over.scope ?? 'all';
  return { v: 1, id: `m-${courseId}`, kind: 'quiz', courseId, host: 'Ada', seed: 4242, n: 10, scope, ex: '', pool: questionPool(scope, courseId, over.difficulty).length, at: 1, ...over };
};
const answer = (spec: ChallengeSpec, pick: 'right' | 'wrong') => {
  const { shown } = buildQuiz(spec);
  return shown.reduce((score, s) => score + ((pick === 'right' ? s.correct : (s.correct + 1) % s.options.length) === s.correct ? 1 : 0), 0);
};

describe.each(LANG_IDS)('quiz challenge: %s', (courseId) => {
  it('has a separate question bank organised by course, level, topic and difficulty', () => {
    const pool = questionPool('all', courseId);
    expect(pool.length).toBeGreaterThanOrEqual(100);
    for (const item of pool) {
      expect(courseOf(item.topicId)).toBe(courseId);
      expect([1, 2, 3]).toContain(item.question.difficulty);
    }
    const topics = ALL_TOPICS.filter((t) => (t.language ?? 'java') === courseId);
    expect(new Set(topics.map((t) => t.level)).size).toBeGreaterThanOrEqual(3);
  });

  it('creates a spec that carries the chosen course and survives encoding', () => {
    const spec = quizSpec(courseId);
    expect(decodeSpec(encodeSpec(spec))).toEqual(spec);
    expect(challengeProblem(spec)).toBeNull();
    expect(specTitle(spec)).toContain(LANG[courseId].name);
  });

  it('gives both players the same questions, options and order, all from this course', () => {
    const spec = quizSpec(courseId, { n: 15 });
    const copy = decodeSpec(encodeSpec(spec)) as ChallengeSpec;
    const a = buildQuiz(spec);
    const b = buildQuiz(copy);
    expect(a.shown.map((s) => s.question.id)).toEqual(b.shown.map((s) => s.question.id));
    expect(a.shown.map((s) => s.options)).toEqual(b.shown.map((s) => s.options));
    expect(a.topicIds).toEqual(b.topicIds);
    expect(a.shown).toHaveLength(15);
    for (const id of a.topicIds) expect(courseOf(id)).toBe(courseId);
  });

  it('marks answers correctly and scores them', () => {
    const spec = quizSpec(courseId, { n: 10 });
    const { shown } = buildQuiz(spec);
    for (const s of shown) expect(s.options[s.correct]).toBe(s.question.options[s.question.answer]);
    expect(answer(spec, 'right')).toBe(10);
  });

  it('filters by level and by difficulty without leaving the course', () => {
    const level = questionPool('L1', courseId);
    expect(level.length).toBeGreaterThan(0);
    for (const item of level) expect(ALL_TOPICS.find((t) => t.id === item.topicId)?.level).toBe(1);
    for (const d of [1, 2, 3] as Difficulty[]) {
      const hard = questionPool('all', courseId, d);
      for (const item of hard) { expect(item.question.difficulty).toBe(d); expect(courseOf(item.topicId)).toBe(courseId); }
    }
  });

  it('records results against the right course', () => {
    const result: ChallengeResult = { cid: 'x', name: 'Ada', score: 7, total: 10, ms: 5000, kind: 'quiz', courseId };
    expect(decodeResult(encodeResult(result))?.courseId).toBe(courseId);
  });

  it('never silently falls back to Java when the bank is too small or empty', () => {
    const empty = quizSpec(courseId, { scope: 'no-such-topic', pool: 0 });
    expect(challengeProblem(empty)).toMatch(/no .* questions|cannot be played/i);
    expect(buildQuiz(empty).shown).toEqual([]);
    const tooMany = quizSpec(courseId, { n: 30, scope: ALL_TOPICS.find((t) => (t.language ?? 'java') === courseId)!.id });
    expect(challengeProblem(tooMany)).toMatch(/needs 30/);
    const stale = quizSpec(courseId, { pool: 1 });
    expect(challengeProblem(stale)).toMatch(/different version/);
  });
});

describe('code challenges per course', () => {
  it('MySQL is quiz-only: no execution engine means no code exercises are offered', () => {
    expect(codeChallengeSupported('mysql')).toBe(false);
    expect(codeChoices('mysql')).toEqual([]);
    const spec: ChallengeSpec = { v: 1, id: 'sql', kind: 'code', courseId: 'mysql', host: 'Ada', seed: 1, n: 1, scope: 'all', ex: 'mysql1-t2/mysql1-t2-x1', pool: 0, at: 1 };
    expect(challengeProblem(spec)).toMatch(/quiz-only/);
  });

  it.each(LANG_IDS.filter((id) => id !== 'mysql'))('%s offers only its own exercises, with a fixed expected output', (courseId) => {
    const choices = codeChoices(courseId);
    expect(choices.length).toBeGreaterThanOrEqual(8);
    for (const c of choices) {
      expect(c.courseId).toBe(courseId);
      expect(courseOf(c.topicId)).toBe(courseId);
      expect(c.exercise.expectedOutput.trim().length).toBeGreaterThan(0);
      expect(c.exercise.stdin).toBeFalsy();
    }
    const first = choices[0];
    const spec: ChallengeSpec = { v: 1, id: `c-${courseId}`, kind: 'code', courseId, host: 'Ada', seed: 1, n: 1, scope: 'all', ex: first.ref, pool: 0, at: 1 };
    expect(challengeProblem(spec)).toBeNull();
    expect(findCode(first.ref)?.courseId).toBe(courseId);
    expect(specTitle(spec)).toContain(LANG[courseId].name);
    expect(decodeSpec(encodeSpec(spec))).toEqual(spec);
  });

  it('refuses an exercise that belongs to a different course instead of switching course', () => {
    const python = codeChoices('python')[0];
    const spec: ChallengeSpec = { v: 1, id: 'mix', kind: 'code', courseId: 'java', host: 'Ada', seed: 1, n: 1, scope: 'all', ex: python.ref, pool: 0, at: 1 };
    expect(challengeProblem(spec)).toMatch(/belongs to Python/);
  });

  it('keeps existing Java challenge codes working', () => {
    const legacy = { v: 1, id: 'old', kind: 'quiz', host: 'Ada', seed: 9, n: 10, scope: 'all', ex: '', pool: questionPool('all').length, at: 1 };
    const code = `CP1-${btoa(JSON.stringify(legacy)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    const spec = decodeSpec(code);
    expect(spec?.courseId).toBe('java');
    expect(challengeProblem(spec as ChallengeSpec)).toBeNull();
  });

  it('decides winners the same way in every course', () => {
    const fast: ChallengeResult = { cid: 'a', name: 'A', score: 8, total: 10, ms: 1000, kind: 'quiz', courseId: 'go' };
    const slow: ChallengeResult = { ...fast, name: 'B', ms: 2000 };
    expect(decide(fast, slow)).toBe('mine');
    expect(decide({ ...fast, score: 5 }, slow)).toBe('theirs');
  });
});

describe('MySQL exercises are not run on SQLite', () => {
  it('records why: most solutions use MySQL-only syntax and the expected output is a sentence, not a result', async () => {
    // @ts-expect-error sql.js ships no type declarations; used only by this test
    const initSqlJs = (await import('sql.js')).default as (c: unknown) => Promise<{ Database: new () => { exec(sql: string): void } }>;
    const SQL = await initSqlJs({ wasmBinary: readFileSync('node_modules/sql.js/dist/sql-wasm.wasm') as unknown as ArrayBuffer });
    const exercises = ALL_TOPICS.filter((t) => t.language === 'mysql').flatMap((t) => t.exercises);
    expect(exercises).toHaveLength(18);
    let runs = 0;
    for (const e of exercises) {
      const db = new SQL.Database();
      try { db.exec(e.solution); runs += 1; } catch { /* MySQL-only syntax, or tables the exercise assumes exist */ }
      expect(e.expectedOutput).toMatch(/^[A-Z]/); // a description such as "One count row per course."
    }
    // Only a small minority run at all and none can be checked against a real result, so MySQL stays quiz-only.
    expect(runs).toBeLessThanOrEqual(3);
  });
});

describe('only winnable exercises are offered', () => {
  it.each(['cpp', 'go', 'python', 'javascript'] as const)('%s offers exactly the exercises whose solution passed on the real toolchain', async (course) => {
    const verified = (await import('../content/verifiedExercises.json')).default as Record<string, string[]>;
    expect(codeChoices(course).map((c) => c.ref).sort()).toEqual([...verified[course]].sort());
  });
  it('never offers exercises that read keyboard input, files or tests', () => {
    for (const course of ['java', 'csharp', 'kotlin'] as const) {
      for (const c of codeChoices(course)) expect(c.exercise.solution).not.toMatch(/Scanner|System\.in|readLine|Console\.Read|File/);
    }
    expect(codeChoices('csharp').length).toBeGreaterThan(0);
  });
});
