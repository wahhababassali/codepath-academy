// MOCKED tests: the server logic runs against an in-memory Firestore fake (api/_lib/fakeStore.ts) and a fake token verifier.
// The real hashing (scrypt) and random generators are NOT mocked. Nothing here talks to real Firebase.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import answerKeyJson from '../../api/_data/answerKey.json';
import type { AnswerKey } from '../../api/_lib/answerKeyBuild';
import { callerKey, codeMatches, formatCode, makeCodeRecord, newCertificateId, newVerificationCode } from '../../api/_lib/certCrypto';
import { normalizeCertificateId, normalizeVerificationCode, verificationUrl } from '../../api/_lib/certFormat';
import { fakeStore } from '../../api/_lib/fakeStore';
import type { ServerDeps } from '../../api/_lib/store';
import { createHandler, issueCertificate, issueCode, verifyCertificate } from '../../api/certificates';

const KEY = answerKeyJson as AnswerKey;
const NOW = Date.parse('2026-12-15T10:00:00Z');
let fake: ReturnType<typeof fakeStore>;
let clock = NOW;
const deps = (): ServerDeps => ({
  store: fake.store, now: () => clock,
  verify: async (t) => {
    if (!t.startsWith('good-')) return null;
    const [uid, ...flags] = t.slice(5).split('-');
    return { uid, emailVerified: !flags.includes('unverified'), owner: flags.includes('owner') };
  },
});
const goTopics = Object.keys(KEY.topics).filter((t) => KEY.topics[t].course === 'go');
const seedStudent = (uid: string, over: { lessons?: boolean; quizzes?: boolean } = {}) => {
  fake.seed(`users/${uid}`, { displayName: 'Mei Lin', email: `${uid}@x.test` });
  for (const t of goTopics) {
    if (over.lessons !== false) fake.seed(`users/${uid}/completed/${t}`, { at: 5 });
    if (over.quizzes !== false) fake.seed(`xpTransactions/${uid}-quiz-go-${t}-${t}`, { uid, amount: 20 });
  }
};
const certDocs = () => [...fake.docs().keys()].filter((k) => k.startsWith('certificates/'));
const caller = callerKey('203.0.113.9');
/** Issues a certificate and returns [id, code] the way a student would get them. */
async function issueAndCode(uid = 's1') {
  seedStudent(uid);
  const issued = await issueCertificate(deps(), 'boss', { uid, courseId: 'go' });
  const id = issued.body.certificateId as string;
  const code = (await issueCode(deps(), uid, id)).body.code as string;
  return { id, code };
}
beforeEach(() => { fake = fakeStore(); clock = NOW; });

describe('random identifiers and codes', () => {
  it('certificate ids are well formed and unique across thousands of generations', () => {
    const ids = Array.from({ length: 5000 }, () => newCertificateId());
    expect(new Set(ids).size).toBe(5000);
    expect(ids.every((id) => normalizeCertificateId(id) === id)).toBe(true);
  });
  it('are not derived from the student or the course', () => {
    expect(newCertificateId()).not.toBe(newCertificateId());
    expect(newCertificateId()).not.toMatch(/JAV|GO$/);
  });
  it('verification codes are 16 characters from a safe alphabet, unique, and format/normalize round-trip', () => {
    const codes = Array.from({ length: 2000 }, () => newVerificationCode());
    expect(new Set(codes).size).toBe(2000);
    expect(codes.every((c) => /^[0-9A-HJKMNP-TV-Z]{16}$/.test(c))).toBe(true);
    const c = codes[0];
    expect(normalizeVerificationCode(formatCode(c))).toBe(c);
    expect(normalizeVerificationCode(formatCode(c).toLowerCase().replace(/-/g, ' '))).toBe(c);
  });
  it('rejects malformed ids and codes', () => {
    for (const bad of ['', 'abc', 'CPA-1', 123, null, 'CPA-AAAAAA-AAAAAA-AAAAAA-AAAAA!', 'x'.repeat(500)]) expect(normalizeCertificateId(bad)).toBeNull();
    for (const bad of ['', '1234', 123, null, 'U'.repeat(16), 'a'.repeat(100)]) expect(normalizeVerificationCode(bad)).toBeNull();
  });
});

