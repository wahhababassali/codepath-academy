import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GithubAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut, updateProfile } from 'firebase/auth';
import { firebase, friendlyAuthError, modeInfo, type ModeInfo } from './firebase';
import { FirestoreStore, LocalStore, localSession, localSignIn, localSignUp, localSignOut, type Store } from './stores';
import { dayKey, emptyProgress, withActiveDay, type Attempt, type Progress } from './progress';
import { newlyEarned } from './achievements';
import { awardCurrentStreakXp, awardGamificationXp, awardVerifiedProgress, exerciseCompletionId } from './gamification';
import { doc, getDoc } from 'firebase/firestore';
import type { Lang } from '../types';

export interface User {
  uid: string;
  name: string;
  email: string;
  profilePictureDataUrl?: string;
  restricted?: boolean;
}

interface AppState {
  status: 'loading' | 'ready';
  /** False until we know whether someone is signed in (matters for cloud sign-in, which answers asynchronously). */
  authReady: boolean;
  user: User | null;
  updateProfilePicture: (dataUrl: string | null) => void;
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
  completeProject: (projectId: string, topicId: string) => void;
  completeExercise: (courseId: Lang, topicId: string, exerciseId: string, awardXp: boolean) => Promise<boolean>;
  visitTopic: (topicId: string) => void;
}

const Ctx = createContext<AppState | null>(null);

export const DEMO_EMAIL = 'demo@codepath.test';
export const DEMO_PASSWORD = 'preview123';
declare const __STANDALONE__: boolean;
export const isPreviewBuild = typeof __STANDALONE__ !== 'undefined' && __STANDALONE__;

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}

function storeFor(user: User | null): Store {
  if (user && modeInfo.mode === 'firebase') return new FirestoreStore(user.uid);
  return new LocalStore(user ? user.uid : 'guest');
}

