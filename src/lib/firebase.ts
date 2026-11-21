import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// Firebase is used only when every VITE_FIREBASE_* value is set (see .env.example) AND the page is
// served over http(s). Opened straight from disk (file://) the page falls back to local mode,
// because Firebase Authentication does not work from a file:// address.

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
export const servedOverHttp = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);

export type Mode = 'firebase' | 'local';

export interface ModeInfo {
  mode: Mode;
  /** Why local mode is in use, shown to the learner. Empty in Firebase mode. */
  reason: string;
}

declare const __STANDALONE__: boolean;
const standalone = typeof __STANDALONE__ !== 'undefined' && __STANDALONE__;

export const modeInfo: ModeInfo = standalone
  ? { mode: 'local', reason: 'This is the single-file version, which can run inside previews and from a file, where Firebase sign-in is not available. Accounts and progress stay in this browser only. Use the full app (npm run build, hosted over https) for cloud accounts.' }
  : !firebaseConfigured
  ? { mode: 'local', reason: 'Firebase is not configured for this build, so accounts and progress stay in this browser only.' }
  : !servedOverHttp
    ? { mode: 'local', reason: 'This page was opened from a file, and Firebase sign-in only works when the site is served over http(s). Accounts and progress stay in this browser only.' }
    : { mode: 'firebase', reason: '' };

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function firebase(): { auth: Auth; db: Firestore } {
  if (modeInfo.mode !== 'firebase') throw new Error('Firebase is not active in this build.');
  if (!app) {
    app = initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId,
    });
    auth = getAuth(app);
    db = getFirestore(app);
  }
  return { auth: auth as Auth, db: db as Firestore };
}

/** Plain-language messages for the Firebase errors a learner is likely to see. */
export function friendlyAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email': return 'That email address does not look right.';
    case 'auth/email-already-in-use': return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password': return 'Choose a stronger password (at least 8 characters).';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials': return 'The email or password is not correct.';
    case 'auth/too-many-requests': return 'Too many attempts. Wait a few minutes and try again.';
    case 'auth/network-request-failed': return 'Could not reach the sign-in service. Check your internet connection.';
    case 'auth/operation-not-allowed': return 'Email and password sign-in is switched off for this project. In the Firebase console open Authentication > Sign-in method and enable "Email/Password".';
    case 'auth/popup-closed-by-user': return 'Google sign-in was cancelled. Try again when you are ready.';
    case 'auth/popup-blocked': return 'Your browser blocked the Google sign-in window. Allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential': return 'An account already exists with this email using another sign-in method.';
    case 'auth/cancelled-popup-request': return 'The Google sign-in window was cancelled. Please try again.';
    case 'auth/popup-blocked-by-browser': return 'Your browser blocked the social sign-in window. Allow popups for this site and try again.';
    case 'auth/unauthorized-domain': return 'This web address is not allowed to sign in. In the Firebase console open Authentication > Settings > Authorized domains and add it.';
    case 'permission-denied':
    case 'firestore/permission-denied': return 'The database refused the request. Deploy the rules from firestore.rules in the Firebase console (Firestore > Rules).';
    default: return `Something went wrong (${code || 'unknown error'}). Try again.`;
  }
}