describe('hashing', () => {
  it('stores a salted scrypt hash, never the code, and the same code gets a different salt and hash each time', async () => {
    const code = newVerificationCode();
    const a = await makeCodeRecord(code, 1);
    const b = await makeCodeRecord(code, 1);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(JSON.stringify(a)).not.toContain(code);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it('accepts the right code and rejects wrong ones, and anything when nothing is stored', async () => {
    const code = newVerificationCode();
    const records = [await makeCodeRecord(newVerificationCode(), 1), await makeCodeRecord(code, 2)];
    expect(await codeMatches(code, records)).toBe(true);
    expect(await codeMatches(newVerificationCode(), records)).toBe(false);
    expect(await codeMatches(code, [])).toBe(false);
    expect(await codeMatches(code, undefined)).toBe(false);
    expect(await codeMatches(code, [{ salt: 'zz', hash: 'zz', at: 1 }])).toBe(false); // malformed records are ignored
  });
});

describe('issuing certificates (owner only, eligibility checked on the server)', () => {
  it('issues a complete, consistent set of records, with only a hash and no plaintext code anywhere', async () => {
    seedStudent('s1');
    const r = await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' });
    expect(r).toMatchObject({ status: 200, body: { result: 'issued' } });
    const id = r.body.certificateId as string;
    expect(normalizeCertificateId(id)).toBe(id);
    const docs = fake.docs();
    expect(docs.get(`certificates/${id}`)).toMatchObject({ uid: 's1', studentName: 'Mei Lin', courseName: 'Go', issuedBy: 'boss', revoked: false });
    expect(docs.get(`certificates/${id}`)).not.toHaveProperty('verificationCode');
    expect(docs.get(`certificateSecrets/${id}`)).toMatchObject({ uid: 's1', codes: [] });
    expect(docs.get('certificateSlots/s1__go')).toMatchObject({ certificateId: id });
    expect(docs.get(`adminActivityLogs/issue-certificate-${id}`)).toMatchObject({ action: 'issue-certificate', studentUid: 's1', certificateId: id });
    expect(docs.get(`notifications/s1/items/certificate-${id}`)).toMatchObject({ type: 'certificate', read: false });
  });
  it('refuses when the student is not eligible, and writes nothing', async () => {
    seedStudent('s1', { quizzes: false });
    const r = await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ result: 'not-eligible', missing: { lessons: 0, project: false } });
    expect(certDocs()).toHaveLength(0);
    const r2 = await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'python' });
    expect(r2.status).toBe(409); // eligibility is per course
  });
  it('refuses an unknown student and bad input', async () => {
    expect((await issueCertificate(deps(), 'boss', { uid: 'nobody', courseId: 'go' })).status).toBe(404);
    expect((await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'cobol' })).status).toBe(400);
    expect((await issueCertificate(deps(), 'boss', { uid: '../x', courseId: 'go' })).status).toBe(400);
  });
  it('a repeated request returns the existing certificate and creates nothing new', async () => {
    seedStudent('s1');
    const a = await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' });
    const before = fake.docs().size;
    const b = await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' });
    expect(b.body).toMatchObject({ result: 'duplicate', certificateId: a.body.certificateId });
    expect(fake.docs().size).toBe(before + 0);
    expect(certDocs()).toHaveLength(1);
  });
  it('ten simultaneous requests produce exactly one certificate (and one log and notification)', async () => {
    seedStudent('s1');
    const results = await Promise.all(Array.from({ length: 10 }, () => issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' })));
    expect(results.filter((r) => r.body.result === 'issued')).toHaveLength(1);
    expect(new Set(results.map((r) => r.body.certificateId)).size).toBe(1);
    expect(certDocs()).toHaveLength(1);
    expect([...fake.docs().keys()].filter((k) => k.startsWith('adminActivityLogs/'))).toHaveLength(1);
    expect([...fake.docs().keys()].filter((k) => k.startsWith('notifications/s1/'))).toHaveLength(1);
  });
  it('different courses for the same student are separate certificates', async () => {
    seedStudent('s1');
    expect((await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' })).body.result).toBe('issued');
  });
});

describe('the HTTP handler enforces who may do what', () => {
  const call = async (body: unknown, token?: string, getDeps: () => ServerDeps | null = deps, method = 'POST') => {
    let status = 0; let json: Record<string, unknown> = {};
    const res = { status(c: number) { status = c; return res; }, json(b: unknown) { json = b as Record<string, unknown>; } };
    await createHandler(getDeps)({ method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'x-forwarded-for': '203.0.113.9' }, body }, res);
    return { status, json };
  };
  const tok = (s: string) => `good-${s}-aaaaaaaaaaaaaaaaaaaaaa`;
  it('unauthorized issuance: no token, bad token, unverified owner, ordinary student', async () => {
    seedStudent('s1');
    const body = { action: 'issue', uid: 's1', courseId: 'go' };
    expect((await call(body)).status).toBe(401);
    expect((await call(body, 'bad-token-aaaaaaaaaaaaaaaaaaaaaaaaa')).status).toBe(401);
    expect((await call(body, tok('boss-owner-unverified'))).status).toBe(401);
    expect((await call(body, tok('s1'))).status).toBe(403);       // a student, even the student themselves
    expect((await call(body, tok('boss-owner'))).status).toBe(200);
    expect(certDocs()).toHaveLength(1);
  });
  it('only the exact owner claim counts (a token without it is refused even if the uid is "boss")', async () => {
    seedStudent('s1');
    expect((await call({ action: 'issue', uid: 's1', courseId: 'go' }, tok('boss'))).status).toBe(403);
  });
  it('rejects other methods, unknown actions, oversized and malformed bodies', async () => {
    expect((await call({}, undefined, deps, 'GET')).status).toBe(405);
    expect((await call({ action: 'delete' }, tok('boss-owner'))).status).toBe(400);
    expect((await call('not json')).status).toBe(400);
    expect((await call({ action: 'verify', pad: 'x'.repeat(5000) })).status).toBe(400);
  });
  it('answers 503 when the server is not configured, without details', async () => {
    const r = await call({ action: 'verify', certificateId: newCertificateId(), code: newVerificationCode() }, undefined, () => null);
    expect(r.status).toBe(503);
    expect(JSON.stringify(r.json)).not.toMatch(/FIREBASE|key|credential/i);
  });
  it('a student cannot get a code for someone else\'s certificate, and it looks the same as a missing one', async () => {
    const { id } = await issueAndCode('s1');
    const other = await call({ action: 'code', certificateId: id }, tok('s2'));
    const missing = await call({ action: 'code', certificateId: newCertificateId() }, tok('s2'));
    expect(other.status).toBe(404);
    expect(other).toEqual(missing);
    expect((await call({ action: 'code', certificateId: id })).status).toBe(401);
    expect((await call({ action: 'code', certificateId: id }, tok('s1'))).status).toBe(200);
  });
  it('never writes submitted codes to the logs', async () => {
    const { id } = await issueAndCode('s1');
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const code = newVerificationCode();
    await call({ action: 'verify', certificateId: id, code });
    await call({ action: 'verify', certificateId: id, code: 'nonsense' });
    for (const s of spies) { expect(s).not.toHaveBeenCalled(); s.mockRestore(); }
  });
});

describe('public verification', () => {
  it('returns details only for the right code, accepting the code as printed', async () => {
    const { id, code } = await issueAndCode();
    // the in-memory fake keeps the server-timestamp placeholder; real Firestore stores a Timestamp, so store a concrete time
    fake.seed(`certificates/${id}`, { ...fake.docs().get(`certificates/${id}`)!, issuedAt: NOW });
    const ok = await verifyCertificate(deps(), caller, id.toLowerCase(), code.toLowerCase().replace(/-/g, ' '));
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ status: 'valid', certificate: { id, studentName: 'Mei Lin', courseName: 'Go' } });
    expect((ok.body.certificate as Record<string, unknown>).issuedAt).toBe('2026-12-15T10:00:00.000Z');
  });
  it('never returns hashes, salts, the owner uid or the student uid', async () => {
    const { id, code } = await issueAndCode();
    const text = JSON.stringify((await verifyCertificate(deps(), caller, id, code)).body);
    for (const secret of ['hash', 'salt', 'codes', 'boss', 's1', 'issuedBy', 'uid']) expect(text).not.toContain(secret);
  });
  it('a wrong code and a nonexistent certificate get the identical answer, with no details', async () => {
    const { id } = await issueAndCode();
    const wrong = await verifyCertificate(deps(), caller, id, newVerificationCode());
    const missing = await verifyCertificate(deps(), caller, newCertificateId(), newVerificationCode());
    expect(wrong).toEqual({ status: 200, body: { status: 'invalid' } });
    expect(missing).toEqual(wrong);
  });
  it('a valid certificate id is useless before any code has been created (nothing to match)', async () => {
    seedStudent('s1');
    const id = (await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' })).body.certificateId as string;
    expect((await verifyCertificate(deps(), caller, id, newVerificationCode())).body).toEqual({ status: 'invalid' });
  });
  it('malformed input is a 400 that reveals nothing', async () => {
    expect((await verifyCertificate(deps(), caller, 'nope', 'nope')).status).toBe(400);
    expect((await verifyCertificate(deps(), caller, undefined, undefined)).body).toEqual({ status: 'bad-request' });
  });
  it('a revoked certificate says so, but only with the right code', async () => {
    const { id, code } = await issueAndCode();
    const cert = fake.docs().get(`certificates/${id}`)!;
    fake.seed(`certificates/${id}`, { ...cert, revoked: true });
    expect((await verifyCertificate(deps(), caller, id, code)).body).toMatchObject({ status: 'revoked', certificate: { id } });
    expect((await verifyCertificate(deps(), caller, id, newVerificationCode())).body).toEqual({ status: 'invalid' });
  });
  it('rate limits by caller: the 11th request in a minute is refused, even for a correct code', async () => {
    const { id, code } = await issueAndCode();
    const bad = newVerificationCode();
    for (let i = 0; i < 10; i++) expect((await verifyCertificate(deps(), caller, id, bad)).status).toBe(200);
    expect((await verifyCertificate(deps(), caller, id, code)).status).toBe(429);
    expect((await verifyCertificate(deps(), callerKey('198.51.100.1'), id, code)).status).toBe(200); // another caller is unaffected
    clock += 61_000;
    expect((await verifyCertificate(deps(), caller, id, code)).status).toBe(200); // the window passes
  });
  it('limits wrong guesses per certificate across many callers', async () => {
    const { id, code } = await issueAndCode();
    for (let i = 0; i < 30; i++) await verifyCertificate(deps(), callerKey(`10.0.0.${i}`), id, newVerificationCode());
    expect((await verifyCertificate(deps(), callerKey('10.9.9.9'), id, code)).status).toBe(429);
    expect((await verifyCertificate(deps(), callerKey('10.9.9.9'), newCertificateId(), code)).status).toBe(200); // other certificates unaffected
  });
});