async function initializeCloudUser(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  getIdToken(forceRefresh?: boolean): Promise<string>;
}): Promise<User> {
  await user.getIdToken(true);
  const name = user.displayName || (user.email ?? 'Learner').split('@')[0];
  const profile = await getDoc(doc(firebase().db, 'users', user.uid));
  const stored = profile.data() ?? {};
  const status = stored.accountStatus;
  const restricted = status === 'suspended' || status === 'disabled';
  if (!restricted) {
    await new FirestoreStore(user.uid).saveMeta({
      lastTopicId: typeof stored.lastTopicId === 'string' ? stored.lastTopicId : undefined,
      activeDays: Array.isArray(stored.activeDays) ? stored.activeDays.filter((day): day is string => typeof day === 'string') : [],
      achievements: stored.achievements && typeof stored.achievements === 'object' && !Array.isArray(stored.achievements)
        ? stored.achievements as Record<string, number>
        : {},
    }, name);
  }
  return {
    uid: user.uid,
    name,
    email: user.email ?? '',
    profilePictureDataUrl: typeof stored.profilePictureDataUrl === 'string' ? stored.profilePictureDataUrl : undefined,
    restricted,
  };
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
      return onAuthStateChanged(auth, async (u) => {
        if (!u?.emailVerified) {
          setUser(null);
          setAuthReady(true);
          return;
        }
        try {
          await u.getIdToken(true);
          const profile = await getDoc(doc(firebase().db, 'users', u.uid));
          const status = profile.data()?.accountStatus;
          setUser({
            uid: u.uid,
            name: u.displayName || (u.email ?? 'Learner').split('@')[0],
            email: u.email ?? '',
            profilePictureDataUrl: typeof profile.data()?.profilePictureDataUrl === 'string' ? profile.data()?.profilePictureDataUrl as string : undefined,
            restricted: status === 'suspended' || status === 'disabled',
          });
        } catch (error) {
          if (import.meta.env.DEV) {
            const code = (error as { code?: unknown })?.code;
            console.error('[Auth] Account profile lookup failed', {
              code: typeof code === 'string' ? code : 'unknown',
            });
          }
          reportError(error);
          setUser({ uid: u.uid, name: u.displayName || (u.email ?? 'Learner').split('@')[0], email: u.email ?? '' });
        }
        setAuthReady(true);
      }, () => { setUser(null); setAuthReady(true); });
    }
    const s = localSession();
    setUser(s ? { uid: s.uid, name: s.name, email: s.email } : null);
    setAuthReady(true);
    return undefined;
  }, [reportError]);

  // Load progress whenever the user (or guest) changes.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    if (user?.restricted) {
      setProgress(emptyProgress());
      setSaveError(null);
      setStatus('ready');
      return () => {
        cancelled = true;
      };
    }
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
    (
      change: (p: Progress, at: number) => Progress,
      persist: (s: Store, at: number) => Promise<number | null | void>,
      trackActivity = true,
    ): Promise<Progress | null> => {
      const at = Date.now();
      const store = storeFor(userRef.current);
      let next = change(progressRef.current, at);
      if (trackActivity) next = { ...next, activeDays: withActiveDay(next.activeDays, at) };
      const earned = newlyEarned(next);
      if (earned.length) next = { ...next, achievements: { ...next.achievements, ...Object.fromEntries(earned.map((id) => [id, at])) } };
      progressRef.current = next;
      setProgress(next);
      if (earned.length) setJustEarned(earned);
      return persist(store, at)
        .then((streakCount) => {
          if (typeof streakCount === 'number') {
            const streakLastDay = Date.parse(`${dayKey(at)}T00:00:00.000Z`);
            next = { ...next, streakCount, streakLastDay };
            progressRef.current = { ...progressRef.current, streakCount, streakLastDay };
            setProgress(progressRef.current);
          }
          setSaveError(null);
          void store.saveMeta({ lastTopicId: next.lastTopicId, activeDays: next.activeDays, achievements: next.achievements })
            .then(() => setSaveError(null))
            .catch(reportError);
          return next;
        })
        .catch((error) => {
          reportError(error);
          return null;
        });
    },
    [reportError],
  );

  const value = useMemo<AppState>(
    () => ({
      status,
      authReady,
      user,
      updateProfilePicture(dataUrl) {
        setUser((current) => current
          ? { ...current, profilePictureDataUrl: dataUrl ?? undefined }
          : current);
      },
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
            setUser(await initializeCloudUser(credential.user));
          } else {
            const cleanEmail = email.trim().toLowerCase();
            // Preview file only: the single-HTML build has no email service, so it ships one demo login.
            if (isPreviewBuild && cleanEmail === DEMO_EMAIL && password === DEMO_PASSWORD) {
              await localSignUp('Demo Learner', cleanEmail, password).catch(() => undefined);
            }
            const a = await localSignIn(cleanEmail, password);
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
          setUser(await initializeCloudUser(credential.user));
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
          setUser(await initializeCloudUser(credential.user));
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
            setUser(await initializeCloudUser(credential.user));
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
        void apply(
          (p, at) => ({ ...p, completed: { ...p.completed, [topicId]: at }, lastTopicId: topicId }),
          (s, at) => s.completeTopic(topicId, at),
        ).then((saved) => {
          if (saved) return awardVerifiedProgress(userRef.current?.uid ?? '', 'lesson', topicId, saved);
        }).catch(reportError);
      },

      recordAttempt(a) {
        void apply(
          (p) => ({ ...p, attempts: [...p.attempts, a], lastTopicId: a.topicId }),
          (s) => s.addAttempt(a),
        ).then((saved) => {
          if (saved) return awardVerifiedProgress(userRef.current?.uid ?? '', 'quiz', a.topicId, saved);
        }).catch(reportError);
      },

      completeProject(projectId, topicId) {
        if (progressRef.current.projects[projectId]) return;
        void apply(
          (p, at) => ({ ...p, projects: { ...p.projects, [projectId]: at } }),
          (s, at) => s.completeProject(projectId, at, topicId),
        ).then((saved) => {
          if (saved) return awardVerifiedProgress(userRef.current?.uid ?? '', 'project', projectId, saved);
        }).catch(reportError);
      },

      async completeExercise(courseId, topicId, exerciseId, awardXp) {
        const currentUser = userRef.current;
        if (currentUser?.restricted) return false;
        const saved = await apply(
          (p) => ({ ...p, lastTopicId: topicId }),
          (s, at) => s.completeExercise(courseId, topicId, exerciseId, at),
        );
        if (!saved) return false;
        if (currentUser && modeInfo.mode === 'firebase') {
          const awards: Promise<number>[] = [awardCurrentStreakXp(currentUser.uid)];
          if (awardXp) {
            awards.push(awardGamificationXp(currentUser.uid, 'exercise', {
              courseId,
              topicId,
              activityId: exerciseId,
              supportId: exerciseCompletionId(courseId, topicId, exerciseId),
            }));
          }
          const results = await Promise.allSettled(awards);
          const failed = results.find((result) => result.status === 'rejected');
          if (failed?.status === 'rejected') reportError(failed.reason);
        }
        return true;
      },

      visitTopic(topicId) {
        if (progressRef.current.lastTopicId === topicId) return;
        apply(
          (p) => ({ ...p, lastTopicId: topicId }),
          async () => undefined,
          false,
        );
      },
    }),
    [status, authReady, user, progress, saveError, justEarned, apply, reportError],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
