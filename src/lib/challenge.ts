import VERIFIED from '../content/verifiedExercises.json';
import { ALL_TOPICS } from '../content';
import { COURSES, outlineTitle } from '../content/courses';
import { LANG, LANG_IDS } from './langs';
import type { Exercise, Lang, Question } from '../types';
import { mulberry32, present, shuffle, type ShownQuestion } from './quiz';

export type ChallengeKind = 'quiz' | 'code';
export type Difficulty = 1 | 2 | 3;

/** Courses that can run learner code in a challenge. MySQL is quiz-only: this site has no genuine MySQL engine. */
export const CODE_CHALLENGE_COURSES: Lang[] = LANG_IDS.filter((id) => id !== 'mysql');
export const codeChallengeSupported = (courseId: Lang): boolean => CODE_CHALLENGE_COURSES.includes(courseId);
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export interface ChallengeSpec {
  v: 1;
  id: string;
  kind: ChallengeKind;
  /** Existing v1 links without this field are treated as Java challenges. */
  courseId?: Lang;
  host: string;
  seed: number;
  /** Quiz: how many questions. */
  n: number;
  /** Quiz: "all", "L1".."L6" or a topic id, within courseId. */
  scope: string;
  /** Quiz: only questions of this difficulty (1 easy, 2 medium, 3 hard). Left out when every difficulty is used. */
  difficulty?: Difficulty;
  /** Code: "topicId/exerciseId". */
  ex: string;
  /** Size of the question pool when the challenge was made, to catch a different version of the site. */
  pool: number;
  at: number;
}

export interface ChallengeResult {
  cid: string;
  name: string;
  score: number;
  total: number;
  ms: number;
  kind: ChallengeKind;
  /** The course the match was played in. Older result codes have none and mean Java. */
  courseId?: Lang;
}

export interface ChallengeEntry {
  spec: ChallengeSpec;
  role: 'host' | 'guest';
  mine?: ChallengeResult;
  theirs?: ChallengeResult;
}

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export const encodeSpec = (s: ChallengeSpec) => `CP1-${b64(JSON.stringify(s))}`;
export const encodeResult = (r: ChallengeResult) => `CR1-${b64(JSON.stringify(r))}`;

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function decodeSpec(text: string): ChallengeSpec | null {
  try {
    const raw = extract(text, 'CP1-', 'c');
    if (!raw) return null;
    const o = JSON.parse(unb64(raw.slice(4))) as Partial<ChallengeSpec>;
    if (o.v !== 1 || !isStr(o.id) || !isStr(o.host) || !isNum(o.seed) || !isNum(o.n) || !isStr(o.scope) || !isStr(o.ex) || !isNum(o.pool) || !isNum(o.at)) return null;
    if (o.kind !== 'quiz' && o.kind !== 'code') return null;
    if (o.id.length > 40 || o.host.length > 40 || o.n < 1 || o.n > 30) return null;
    const courseId = o.courseId ?? 'java';
    if (!LANG_IDS.includes(courseId as Lang)) return null;
    if (o.difficulty !== undefined && o.difficulty !== 1 && o.difficulty !== 2 && o.difficulty !== 3) return null;
    return { ...o, courseId } as ChallengeSpec;
  } catch {
    return null;
  }
}

export function decodeResult(text: string): ChallengeResult | null {
  try {
    const raw = extract(text, 'CR1-', 'r');
    if (!raw) return null;
    const o = JSON.parse(unb64(raw.slice(4))) as Partial<ChallengeResult>;
    if (!isStr(o.cid) || !isStr(o.name) || !isNum(o.score) || !isNum(o.total) || !isNum(o.ms)) return null;
    if (o.kind !== 'quiz' && o.kind !== 'code') return null;
    if (o.name.length > 40 || o.score < 0 || o.score > o.total || o.total > 60 || o.ms < 0) return null;
    if (o.courseId !== undefined && !LANG_IDS.includes(o.courseId)) return null;
    return o as ChallengeResult;
  } catch {
    return null;
  }
}