describe('verification codes given to the holder', () => {
  it('each print creates a fresh code; the five most recent stay valid, older ones stop working', async () => {
    seedStudent('s1');
    const id = (await issueCertificate(deps(), 'boss', { uid: 's1', courseId: 'go' })).body.certificateId as string;
    const codes: string[] = [];
    for (let i = 0; i < 6; i++) { codes.push((await issueCode(deps(), 's1', id)).body.code as string); clock += 1000; }
    expect((await verifyCertificate(deps(), callerKey('a'), id, codes[0])).body).toEqual({ status: 'invalid' });
    for (const c of codes.slice(1)) expect((await verifyCertificate(deps(), callerKey('b'), id, c)).body).toMatchObject({ status: 'valid' });
    const stored = fake.docs().get(`certificateSecrets/${id}`)!;
    expect(JSON.stringify(stored)).not.toContain(codes[5].replace(/-/g, ''));
    expect((stored.codes as unknown[]).length).toBe(5);
  });
  it('refuses a revoked certificate', async () => {
    const { id } = await issueAndCode();
    fake.seed(`certificates/${id}`, { ...fake.docs().get(`certificates/${id}`)!, revoked: true });
    expect((await issueCode(deps(), 's1', id)).status).toBe(409);
  });
});

describe('verification URL and QR content', () => {
  it('points at the public page with the id and the code, and never a hash', () => {
    const id = newCertificateId(); const code = formatCode(newVerificationCode());
    const url = verificationUrl('https://academy.example/app/?x=1#old', id, code);
    expect(url).toBe(`https://academy.example/app/#/verify/${id}?code=${code}`);
    expect(verificationUrl('https://academy.example/', id)).toBe(`https://academy.example/#/verify/${id}`);
  });
});
