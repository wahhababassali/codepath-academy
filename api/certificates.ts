// POST /api/certificates
//   { action: 'verify', certificateId, code }   public   - returns certificate details only when the code is right
//   { action: 'issue',  uid, courseId }         owner    - issues a certificate after checking eligibility on the server
//   { action: 'code',   certificateId }         student  - gives the certificate's holder a fresh verification code to print
// Firestore is only ever touched here through the Firebase Admin SDK. The browser never reads verification hashes.
import answerKeyJson from './_data/answerKey.json' with { type: 'json' };
import type { AnswerKey } from './_lib/answerKeyBuild.js';
import { callerKey, codeMatches, idKey, makeCodeRecord, newCertificateId, newVerificationCode, formatCode, type CodeRecord } from './_lib/certCrypto.js';
import { COURSE_IDS, COURSE_NAMES, normalizeCertificateId, normalizeVerificationCode } from './_lib/certFormat.js';
import { productionDeps } from './_lib/firebaseServer.js';
import { bearerToken, parseJsonBody, type ApiRequest, type ApiResponse } from './_lib/http.js';
import { checkLimits, SERVER_TIME, type Data, type LimitWindow, type ServerDeps, type Tx } from './_lib/store.js';

const KEY = answerKeyJson as AnswerKey;
const MAX_BODY_CHARS = 2_000;
const MAX_CODES = 5; // the five most recently printed codes stay valid
const HOUR = 3_600_000;
const IP_LIMITS: LimitWindow[] = [{ name: 'min', ms: 60_000, max: 10 }, { name: 'hour', ms: HOUR, max: 60 }];
const FAIL_LIMITS: LimitWindow[] = [{ name: 'hour', ms: HOUR, max: 30 }];
const OWNER_LIMITS: LimitWindow[] = [{ name: 'hour', ms: HOUR, max: 120 }];
const CODE_LIMITS: LimitWindow[] = [{ name: 'hour', ms: HOUR, max: 20 }];
const SAFE_UID = /^[A-Za-z0-9]{1,128}$/;

export interface ApiResult { status: number; body: Record<string, unknown> }
const out = (status: number, body: Record<string, unknown>): ApiResult => ({ status, body });
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const millis = (v: unknown): number | null => {
  if (typeof v === 'number') return v;
  const t = v as { toMillis?: () => number } | null;
  return t && typeof t.toMillis === 'function' ? t.toMillis() : null;
};
const publicView = (id: string, cert: Data) => ({
  id,
  studentName: String(cert.studentName ?? ''),
  courseName: String(cert.courseName ?? ''),
  issuedAt: millis(cert.issuedAt) === null ? null : new Date(millis(cert.issuedAt)!).toISOString(),
});

/* ----------------------------------------------------------------------------------------------- verify (public) */
export async function verifyCertificate(deps: ServerDeps, caller: string, certificateId: unknown, codeInput: unknown): Promise<ApiResult> {
  const id = normalizeCertificateId(certificateId);
  const code = normalizeVerificationCode(codeInput);
  if (!id || !code) return out(400, { status: 'bad-request' });
  const now = deps.now();
  const ipPath = `rateLimits/certverify-ip-${caller}`;
  const failPath = `rateLimits/certverify-id-${idKey(id)}`;
  return deps.store.run(async (tx): Promise<ApiResult> => {
    const [ipState, failState, cert, secrets] = await Promise.all([tx.get(ipPath), tx.get(failPath), tx.get(`certificates/${id}`), tx.get(`certificateSecrets/${id}`)]);
    const ip = checkLimits(ipState, IP_LIMITS, now);
    if (!ip.allowed) return out(429, { status: 'rate-limited' });
    const fails = checkLimits(failState, FAIL_LIMITS, now);
    if (cert && secrets && !fails.allowed) return out(429, { status: 'rate-limited' });

    const ok = await codeMatches(code, secrets?.codes); // same work whether or not the certificate exists
    tx.set(ipPath, ip.next);
    if (!cert || !secrets || !ok) {
      if (cert && secrets) tx.set(failPath, fails.next); // only wrong guesses against a real certificate are counted
      return out(200, { status: 'invalid' }); // identical answer for "no such certificate" and "wrong code"
    }
    return out(200, { status: cert.revoked === true ? 'revoked' : 'valid', certificate: publicView(id, cert) });
  });
}

