import { useEffect, useState } from 'react';
import { SkCertificate, SkTable, SkeletonRegion } from '../components/Skeleton';
import { useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { PageHero } from '../components/PageHero';
import { certificateHtml, courseEligibility, issuedDate, loadMyCertificates, normalizeCertificateId, normalizeVerificationCode, verificationUrl, type Certificate } from '../lib/certificates';
import { codeRemote, verifyRemote, type VerifyResult } from '../lib/certificateApi';
import { LANG_IDS } from '../lib/langs';

const baseUrl = () => `${window.location.origin}${window.location.pathname}`;

function VerifyPage({ id }: { id: string }) {
  const [params] = useSearchParams();
  const [typed, setTyped] = useState(params.get('code') ?? '');
  const [result, setResult] = useState<VerifyResult | 'loading' | null>(null);
  const normalizedId = normalizeCertificateId(id);

  const run = async (code: string) => {
    const clean = normalizeVerificationCode(code);
    if (!normalizedId || !clean) { setResult({ state: 'bad-request' }); return; }
    setResult('loading');
    setResult(await verifyRemote(normalizedId, clean));
  };

  useEffect(() => {
    const fromLink = params.get('code');
    if (fromLink) void run(fromLink); // a link that carries the code verifies at once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const done = result && result !== 'loading' ? result : null;
  const verified = done && (done.state === 'valid' || done.state === 'revoked') ? done : null;
  return (
    <>
      <PageHero art="trophy" eyebrow="Public verification" title="Certificate verification" />
      <section className="card">
        <h2>Certificate {normalizedId ?? id}</h2>
        {!normalizedId && <p className="error" role="alert">This is not a valid certificate ID. Check the link or ID printed on the certificate.</p>}
        {result === 'loading' && <SkeletonRegion label="Checking this certificate"><SkCertificate /></SkeletonRegion>}
        {verified ? (
          <>
            <p className={`chip ${verified.state === 'revoked' ? 'warn' : 'good'}`} role="status">{verified.state === 'revoked' ? 'Revoked: this certificate is no longer valid' : 'Verified: this certificate is valid'}</p>
            <dl className="facts">
              <div><dt>Student</dt><dd>{verified.certificate.studentName}</dd></div>
              <div><dt>Course</dt><dd>{verified.certificate.courseName}</dd></div>
              <div><dt>Issued</dt><dd>{issuedDate(verified.certificate.issuedAt) || 'Date not recorded'}</dd></div>
              <div><dt>Certificate ID</dt><dd>{verified.certificate.id}</dd></div>
              <div><dt>Status</dt><dd>{verified.state === 'revoked' ? 'Revoked' : 'Valid'}</dd></div>
            </dl>
          </>
        ) : normalizedId && (
          <form onSubmit={(event) => { event.preventDefault(); void run(typed); }}>
            <p className="muted">Enter the verification code printed on the certificate to see its details.</p>
            <div className="field"><label htmlFor="cert-code">Verification code</label>
              <input id="cert-code" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" spellCheck={false} maxLength={40} placeholder="ABCD-EFGH-JKMN-PQRS" /></div>
            {done?.state === 'invalid' && <p className="error" role="alert">This certificate ID and code do not match. Check both and try again.</p>}
            {done?.state === 'bad-request' && <p className="error" role="alert">The code should be 16 letters and numbers, like ABCD-EFGH-JKMN-PQRS.</p>}
            {done?.state === 'rate-limited' && <p className="error" role="alert">Too many attempts. Please wait a while and try again.</p>}
            {done?.state === 'unavailable' && <p className="error" role="alert">Verification is not available right now. Please try again later.</p>}
            <button type="submit" className="btn yellow" disabled={!typed.trim() || result === 'loading'}>Verify</button>
          </form>
        )}
      </section>
    </>
  );
}

export function Certificates() {
  const app = useApp();
  const { id } = useParams();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (id || !app.user) return undefined;
    let live = true;
    setError('');
    loadMyCertificates(app.user.uid).then(
      (list) => { if (live) { setCertificates(list); setLoaded(true); } },
      (err: unknown) => { if (live) setError(err instanceof Error ? err.message : 'Certificates could not be loaded.'); },
    );
    return () => { live = false; };
  }, [app.user, id, attempt]);

  if (id) return <VerifyPage id={id} />;

  const courses = app.user ? LANG_IDS.map((lang) => courseEligibility(app.progress, lang)) : [];
  const issued = new Set(certificates.filter((c) => !c.revoked).map((c) => c.courseName));
  const revoked = new Set(certificates.filter((c) => c.revoked).map((c) => c.courseName));

  /** Opens the print window first (inside the click, so it is not blocked), then asks the server for a fresh code. */
  const print = async (certificate: Certificate) => {
    const popup = window.open('', '_blank');
    if (!popup) { setError('Your browser blocked the print window. Allow pop-ups for this site and try again.'); return; }
    popup.opener = null;
    popup.document.write('<p style="font-family:sans-serif">Preparing your certificate…</p>');
    setError('');
    setBusy(certificate.id);
    try {
      const { code, certificate: c } = await codeRemote(certificate.id);
      popup.document.open();
      popup.document.write(certificateHtml({ ...c, issuedAt: certificate.issuedAt }, baseUrl(), code));
      popup.document.close();
      popup.focus();
      setTimeout(() => popup.print(), 400);
    } catch (err) {
      popup.close();
      setError(err instanceof Error ? err.message : 'The certificate could not be prepared.');
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHero art="trophy" eyebrow="Certificates" title="My certificates" lede="View your certificates and check the progress used for eligibility." />
      {error && <p className="error card" role="alert">{error}{!loaded && <> <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button></>}</p>}
      {!loaded && !error && <SkeletonRegion label="Loading your certificates" onRetry={() => setAttempt((n) => n + 1)}><SkTable rows={3} /></SkeletonRegion>}
      <section className="card" aria-labelledby="cert-elig">
        <h2 id="cert-elig">Eligibility by course</h2>
        <p className="muted small">A course is eligible when every lesson is complete, every quiz is passed at 70% or more and, for courses that have projects, one project is complete. The platform owner issues certificates, and the server checks eligibility again when it does.</p>
        <ul className="plain">
          {courses.map((c) => {
            const status = issued.has(c.name) ? 'Issued' : revoked.has(c.name) ? 'Revoked' : c.eligible ? 'Eligible, awaiting owner' : 'In progress';
            return (
              <li key={c.id}>
                <strong>{c.name}</strong>
                <span className="muted small">{c.lessonsDone}/{c.lessonsTotal} lessons · {c.quizzesPassed}/{c.lessonsTotal} quizzes passed{c.projectsAvailable ? ` · project ${c.projectDone ? 'done' : 'not done'}` : ''}</span>
                <span className={`chip${status === 'Issued' ? ' good' : status === 'Revoked' || status.startsWith('Eligible') ? ' warn' : ''}`}>{status}</span>
              </li>
            );
          })}
        </ul>
      </section>
      {loaded && certificates.length === 0 && <p className="empty card">No certificates have been issued to you yet.</p>}
      {certificates.map((certificate) => (
        <article className="card" key={certificate.id}>
          <h2>{certificate.courseName} Certificate {certificate.revoked && <span className="chip warn">Revoked</span>}</h2>
          <p className="muted">Certificate ID: {certificate.id}{issuedDate(certificate.issuedAt) ? ` · Issued ${issuedDate(certificate.issuedAt)}` : ''}</p>
          {certificate.revoked ? <p className="muted small">This certificate has been revoked and cannot be printed or verified as valid.</p> : (
            <>
              <div className="btns">
                <button type="button" className="btn" disabled={busy === certificate.id} onClick={() => void print(certificate)}>{busy === certificate.id ? 'Preparing…' : 'Print / Save PDF'}</button>
                <a className="btn alt" href={verificationUrl(baseUrl(), certificate.id)} target="_blank" rel="noreferrer">Public verification page</a>
              </div>
              <p className="muted small">Printing creates a new verification code and puts it, with a QR code, on the certificate. The five most recent codes stay valid.</p>
            </>
          )}
        </article>
      ))}
    </>
  );
}
