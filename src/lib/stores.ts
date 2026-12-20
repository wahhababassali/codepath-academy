import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, setDoc, type DocumentData, type DocumentReference } from 'firebase/firestore';
import { firebase } from './firebase';
import { dayKey, emptyProgress, type Attempt, type Progress } from './progress';

// A Store persists one learner's progress. LocalStore keeps it in this browser's localStorage;
// FirestoreStore keeps it in Cloud Firestore under users/{uid} (see firestore.rules).
// Both throw on failure so the UI can say that saving failed instead of pretending it worked.

export interface Meta {
  lastTopicId?: string;
  activeDays: string[];
  achievements: Record<string, number>;
}

export interface Store {
  load(): Promise<Progress>;
  completeTopic(topicId: string, at: number): Promise<number | null>;
  addAttempt(attempt: Attempt): Promise<number | null>;
  completeProject(projectId: string, at: number, topicId: string): Promise<number | null>;
  completeExercise(courseId: string, topicId: string, exerciseId: string, at: number): Promise<number | null>;
  saveMeta(meta: Meta, displayName?: string): Promise<void>;
}

/* ---------------------------------------------------------------- local */

const PREFIX = 'cpa.progress.';

async function firestoreOperation<T>(name: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (import.meta.env.DEV) {
      const code = (error as { code?: unknown })?.code;
      console.error(`[FirestoreStore] ${name} failed`, {
        code: typeof code === 'string' ? code : 'unknown',
      });
    }
    throw error;
  }
}

function readLocal(key: string): Progress {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return emptyProgress();
    const o = JSON.parse(raw) as Partial<Progress>;
    return {
      completed: o.completed ?? {},
      attempts: Array.isArray(o.attempts) ? o.attempts : [],
      projects: o.projects ?? {},
      lastTopicId: o.lastTopicId,
      activeDays: Array.isArray(o.activeDays) ? o.activeDays : [],
      achievements: o.achievements ?? {},
    };
  } catch {
    return emptyProgress();
  }
}

function writeLocal(key: string, p: Progress): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(p));
  } catch {
    throw new Error('This browser would not let the page save data. Check that site data is not blocked (private windows often block it).');
  }
}

export class LocalStore implements Store {
  constructor(private readonly key: string) {}
  async load(): Promise<Progress> {
    return readLocal(this.key);
  }
  async completeTopic(topicId: string, at: number): Promise<number | null> {
    const p = readLocal(this.key);
    p.completed[topicId] = p.completed[topicId] ?? at;
    writeLocal(this.key, p);
    return null;
  }
  async addAttempt(attempt: Attempt): Promise<number | null> {
    const p = readLocal(this.key);
    p.attempts = [...p.attempts, attempt].slice(-200);
    writeLocal(this.key, p);
    return null;
  }
  async completeProject(projectId: string, at: number, _topicId: string): Promise<number | null> {
    const p = readLocal(this.key);
    p.projects[projectId] = p.projects[projectId] ?? at;
    writeLocal(this.key, p);
    return null;
  }
  async completeExercise(): Promise<number | null> {
    return null;
  }
  async saveMeta(meta: Meta): Promise<void> {
    const p = readLocal(this.key);
    p.lastTopicId = meta.lastTopicId;
    p.activeDays = meta.activeDays;
    p.achievements = meta.achievements;
    writeLocal(this.key, p);
  }
}

/* ------------------------------------------------------------ Firestore */

export class FirestoreStore implements Store {
  constructor(private readonly uid: string) {}

  async load(): Promise<Progress> {
    const { db } = firebase();
    const userRef = doc(db, 'users', this.uid);
    const [userSnap, completedSnap, attemptsSnap, projectsSnap, streakSnap] = await Promise.all([
      firestoreOperation('load user profile', () => getDoc(userRef)),
      firestoreOperation('load completed lessons', () => getDocs(collection(userRef, 'completed'))),
      firestoreOperation('load quiz attempts', () => getDocs(collection(userRef, 'attempts'))),
      firestoreOperation('load completed projects', () => getDocs(collection(userRef, 'projects'))),
      firestoreOperation('load verified streak', () => getDoc(doc(userRef, 'streakState', 'current'))),
    ]);
    const p = emptyProgress();
    const u = userSnap.exists() ? userSnap.data() : {};
    p.lastTopicId = typeof u.lastTopicId === 'string' ? u.lastTopicId : undefined;
    p.activeDays = Array.isArray(u.activeDays) ? (u.activeDays as string[]) : [];
    p.achievements = (u.achievements as Record<string, number> | undefined) ?? {};
    p.streakCount = streakSnap.exists() && Number.isInteger(streakSnap.data().count)
      ? streakSnap.data().count as number
      : 0;
    p.streakLastDay = streakSnap.exists() && Number.isInteger(streakSnap.data().lastDay)
      ? streakSnap.data().lastDay as number
      : undefined;
    completedSnap.forEach((d) => {
      p.completed[d.id] = Number(d.data().at) || Date.now();
    });
    attemptsSnap.forEach((d) => p.attempts.push(d.data() as Attempt));
    p.attempts.sort((a, b) => a.at - b.at);
    projectsSnap.forEach((d) => {
      p.projects[d.id] = Number(d.data().at) || Date.now();
    });
    return p;
  }

