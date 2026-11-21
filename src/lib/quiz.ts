import type { Question, QuestionKind } from '../types';

export interface ShownQuestion {
  question: Question;
  /** Options in the order shown on screen. */
  options: string[];
  /** Index in `options` of the correct answer. */
  correct: number;
}

/** Deterministic PRNG so a test can reproduce a shuffle. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffle the options of a question and remember where the right one went. */
export function present(question: Question, rng: () => number): ShownQuestion {
  const order = shuffle([0, 1, 2, 3], rng);
  return {
    question,
    options: order.map((i) => question.options[i]),
    correct: order.indexOf(question.answer),
  };
}

export interface AnswerRecord {
  questionId: string;
  chosen: number; // index in the shown options, -1 when skipped
  correct: boolean;
}

export interface AttemptSummary {
  score: number;
  total: number;
  percent: number;
  missed: string[];
  byKind: Partial<Record<QuestionKind, [number, number]>>; // kind -> [right, asked]
}

export function summarize(questions: Question[], answers: AnswerRecord[]): AttemptSummary {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const byKind: AttemptSummary['byKind'] = {};
  const missed: string[] = [];
  let score = 0;
  for (const a of answers) {
    const q = byId.get(a.questionId);
    if (!q) continue;
    const cur = byKind[q.kind] ?? [0, 0];
    cur[1] += 1;
    if (a.correct) {
      score += 1;
      cur[0] += 1;
    } else {
      missed.push(q.id);
    }
    byKind[q.kind] = cur;
  }
  const total = answers.length;
  return { score, total, percent: total ? Math.round((100 * score) / total) : 0, missed, byKind };
}

export const KIND_LABEL: Record<QuestionKind, string> = {
  concept: 'Concepts',
  trace: 'Tracing code',
  output: 'Predicting output',
  debug: 'Finding bugs',
  practical: 'Practical choices',
};

/** Areas where the learner scored under 70%, weakest first. */
export function weakAreas(byKind: AttemptSummary['byKind']): { kind: QuestionKind; right: number; asked: number }[] {
  return (Object.entries(byKind) as [QuestionKind, [number, number]][])
    .filter(([, [right, asked]]) => asked > 0 && right / asked < 0.7)
    .map(([kind, [right, asked]]) => ({ kind, right, asked }))
    .sort((a, b) => a.right / a.asked - b.right / b.asked);
}
