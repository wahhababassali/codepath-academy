// Browser side of /api/certificates. The browser never reads certificate verification data from Firestore.
import { firebase } from './firebase';

export type VerifyResult =
  | { state: 'valid' | 'revoked'; certificate: { id: string; studentName: string; courseName: string; issuedAt: string | null } }
  | { state: 'invalid' | 'rate-limited' | 'unavailable' | 'bad-request' };

async function post(body: Record<string, unknown>, withToken: boolean): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (withToken) {
    const user = firebase().auth.currentUser;
    if (!user) throw new Error('Sign in first.');
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  let res: Response;
  try { res = await fetch('/api/certificates', { method: 'POST', headers, body: JSON.stringify(body) }); }
  catch { return { status: 0, json: {} }; }
  let json: Record<string, unknown> = {};
  try { json = (await res.json()) as Record<string, unknown>; } catch { /* not JSON, treat as unavailable */ }
  return { status: res.status, json };
}

export async function verifyRemote(certificateId: string, code: string): Promise<VerifyResult> {
  const { status, json } = await post({ action: 'verify', certificateId, code }, false);
  if (status === 400) return { state: 'bad-request' };
  if (status === 429) return { state: 'rate-limited' };
  if (status !== 200) return { state: 'unavailable' };
  if (json.status === 'valid' || json.status === 'revoked') return { state: json.status, certificate: json.certificate as { id: string; studentName: string; courseName: string; issuedAt: string | null } };
  return { state: 'invalid' };
}

/** Owner only. The server re-checks the owner claim and the student's eligibility. */
export async function issueRemote(uid: string, courseId: string): Promise<{ result: 'issued' | 'duplicate'; certificateId: string }> {
  const { status, json } = await post({ action: 'issue', uid, courseId }, true);
  if (status === 200 && (json.result === 'issued' || json.result === 'duplicate') && typeof json.certificateId === 'string') return { result: json.result, certificateId: json.certificateId };
  if (status === 409) {
    const m = (json.missing ?? {}) as { lessons?: number; quizzes?: number; project?: boolean };
    throw new Error(`Not eligible yet: ${m.lessons ?? 0} lesson(s) and ${m.quizzes ?? 0} quiz pass(es) missing${m.project ? ', and a project is not done' : ''}.`);
  }
  if (status === 403) throw new Error('Only the platform owner can issue certificates.');
  if (status === 404) throw new Error('Student not found.');
  if (status === 429) throw new Error('Too many requests. Try again shortly.');
  if (status === 503 || status === 0) throw new Error('The certificate service is not available (is FIREBASE_SERVICE_ACCOUNT set on the server?).');
  throw new Error('The certificate could not be issued.');
}

/** The certificate's holder gets a fresh verification code to print. The server only stores its salted hash. */
export async function codeRemote(certificateId: string): Promise<{ code: string; certificate: { id: string; studentName: string; courseName: string; issuedAt: string | null } }> {
  const { status, json } = await post({ action: 'code', certificateId }, true);
  if (status === 200 && typeof json.code === 'string') return json as never;
  if (status === 409) throw new Error('This certificate has been revoked.');
  if (status === 429) throw new Error('Too many requests. Try again shortly.');
  if (status === 404) throw new Error('Certificate not found.');
  throw new Error('A verification code could not be created right now.');
}
