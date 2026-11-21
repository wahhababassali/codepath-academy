import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { firebase } from './firebase';
import { emptyProgress, type Attempt, type Progress } from './progress';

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
  completeTopic(topicId: string, at: number): Promise<void>;
  addAttempt(attempt: Attempt): Promise<void>;
  completeProject(projectId: string, at: number): Promise<void>;
  saveMeta(meta: Meta, displayName?: string): Promise<void>;
}

/* ---------------------------------------------------------------- local */

const PREFIX = 'cpa.progress.';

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
  async completeTopic(topicId: string, at: number): Promise<void> {
    const p = readLocal(this.key);
    p.completed[topicId] = p.completed[topicId] ?? at;
    writeLocal(this.key, p);
  }
  async addAttempt(attempt: Attempt): Promise<void> {
    const p = readLocal(this.key);
    p.attempts = [...p.attempts, attempt].slice(-200);
    writeLocal(this.key, p);
  }
  async completeProject(projectId: string, at: number): Promise<void> {
    const p = readLocal(this.key);
    p.projects[projectId] = p.projects[projectId] ?? at;
    writeLocal(this.key, p);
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
    const [userSnap, completedSnap, attemptsSnap, projectsSnap] = await Promise.all([
      getDoc(userRef),
      getDocs(collection(userRef, 'completed')),
      getDocs(collection(userRef, 'attempts')),
      getDocs(collection(userRef, 'projects')),
    ]);
    const p = emptyProgress();
    const u = userSnap.exists() ? userSnap.data() : {};
    p.lastTopicId = typeof u.lastTopicId === 'string' ? u.lastTopicId : undefined;
    p.activeDays = Array.isArray(u.activeDays) ? (u.activeDays as string[]) : [];
    p.achievements = (u.achievements as Record<string, number> | undefined) ?? {};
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

  async completeTopic(topicId: string, at: number): Promise<void> {
    const { db } = firebase();
    await setDoc(doc(db, 'users', this.uid, 'completed', topicId), { at });
  }

  async addAttempt(attempt: Attempt): Promise<void> {
    const { db } = firebase();
    await setDoc(doc(db, 'users', this.uid, 'attempts', attempt.id), attempt);
  }

  async completeProject(projectId: string, at: number): Promise<void> {
    const { db } = firebase();
    await setDoc(doc(db, 'users', this.uid, 'projects', projectId), { at });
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
    await setDoc(doc(db, 'users', this.uid), data, { merge: true });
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