/* -------------------------------------------------------------------------------------------- issue (owner only) */
const courseTopics = (courseId: string) => Object.keys(KEY.topics).filter((t) => KEY.topics[t].course === courseId);
const courseProjects = (courseId: string) => Object.keys(KEY.projects).filter((p) => KEY.topics[KEY.projects[p]]?.course === courseId);
const legacyQuizId = (uid: string, topicId: string) => `${uid}-quiz-${topicId}`;
const quizXpId = (uid: string, courseId: string, topicId: string) => `${uid}-quiz-${courseId}-${topicId}-${topicId}`;

/** Evidence the server trusts: a lesson completion record, and the server-graded quiz pass (the XP transaction award-xp only
 *  writes after grading the answers itself), plus one project where the course has projects. */
async function eligibility(tx: Tx, uid: string, courseId: string) {
  const topics = courseTopics(courseId);
  const projects = courseProjects(courseId);
  const [lessons, quizzes, projectDocs] = await Promise.all([
    Promise.all(topics.map((t) => tx.get(`users/${uid}/completed/${t}`))),
    Promise.all(topics.map(async (t) => Boolean(await tx.get(`xpTransactions/${quizXpId(uid, courseId, t)}`)) || Boolean(await tx.get(`xpTransactions/${legacyQuizId(uid, t)}`)))),
    Promise.all(projects.map((p) => tx.get(`users/${uid}/projects/${p}`))),
  ]);
  const lessonsDone = lessons.filter((d) => d && Number.isInteger(d.at) && (d.at as number) > 0).length;
  const quizzesPassed = quizzes.filter(Boolean).length;
  const projectOk = projects.length === 0 || projectDocs.some((d) => d && Number.isInteger(d.at) && (d.at as number) > 0);
  return {
    eligible: topics.length > 0 && lessonsDone === topics.length && quizzesPassed === topics.length && projectOk,
    missing: { lessons: topics.length - lessonsDone, quizzes: topics.length - quizzesPassed, project: !projectOk },
  };
}

export async function issueCertificate(deps: ServerDeps, owner: string, body: Record<string, unknown>): Promise<ApiResult> {
  const { uid, courseId } = body;
  if (typeof uid !== 'string' || !SAFE_UID.test(uid) || typeof courseId !== 'string' || !COURSE_IDS.includes(courseId)) return out(400, { error: 'Invalid request' });
  const courseName = COURSE_NAMES[courseId];
  const now = deps.now();
  const limiterPath = `rateLimits/certissue-${owner}`;
  const slotPath = `certificateSlots/${uid}__${courseId}`;
  const id = newCertificateId(); // only used if this request wins; a retry that finds the slot returns the existing id instead
  return deps.store.run(async (tx): Promise<ApiResult> => {
    const [limiter, slot, user] = await Promise.all([tx.get(limiterPath), tx.get(slotPath), tx.get(`users/${uid}`)]);
    const lim = checkLimits(limiter, OWNER_LIMITS, now);
    if (!lim.allowed) return out(429, { error: 'Too many requests, please try again shortly' });
    if (slot && typeof slot.certificateId === 'string') {
      tx.set(limiterPath, lim.next);
      return out(200, { result: 'duplicate', certificateId: slot.certificateId });
    }
    if (!user) return out(404, { error: 'Student not found' });
    const check = await eligibility(tx, uid, courseId);
    tx.set(limiterPath, lim.next);
    if (!check.eligible) return out(409, { result: 'not-eligible', missing: check.missing });

    const raw = String(user.displayName || user.username || (typeof user.email === 'string' ? user.email.split('@')[0] : '') || 'Student').trim();
    const studentName = raw.slice(0, 60) || 'Student';
    // One transaction: the certificate, its (separate, server-only) secret record, the one-per-course slot, the owner log and
    // the notification all commit together or not at all, so a failure can never leave a half-issued certificate.
    tx.create(`certificates/${id}`, { uid, studentName, courseName, issuedAt: SERVER_TIME, issuedBy: owner, revoked: false });
    tx.create(`certificateSecrets/${id}`, { uid, codes: [], updatedAt: SERVER_TIME });
    tx.create(slotPath, { certificateId: id, uid, courseName, at: SERVER_TIME });
    tx.create(`adminActivityLogs/issue-certificate-${id}`, { action: 'issue-certificate', studentUid: uid, certificateId: id, reason: `Issued by ${owner}`, at: SERVER_TIME });
    tx.create(`notifications/${uid}/items/certificate-${id}`, { type: 'certificate', title: 'Certificate issued', body: `Your ${courseName} certificate is ready on the My certificates page.`, read: false, createdAt: SERVER_TIME });
    return out(200, { result: 'issued', certificateId: id });
  });
}