  private async persistQualifyingActivity(
    operation: string,
    ref: DocumentReference,
    data: DocumentData,
    sourceType: 'lesson' | 'quiz' | 'project' | 'exercise',
    sourceId: string,
    at: number,
  ): Promise<number> {
    const { db } = firebase();
    const day = Date.parse(`${dayKey(at)}T00:00:00.000Z`);
    const dayRef = doc(db, 'users', this.uid, 'streakDays', String(day));
    const stateRef = doc(db, 'users', this.uid, 'streakState', 'current');
    return firestoreOperation(operation, () => runTransaction(db, async (transaction) => {
      const [daySnapshot, stateSnapshot] = await Promise.all([
        transaction.get(dayRef),
        transaction.get(stateRef),
      ]);
      transaction.set(ref, data);
      if (daySnapshot.exists()) {
        return stateSnapshot.exists() && Number.isInteger(stateSnapshot.data().count)
          ? stateSnapshot.data().count as number
          : 0;
      }

      const previous = stateSnapshot.exists() ? stateSnapshot.data() : undefined;
      const count = previous?.lastDay === day - 86_400_000 && Number.isInteger(previous.count)
        ? previous.count + 1
        : 1;
      transaction.set(dayRef, {
        day,
        sourceType,
        sourceId,
        at: serverTimestamp(),
      });
      transaction.set(stateRef, {
        count,
        lastDay: day,
        at: serverTimestamp(),
      });
      return count;
    }));
  }

  async completeTopic(topicId: string, at: number): Promise<number | null> {
    const { db } = firebase();
    return this.persistQualifyingActivity(
      'save completed lesson',
      doc(db, 'users', this.uid, 'completed', topicId),
      { at },
      'lesson',
      topicId,
      at,
    );
  }

  async addAttempt(attempt: Attempt): Promise<number | null> {
    const { db } = firebase();
    return this.persistQualifyingActivity(
      'save quiz attempt',
      doc(db, 'users', this.uid, 'attempts', attempt.id),
      {
        id: attempt.id,
        topicId: attempt.topicId,
        score: attempt.score,
        total: attempt.total,
        at: attempt.at,
        missed: attempt.missed,
        byKind: attempt.byKind,
      },
      'quiz',
      attempt.id,
      attempt.at,
    );
  }

  async completeProject(projectId: string, at: number, topicId: string): Promise<number | null> {
    const { db } = firebase();
    return this.persistQualifyingActivity(
      'save completed project',
      doc(db, 'users', this.uid, 'projects', projectId),
      { at, courseId: 'java', topicId },
      'project',
      projectId,
      at,
    );
  }

  async completeExercise(courseId: string, topicId: string, exerciseId: string, at: number): Promise<number | null> {
    const { db } = firebase();
    const completionId = `${courseId}-${topicId}-${exerciseId}`;
    return this.persistQualifyingActivity(
      'save completed exercise',
      doc(db, 'users', this.uid, 'exercises', completionId),
      { at, courseId, topicId, activityId: exerciseId },
      'exercise',
      completionId,
      at,
    );
  }

  async saveMeta(meta: Meta, displayName?: string): Promise<void> {
    const { db } = firebase();
    const data: Record<string, unknown> = {
      updatedAt: Date.now(),
      lastVisitedAt: Date.now(),
      activeDays: meta.activeDays,
      achievements: meta.achievements,
    };
    if (meta.lastTopicId) data.lastTopicId = meta.lastTopicId;
    if (displayName) data.displayName = displayName.slice(0, 60);
    await firestoreOperation('save progress summary', () => setDoc(doc(db, 'users', this.uid), data, { merge: true }));
  }
}

/* ------------------------------------------------- local-mode accounts */
// Local accounts exist so the app works without any server. They are NOT secure storage:
// anyone with access to this browser profile can read them. Real accounts use Firebase.

export interface LocalAccount {
  uid: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
}

const ACCOUNTS = 'cpa.accounts';
const SESSION = 'cpa.session';

function readAccounts(): LocalAccount[] {
  try {
    const v = JSON.parse(localStorage.getItem(ACCOUNTS) || '[]');
    return Array.isArray(v) ? (v as LocalAccount[]) : [];
  } catch {
    return [];
  }
}

async function hashPassword(salt: string, password: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('This browser cannot create local accounts (secure crypto is unavailable).');
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(n: number): string {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function localSignUp(name: string, email: string, password: string): Promise<LocalAccount> {
  const accounts = readAccounts();
  if (accounts.some((a) => a.email === email)) throw new Error('An account with this email already exists in this browser. Try signing in instead.');
  const salt = randomHex(16);
  const account: LocalAccount = { uid: 'local-' + randomHex(8), name, email, salt, hash: await hashPassword(salt, password) };
  try {
    localStorage.setItem(ACCOUNTS, JSON.stringify([...accounts, account]));
    localStorage.setItem(SESSION, account.uid);
  } catch {
    throw new Error('This browser would not let the page save your account. Check that site data is not blocked.');
  }
  return account;
}

export async function localSignIn(email: string, password: string): Promise<LocalAccount> {
  const account = readAccounts().find((a) => a.email === email);
  if (!account || (await hashPassword(account.salt, password)) !== account.hash) throw new Error('The email or password is not correct.');
  try {
    localStorage.setItem(SESSION, account.uid);
  } catch {
    /* session just will not survive a refresh */
  }
  return account;
}

export function localSession(): LocalAccount | null {
  try {
    const uid = localStorage.getItem(SESSION);
    return readAccounts().find((a) => a.uid === uid) ?? null;
  } catch {
    return null;
  }
}

export function localSignOut(): void {
  try {
    localStorage.removeItem(SESSION);
  } catch {
    /* nothing to clear */
  }
}
