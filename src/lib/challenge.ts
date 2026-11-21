import { TOPICS } from '../content';
import { LEVELS, OUTLINE } from '../content/curriculum';
import type { Exercise, Question } from '../types';
import { mulberry32, present, shuffle, type ShownQuestion } from './quiz';

export type ChallengeKind = 'quiz' | 'code';

export interface ChallengeSpec {
  v: 1;
  id: string;
  kind: ChallengeKind;
  host: string;
  seed: number;
  /** Quiz: how many questions. */
  n: number;
  /** Quiz: "all", "L1".."L6" or a topic id. */
  scope: string;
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
    return o as ChallengeSpec;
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

export function questionPool(scope: string): PoolItem[] {
  const items = TOPICS.filter((t) => scope === 'all' || t.id === scope || scope === `L${t.level}`)
    .flatMap((t) => t.quiz.map((q) => ({ topicId: t.id, question: q })));
  return items.sort((a, b) => `${a.topicId}:${a.question.id}`.localeCompare(`${b.topicId}:${b.question.id}`));
}

export function buildQuiz(spec: ChallengeSpec): { shown: ShownQuestion[]; topicIds: string[] } {
  const pool = questionPool(spec.scope);
  const picks = shuffle(pool, mulberry32(spec.seed)).slice(0, spec.n);
  return {
    shown: picks.map((p, i) => present(p.question, mulberry32(spec.seed * 31 + i * 7919 + 1))),
    topicIds: picks.map((p) => p.topicId),
  };
}

export interface CodeChoice { ref: string; topicId: string; exercise: Exercise; label: string }

export function codeChoices(): CodeChoice[] {
  return TOPICS.flatMap((t) =>
    t.exercises
      .filter((e) => !e.stdin && e.expectedOutput.trim().length > 0)
      .map((e) => ({ ref: `${t.id}/${e.id}`, topicId: t.id, exercise: e, label: `L${t.level}.${t.order} ${e.title}` })),
  );
}

export const findCode = (ref: string): CodeChoice | undefined => codeChoices().find((c) => c.ref === ref);

export function scopeLabel(scope: string): string {
  if (scope === 'all') return 'All topics';
  const lv = /^L(\d)$/.exec(scope);
  if (lv) return `Level ${lv[1]}: ${LEVELS[Number(lv[1]) - 1]?.title ?? ''}`;
  return OUTLINE[scope] ?? scope;
}

export function specTitle(spec: ChallengeSpec): string {
  if (spec.kind === 'quiz') return `${spec.n}-question quiz race · ${scopeLabel(spec.scope)}`;
  return `Code challenge · ${findCode(spec.ex)?.label ?? spec.ex}`;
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
