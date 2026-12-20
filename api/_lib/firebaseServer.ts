// Production wiring: Firebase Admin SDK, configured only from the FIREBASE_SERVICE_ACCOUNT environment variable
// (the full JSON of a service-account key, set in the Vercel dashboard). It never reaches the browser bundle.
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { SERVER_TIME, type Data, type ServerDeps } from './store.js';

declare const process: { env: Record<string, string | undefined> };

let cached: ServerDeps | null | undefined;

function admin(): App | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  if (getApps().length) return getApps()[0];
  try {
    const account = JSON.parse(raw) as { project_id?: string; client_email?: string; private_key?: string };
    if (!account.project_id || !account.client_email || !account.private_key) return null;
    return initializeApp({ credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }) });
  } catch {
    return null;
  }
}

const encode = (data: Data): Data =>
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === SERVER_TIME ? FieldValue.serverTimestamp() : v]));

/** Returns null when the service account is not configured. The caller answers 503 without leaking details. */
export function productionDeps(): ServerDeps | null {
  if (cached !== undefined) return cached;
  const app = admin();
  if (!app) { cached = null; return cached; }
  const db = getFirestore(app);
  const auth = getAuth(app);
  cached = {
    now: () => Date.now(),
    verify: async (token) => {
      try {
        const decoded = await auth.verifyIdToken(token);
        return { uid: decoded.uid, emailVerified: decoded.email_verified === true, owner: decoded.owner === true };
      } catch {
        return null;
      }
    },
    store: {
      run: (fn) => db.runTransaction(async (t) => fn({
        get: async (path) => {
          const snap = await t.get(db.doc(path));
          return snap.exists ? snap.data() as Data : undefined;
        },
        create: (path, data) => { t.create(db.doc(path), encode(data)); },
        set: (path, data) => { t.set(db.doc(path), encode(data)); },
      })),
    },
  };
  return cached;
}