/** Accepts a bare code, or a whole link that contains it. */
function extract(text: string, prefix: string, param: string): string | null {
  const t = text.trim();
  const m = t.match(new RegExp(`(?:[?&]${param}=)?(${prefix}[A-Za-z0-9_-]+)`));
  return m ? m[1] : null;
}

export const newChallengeId = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID().replace(/-/g, '')
  : `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

// ---- question and exercise selection (identical on every device with the same content) ----

export interface PoolItem { topicId: string; question: Question }

export function questionPool(scope: string, courseId: Lang = 'java', difficulty?: Difficulty): PoolItem[] {
  const items = ALL_TOPICS.filter((topic) =>
    (topic.language ?? 'java') === courseId && (scope === 'all' || topic.id === scope || scope === `L${topic.level}`),
  )
    .flatMap((t) => t.quiz.filter((q) => !difficulty || q.difficulty === difficulty).map((q) => ({ topicId: t.id, question: q })));
  return items.sort((a, b) => {
    const left = `${a.topicId}:${a.question.id}`;
    const right = `${b.topicId}:${b.question.id}`;
    return left < right ? -1 : left > right ? 1 : 0;
  });
}

export function questionCountOptions(poolSize: number): number[] {
  if (!Number.isSafeInteger(poolSize) || poolSize < 1) return [];
  const presets = [5, 10, 15, 20].filter((count) => count <= poolSize);
  return presets.length ? presets : [poolSize];
}

export function buildQuiz(spec: ChallengeSpec): { shown: ShownQuestion[]; topicIds: string[] } {
  const pool = questionPool(spec.scope, spec.courseId ?? 'java', spec.difficulty);
  const picks = shuffle(pool, mulberry32(spec.seed)).slice(0, spec.n);
  return {
    shown: picks.map((p, i) => present(p.question, mulberry32(spec.seed * 31 + i * 7919 + 1))),
    topicIds: picks.map((p) => p.topicId),
  };
}

export function compatibleChallengeSpec(spec: ChallengeSpec): boolean {
  return challengeProblem(spec) === null;
}

/**
 * Why a challenge cannot be played, in plain words, or null when it can.
 * Nothing here ever swaps in another course: a missing course bank is reported, not replaced.
 */
export function challengeProblem(spec: ChallengeSpec): string | null {
  const courseId = spec.courseId ?? 'java';
  const course = LANG[courseId].name;
  if (spec.kind === 'quiz') {
    const available = questionPool(spec.scope, courseId, spec.difficulty).length;
    if (available === 0) return `There are no ${course} questions for this selection, so this match cannot be played. It will not use questions from another course.`;
    if (spec.n > available) return `This match needs ${spec.n} ${course} questions but this version of the site has only ${available} for that selection.`;
    if (available !== spec.pool) return `This match was made with a different version of the ${course} questions, so both players would not see the same ones. Ask for a new link.`;
    return null;
  }
  if (!codeChallengeSupported(courseId)) return `${course} challenges are quiz-only: this site has no genuine ${course} execution engine.`;
  const found = findCode(spec.ex);
  if (!found) return `This ${course} exercise is not available in this version of the site.`;
  if (found.courseId !== courseId) return `This exercise belongs to ${LANG[found.courseId].name}, not ${course}, so the match cannot be played.`;
  return null;
}

export interface CodeChoice { ref: string; topicId: string; courseId: Lang; exercise: Exercise; label: string }

const ENTRY = /static\s+void\s+Main\s*\(|fun\s+main\s*\(|public\s+static\s+void\s+main\s*\(/;
const NEEDS_OUTSIDE = /Scanner|System\.in|readLine|Console\.Read|Files?\.|File\(|FileReader|InputStream|@Test|testing/;
const selfContained = (solution: string) => (ENTRY.test(solution) || /Console\.Write/.test(solution)) && !NEEDS_OUTSIDE.test(solution);

/**
 * Code exercises that can be used as a challenge in one course. Only exercises with a fixed expected output
 * and no keyboard input qualify. MySQL has none: its exercises are described in words and need a MySQL server.
 */
export function codeChoices(courseId: Lang = 'java'): CodeChoice[] {
  if (!codeChallengeSupported(courseId)) return [];
  const verified = (VERIFIED as Record<string, string[] | undefined>)[courseId];
  return ALL_TOPICS.filter((t) => (t.language ?? 'java') === courseId).flatMap((t) =>
    t.exercises
      .filter((e) => !e.stdin && e.expectedOutput.trim().length > 0)
      // Courses whose solutions were run on a real toolchain (scripts/validate-exercises.ts) offer only those that passed.
      // Others (Java, C#, Kotlin) cannot be run in this build environment; they only offer programs with an entry point
      // that need no keyboard input, files or test framework.
      .filter((e) => (verified ? verified.includes(`${t.id}/${e.id}`) : selfContained(e.solution)))
      .map((e) => ({ ref: `${t.id}/${e.id}`, topicId: t.id, courseId, exercise: e, label: `L${t.level}.${t.order} ${e.title}` })),
  );
}

/** Finds an exercise by its reference in any course that supports code challenges. */
export const findCode = (ref: string): CodeChoice | undefined => {
  const topicId = ref.split('/')[0];
  const topic = ALL_TOPICS.find((t) => t.id === topicId);
  return topic ? codeChoices(topic.language ?? 'java').find((c) => c.ref === ref) : undefined;
};

export function scopeLabel(scope: string, courseId: Lang = 'java'): string {
  if (scope === 'all') return 'All topics';
  const lv = /^L(\d)$/.exec(scope);
  if (lv) return `Level ${lv[1]}: ${COURSES[courseId].levels[Number(lv[1]) - 1]?.title ?? ''}`;
  return outlineTitle(scope) ?? scope;
}

export function specTitle(spec: ChallengeSpec): string {
  const courseId = spec.courseId ?? 'java';
  const level = spec.difficulty ? ` · ${DIFFICULTY_LABEL[spec.difficulty]}` : '';
  if (spec.kind === 'quiz') return `${spec.n}-question ${LANG[courseId].name} quiz race · ${scopeLabel(spec.scope, courseId)}${level}`;
  return `${LANG[courseId].name} code challenge · ${findCode(spec.ex)?.label ?? spec.ex}`;
}

// ---- who won ----

export type Verdict = 'mine' | 'theirs' | 'tie';

export function decide(mine: ChallengeResult, theirs: ChallengeResult): Verdict {
  if (mine.score !== theirs.score) return mine.score > theirs.score ? 'mine' : 'theirs';
  // equal score: for a code challenge two failures are a tie; otherwise the faster player wins
  if (mine.kind === 'code' && mine.score === 0) return 'tie';
  if (mine.ms === theirs.ms) return 'tie';
  return mine.ms < theirs.ms ? 'mine' : 'theirs';
}

export const formatMs = (ms: number): string => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---- storage on this device ----

const KEY = 'cpa.challenges.v1';

export function loadChallenges(): ChallengeEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as ChallengeEntry[]) : [];
    return Array.isArray(list) ? list.filter((e) => e && e.spec && isStr(e.spec.id)) : [];
  } catch {
    return [];
  }
}

export function saveChallenges(list: ChallengeEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* storage can be blocked; the challenge still works for this session */
  }
}

export function challengeRecord(list: ChallengeEntry[]): { played: number; won: number; lost: number; tied: number } {
  let won = 0;
  let lost = 0;
  let tied = 0;
  for (const e of list) {
    if (!e.mine || !e.theirs) continue;
    const v = decide(e.mine, e.theirs);
    if (v === 'mine') won += 1;
    else if (v === 'theirs') lost += 1;
    else tied += 1;
  }
  return { played: list.filter((e) => e.mine).length, won, lost, tied };
}
