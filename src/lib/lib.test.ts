import { describe, expect, it } from 'vitest';
import { mulberry32, present, shuffle, summarize, weakAreas } from './quiz';
import { interpretResult, normalizeOutput, pickCompiler, prepareForWandbox } from './runner';
import { currentStreak, dayKey, withActiveDay, emptyProgress, averagePercent } from './progress';
import { search } from './search';
import { newlyEarned } from './achievements';
import { ALL_GLOSSARY, ALL_TOPICS, GLOSSARY, PROJECTS, TOPICS } from '../content';
import { OUTLINE } from '../content/curriculum';
import { validateSignUp } from './auth';

describe('quiz scoring and shuffling', () => {
  it('keeps the correct answer after shuffling, for every question in the curriculum', () => {
    const rng = mulberry32(42);
    for (const t of ALL_TOPICS) {
      for (const q of t.quiz) {
        const shown = present(q, rng);
        expect(shown.options[shown.correct]).toBe(q.options[q.answer]);
        expect([...shown.options].sort()).toEqual([...q.options].sort());
      }
    }
  });

  it('shuffle is deterministic for a seed and keeps every item', () => {
    const a = shuffle([1, 2, 3, 4, 5, 6], mulberry32(7));
    const b = shuffle([1, 2, 3, 4, 5, 6], mulberry32(7));
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('scores an attempt and reports weak areas', () => {
    const qs = TOPICS[0].quiz.slice(0, 4);
    const answers = qs.map((q, i) => ({ questionId: q.id, chosen: 0, correct: i < 3 }));
    const s = summarize(qs, answers);
    expect(s.score).toBe(3);
    expect(s.total).toBe(4);
    expect(s.percent).toBe(75);
    expect(s.missed).toEqual([qs[3].id]);
    const weak = weakAreas({ concept: [1, 4], debug: [3, 3] });
    expect(weak.map((w) => w.kind)).toEqual(['concept']);
  });
});

describe('content', () => {
  it('has unique question ids, valid answer keys and four options in every topic', () => {
    for (const t of TOPICS) {
      const ids = new Set<string>();
      for (const q of t.quiz) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.options).toHaveLength(4);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(3);
      }
      expect(OUTLINE[t.id]).toBeTruthy();
    }
  });
});

describe('Java runner result handling', () => {
  it('reports a compile error when the compiler printed errors and nothing ran', () => {
    const r = interpretResult({ status: '1', compiler_error: 'prog.java:3: error: \';\' expected' }, 'openjdk-jdk-21+35');
    expect(r.kind).toBe('compile-error');
  });
  it('reports a runtime error with the program output so far', () => {
    const r = interpretResult({ status: '1', program_output: 'before\n', program_error: 'Exception in thread "main"' }, 'x');
    expect(r.kind).toBe('runtime-error');
    if (r.kind === 'runtime-error') expect(r.stdout).toBe('before\n');
  });
  it('reports success with output', () => {
    const r = interpretResult({ status: '0', program_output: 'Hello\n' }, 'x');
    expect(r).toEqual({ kind: 'ok', stdout: 'Hello\n', stderr: '', compiler: 'x' });
  });
  it('picks the newest released OpenJDK and ignores head builds and other languages', () => {
    const name = pickCompiler([
      { name: 'openjdk-jdk-17+35', language: 'Java' },
      { name: 'openjdk-jdk-21+35', language: 'Java' },
      { name: 'openjdk-head', language: 'Java' },
      { name: 'gcc-13', language: 'C++' },
    ]);
    expect(name).toBe('openjdk-jdk-21+35');
    expect(pickCompiler([{ name: 'gcc-13', language: 'C++' }])).toBeNull();
  });
  it('drops public from top-level classes only, keeping line numbers', () => {
    const src = 'public class Main {\n    public static void main(String[] a) {}\n    public static class Inner {}\n}\npublic final class Helper {}\npublic interface I {}';
    const out = prepareForWandbox(src);
    expect(out).toBe('class Main {\n    public static void main(String[] a) {}\n    public static class Inner {}\n}\nfinal class Helper {}\ninterface I {}');
    expect(out.split('\n')).toHaveLength(src.split('\n').length);
  });
  it('compares output ignoring trailing spaces and blank edges', () => {
    expect(normalizeOutput('a  \r\nb\n\n')).toBe('a\nb');
  });
});

describe('progress, streaks and achievements', () => {
  const noon = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d, 12);
  it('counts consecutive active days ending today or yesterday', () => {
    const days = ['2026-03-01', '2026-03-02', '2026-03-03'];
    expect(currentStreak(days, noon(2026, 3, 3))).toBe(3);
    expect(currentStreak(days, noon(2026, 3, 4))).toBe(3);
    expect(currentStreak(days, noon(2026, 3, 6))).toBe(0);
  });
  it('adds a day once and keeps the list sorted', () => {
    const t = noon(2026, 3, 2);
    expect(withActiveDay(['2026-03-03', '2026-03-01'], t)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
    expect(withActiveDay(['2026-03-02'], t)).toEqual(['2026-03-02']);
    expect(dayKey(t)).toBe('2026-03-02');
  });
  it('awards achievements from progress', () => {
    const p = emptyProgress();
    expect(newlyEarned(p)).toEqual([]);
    p.completed['l1-t1'] = 1;
    p.attempts.push({ id: 'a', topicId: 'l1-t1', score: 20, total: 20, at: 1, missed: [], byKind: {} });
    expect(newlyEarned(p).sort()).toEqual(['first-lesson', 'first-quiz', 'perfect-score']);
    expect(averagePercent(p)).toBe(100);
  });
});

describe('search', () => {
  it('finds lessons, glossary terms and projects, and returns nothing for gibberish', () => {
    const hits = search('println', TOPICS, GLOSSARY, PROJECTS);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.kind === 'glossary')).toBe(true);
    expect(search('zzzzqqqq', TOPICS, GLOSSARY, PROJECTS)).toEqual([]);
    expect(search('   ', TOPICS, GLOSSARY, PROJECTS)).toEqual([]);
  });
  it('ranks an exact lesson title match first', () => {
    const t = TOPICS.find((x) => x.id === 'l1-t6');
    if (t) expect(search('Arrays and Strings', TOPICS, GLOSSARY, PROJECTS)[0].to).toBe('/lesson/l1-t6');
  });
  it('searches lessons and glossary terms in the added course collections', () => {
    const hits = search('goroutine', ALL_TOPICS, ALL_GLOSSARY, PROJECTS);
    expect(hits.some((hit) => hit.to === '/lesson/go3-t1')).toBe(true);
    expect(hits.some((hit) => hit.to.startsWith('/glossary?course=go&'))).toBe(true);
  });
});

describe('account validation', () => {
  it('rejects bad input with a clear message', () => {
    expect(validateSignUp('A', 'a@b.co', 'password1')).toMatch(/name/i);
    expect(validateSignUp('Ada', 'not-an-email', 'password1')).toMatch(/email/i);
    expect(validateSignUp('Ada', 'ada@example.com', 'short')).toMatch(/password/i);
    expect(validateSignUp('Ada', 'ada@example.com', 'longenough')).toBeNull();
  });
});
