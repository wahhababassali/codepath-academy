// A tiny storage interface so the server logic can run against Firestore (Admin SDK) in production
// and against an in-memory fake in tests.
export type Data = Record<string, unknown>;
export const SERVER_TIME = { __serverTime: true } as const;

export interface Tx {
  get(path: string): Promise<Data | undefined>;
  /** Fails the whole transaction if the document already exists. */
  create(path: string, data: Data): void;
  set(path: string, data: Data): void;
}
export interface Store {
  /** Firestore rule: every get() must come before the first create()/set(). */
  run<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}
export interface Identity { uid: string; emailVerified: boolean; /** true only when the token carries the custom claim owner === true */ owner?: boolean }
export type VerifyToken = (idToken: string) => Promise<Identity | null>;
export interface ServerDeps { store: Store; verify: VerifyToken; now: () => number }

export interface LimitWindow { name: string; ms: number; max: number }

/** Pure check: given the stored counters, may another request happen now? Returns the counters to store. */
export function checkLimits(stored: Data | undefined, windows: LimitWindow[], now: number): { allowed: boolean; next: Data } {
  const next: Data = {};
  let allowed = true;
  for (const w of windows) {
    const startKey = `${w.name}Start`;
    const countKey = `${w.name}Count`;
    const start = typeof stored?.[startKey] === 'number' ? stored[startKey] as number : 0;
    const count = typeof stored?.[countKey] === 'number' ? stored[countKey] as number : 0;
    const fresh = now - start >= w.ms || start > now;
    const used = fresh ? 0 : count;
    if (used >= w.max) allowed = false;
    next[startKey] = fresh ? now : start;
    next[countKey] = used + 1;
  }
  return { allowed, next };
}