/* --------------------------------------------------------------------------------- code (the certificate's holder) */
export async function issueCode(deps: ServerDeps, uid: string, certificateId: unknown): Promise<ApiResult> {
  const id = normalizeCertificateId(certificateId);
  if (!id) return out(400, { error: 'Invalid request' });
  const now = deps.now();
  const limiterPath = `rateLimits/certcode-${uid}`;
  return deps.store.run(async (tx): Promise<ApiResult> => {
    const [limiter, cert, secrets] = await Promise.all([tx.get(limiterPath), tx.get(`certificates/${id}`), tx.get(`certificateSecrets/${id}`)]);
    const lim = checkLimits(limiter, CODE_LIMITS, now);
    if (!lim.allowed) return out(429, { error: 'Too many requests, please try again shortly' });
    if (!cert || cert.uid !== uid || !secrets) return out(404, { error: 'Certificate not found' }); // someone else's certificate looks the same as a missing one
    if (cert.revoked === true) return out(409, { error: 'This certificate has been revoked' });
    const code = newVerificationCode();
    const record = await makeCodeRecord(code, now);
    const existing = Array.isArray(secrets.codes) ? (secrets.codes as CodeRecord[]) : [];
    tx.set(`certificateSecrets/${id}`, { uid, codes: [...existing, record].slice(-MAX_CODES), updatedAt: SERVER_TIME });
    tx.set(limiterPath, lim.next);
    return out(200, { code: formatCode(code), certificate: publicView(id, cert) });
  });
}

/* ------------------------------------------------------------------------------------------------------ handler */
function clientAddress(request: ApiRequest): string {
  const h = request.headers['x-forwarded-for'] ?? request.headers['x-real-ip'];
  const value = Array.isArray(h) ? h[0] : h;
  return (typeof value === 'string' ? value.split(',')[0].trim() : '') || 'unknown';
}

export function createHandler(getDeps: () => ServerDeps | null) {
  return async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
    const send = (r: ApiResult) => response.status(r.status).json(r.body);
    if (request.method !== 'POST') { send(out(405, { error: 'Method not allowed' })); return; }
    const deps = getDeps();
    if (!deps) { send(out(503, { status: 'unavailable', error: 'The certificate service is not configured' })); return; }
    const body = parseJsonBody(request.body, MAX_BODY_CHARS);
    if (!isRecord(body) || typeof body.action !== 'string') { send(out(400, { error: 'Invalid request' })); return; }
    try {
      if (body.action === 'verify') { send(await verifyCertificate(deps, callerKey(clientAddress(request)), body.certificateId, body.code)); return; }
      if (body.action !== 'issue' && body.action !== 'code') { send(out(400, { error: 'Invalid request' })); return; }
      const token = bearerToken(request);
      const identity = token ? await deps.verify(token) : null;
      if (!identity || !identity.emailVerified) { send(out(401, { error: 'Sign in first' })); return; }
      if (body.action === 'issue') {
        if (identity.owner !== true) { send(out(403, { error: 'Only the platform owner can issue certificates' })); return; }
        send(await issueCertificate(deps, identity.uid, body));
        return;
      }
      send(await issueCode(deps, identity.uid, body.certificateId));
    } catch {
      send(out(500, { status: 'unavailable', error: 'Something went wrong, please try again' })); // never echoes input or internals
    }
  };
}

export default createHandler(productionDeps);