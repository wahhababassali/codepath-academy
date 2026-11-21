import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GithubAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut, updateProfile } from 'firebase/auth';
import { firebase, friendlyAuthError, modeInfo, type ModeInfo } from './firebase';
import { FirestoreStore, LocalStore, localSession, localSignIn, localSignOut, type Store } from './stores';
import { emptyProgress, withActiveDay, type Attempt, type Progress } from './progress';
import { newlyEarned } from './achievements';

export interface User {
  uid: string;
  name: string;
  email: string;
}

interface AppState {
  status: 'loading' | 'ready';
  /** False until we know whether someone is signed in (matters for cloud sign-in, which answers asynchronously). */
  authReady: boolean;
  user: User | null;
  progress: Progress;
  mode: ModeInfo;
  /** A message when the last attempt to save progress failed. */
  saveError: string | null;
  /** Achievement ids earned by the most recent action. */
  justEarned: string[];
  dismissEarned: () => void;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<'signed-in' | 'verification-required'>;
  signInWithGoogle: () => Promise<void>;
  signInWithGitHub: () => Promise<void>;
  resendVerification: (email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  completeTopic: (topicId: string) => void;
  recordAttempt: (a: Attempt) => void;
  completeProject: (projectId: string) => void;
  visitTopic: (topicId: string) => void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}

function storeFor(user: User | null): Store {
  if (user && modeInfo.mode === 'firebase') return new FirestoreStore(user.uid);
  return new LocalStore(user ? user.uid : 'guest');
}

export function validateSignUp(name: string, email: string, password: string): string | null {
  if (name.trim().length < 2) return 'Enter your name (at least 2 characters).';
  if (name.trim().length > 60) return 'Your name is too long (60 characters at most).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return 'Enter a valid email address, like name@example.com.';
  if (password.length < 8) return 'Choose a password with at least 8 characters.';
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress());
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justEarned, setJustEarned] = useState<string[]>([]);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const userRef = useRef(user);
  userRef.current = user;

  const reportError = useCallback((e: unknown) => {
    const code = (e as { code?: string })?.code ?? '';
    setSaveError(code ? friendlyAuthError(code) : (e as Error)?.message || 'Your progress could not be saved.');
  }, []);

  // Decide who is signed in, once, and keep it in sync afterwards.
  useEffect(() => {
    if (modeInfo.mode === 'firebase') {
      const { auth } = firebase();
      return onAuthStateChanged(auth, (u) => {
        setUser(u?.emailVerified ? { uid: u.uid, name: u.displayName || (u.email ?? 'Learner').split('@')[0], email: u.email ?? '' } : null);
        setAuthReady(true);
      }, () => { setUser(null); setAuthReady(true); });
    }
    const s = localSession();
    setUser(s ? { uid: s.uid, name: s.name, email: s.email } : null);
    setAuthReady(true);
    return undefined;
  }, []);

  // Load progress whenever the user (or guest) changes.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    storeFor(user)
      .load()
      .then((p) => {
        if (cancelled) return;
        setProgress(p);
        setSaveError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setProgress(emptyProgress());
        reportError(e);
      })
      .finally(() => {
        if (!cancelled) setStatus('ready');
      });
    return () => {
      cancelled = true;
    };
  }, [user, reportError]);

  /** Apply a change: update the screen, persist it, award achievements, and report failures honestly. */
  const apply = useCallback(
    (change: (p: Progress, at: number) => Progress, persist: (s: Store, at: number) => Promise<void>) => {
      const at = Date.now();
      const store = storeFor(userRef.current);
      let next = change(progressRef.current, at);
      next = { ...next, activeDays: withActiveDay(next.activeDays, at) };
      const earned = newlyEarned(next);
      if (earned.length) next = { ...next, achievements: { ...next.achievements, ...Object.fromEntries(earned.map((id) => [id, at])) } };
      progressRef.current = next;
      setProgress(next);
      if (earned.length) setJustEarned(earned);
      persist(store, at)
        .then(() => store.saveMeta({ lastTopicId: next.lastTopicId, activeDays: next.activeDays, achievements: next.achievements }))
        .then(() => setSaveError(null))
        .catch(reportError);
    },
    [reportError],
  );

  const value = useMemo<AppState>(
    () => ({
      status,
      authReady,
      user,
      progress,
      mode: modeInfo,
      saveError,
      justEarned,
      dismissEarned: () => setJustEarned([]),

      async signUp(name, email, password) {
        const problem = validateSignUp(name, email, password);
        if (problem) throw new Error(problem);
        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        try {
          if (modeInfo.mode === 'firebase') {
            const { auth } = firebase();
            const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            try {
              await updateProfile(cred.user, { displayName: cleanName });
              await sendEmailVerification(cred.user);
            } finally {
              await fbSignOut(auth);
            }
          } else {
            throw new Error('Email verification requires a Firebase-enabled hosted build. Account creation is disabled in local mode.');
          }
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async signIn(email, password) {
        if (!email.trim() || !password) throw new Error('Enter your email and password.');
        try {
          if (modeInfo.mode === 'firebase') {
            const { auth } = firebase();
            const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
            if (!credential.user.emailVerified) {
              try {
                await sendEmailVerification(credential.user);
              } finally {
                await fbSignOut(auth);
              }
              return 'verification-required';
            }
            const u = { uid: credential.user.uid, name: credential.user.displayName || (credential.user.email ?? 'Learner').split('@')[0], email: credential.user.email ?? '' };
            new FirestoreStore(u.uid).saveMeta({ activeDays: [], achievements: {} }, u.name).catch(reportError);
            setUser(u);
          } else {
            const a = await localSignIn(email.trim().toLowerCase(), password);
            setUser({ uid: a.uid, name: a.name, email: a.email });
          }
          return 'signed-in';
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async signInWithGoogle() {
        if (modeInfo.mode !== 'firebase') throw new Error('Google sign-in requires a Firebase-enabled hosted build.');
        try {
          const { auth } = firebase();
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: 'select_account' });
          const credential = await signInWithPopup(auth, provider);
          if (!credential.user.emailVerified) {
            await fbSignOut(auth);
            throw new Error('Please use a Google account with a verified email address.');
          }
          const u = {
            uid: credential.user.uid,
            name: credential.user.displayName || (credential.user.email ?? 'Learner').split('@')[0],
            email: credential.user.email ?? '',
          };
          new FirestoreStore(u.uid).saveMeta({ activeDays: [], achievements: {} }, u.name).catch(reportError);
          setUser(u);
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async signInWithGitHub() {
        if (modeInfo.mode !== 'firebase') throw new Error('GitHub sign-in requires a Firebase-enabled hosted build.');
        try {
          const { auth } = firebase();
          const provider = new GithubAuthProvider();
          provider.setCustomParameters({ allow_signup: 'true' });
          provider.addScope('read:user');
          provider.addScope('user:email');
          const credential = await signInWithPopup(auth, provider);
          if (!credential.user.emailVerified) {
            await fbSignOut(auth);
            throw new Error('Please use a GitHub account with a verified email address.');
          }
          const u = {
            uid: credential.user.uid,
            name: credential.user.displayName || (credential.user.email ?? 'Learner').split('@')[0],
            email: credential.user.email ?? '',
          };
          new FirestoreStore(u.uid).saveMeta({ activeDays: [], achievements: {} }, u.name).catch(reportError);
          setUser(u);
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async resendVerification(email, password) {
        if (modeInfo.mode !== 'firebase') throw new Error('Email verification is available only for cloud accounts.');
        if (!email.trim() || !password) throw new Error('Enter your email and password to resend the verification email.');
        const { auth } = firebase();
        try {
          const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
          if (credential.user.emailVerified) {
            const u = { uid: credential.user.uid, name: credential.user.displayName || (credential.user.email ?? 'Learner').split('@')[0], email: credential.user.email ?? '' };
            new FirestoreStore(u.uid).saveMeta({ activeDays: [], achievements: {} }, u.name).catch(reportError);
            setUser(u);
            return true;
          }
          try {
            await sendEmailVerification(credential.user);
          } finally {
            await fbSignOut(auth);
          }
          return false;
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async sendPasswordReset(email) {
        if (modeInfo.mode !== 'firebase') throw new Error('Password reset is available only for cloud accounts.');
        if (!email.trim()) throw new Error('Enter your email address first.');
        try {
          await sendPasswordResetEmail(firebase().auth, email.trim().toLowerCase());
        } catch (e) {
          const code = (e as { code?: string }).code;
          throw new Error(code ? friendlyAuthError(code) : (e as Error).message);
        }
      },

      async signOut() {
        if (modeInfo.mode === 'firebase') await fbSignOut(firebase().auth);
        else {
          localSignOut();
          setUser(null);
        }
      },

      completeTopic(topicId) {
        if (progressRef.current.completed[topicId]) return;
        apply(
          (p, at) => ({ ...p, completed: { ...p.completed, [topicId]: at }, lastTopicId: topicId }),
          (s, at) => s.completeTopic(topicId, at),
        );
      },

      recordAttempt(a) {
        apply(
          (p) => ({ ...p, attempts: [...p.attempts, a], lastTopicId: a.topicId }),
          (s) => s.addAttempt(a),
        );
      },

      completeProject(projectId) {
        if (progressRef.current.projects[projectId]) return;
        apply(
          (p, at) => ({ ...p, projects: { ...p.projects, [projectId]: at } }),
          (s, at) => s.completeProject(projectId, at),
        );
      },

      visitTopic(topicId) {
        if (progressRef.current.lastTopicId === topicId) return;
        apply(
          (p) => ({ ...p, lastTopicId: topicId }),
          async () => undefined,
        );
      },
    }),
    [status, authReady, user, progress, saveError, justEarned, apply, reportError],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
