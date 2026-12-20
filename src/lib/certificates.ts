import { collection, getDocs, query, where } from 'firebase/firestore';
import certificateLogo from '../assets/logo-certificate.png?inline';
import { firebase, modeInfo } from './firebase';
import type { Progress } from './progress';
import type { Lang } from '../types';
import { COURSES } from '../content/courses';
import { PROJECTS } from '../content';
import { LANG, LANG_IDS } from './langs';
import { qrSvg } from './qr';
import { verificationUrl } from '../../api/_lib/certFormat';

export { normalizeCertificateId, normalizeVerificationCode, verificationUrl } from '../../api/_lib/certFormat';

/** What the browser may know about a certificate. Verification hashes live only on the server (certificateSecrets). */
export interface Certificate {
  id: string;
  uid: string;
  studentName: string;
  courseName: string;
  issuedAt: unknown;
  revoked?: boolean;
  revokedAt?: unknown;
}

/** Certificate course names, exactly as the server uses them. One per course. */
export const CERTIFICATE_COURSES: string[] = LANG_IDS.map((id) => LANG[id].name);

/** Only the signed-in student's own certificates: the query filters on their uid, which the Firestore rules require. */
export async function loadMyCertificates(uid: string): Promise<Certificate[]> {
  if (modeInfo.mode !== 'firebase') return [];
  const snap = await getDocs(query(collection(firebase().db, 'certificates'), where('uid', '==', uid)));
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, uid: String(x.uid), studentName: String(x.studentName ?? ''), courseName: String(x.courseName ?? ''), issuedAt: x.issuedAt, revoked: x.revoked === true, revokedAt: x.revokedAt };
  });
}

export interface CourseEligibility {
  id: Lang;
  name: string;
  lessonsDone: number;
  lessonsTotal: number;
  quizzesPassed: number;
  /** Projects that belong to this course. Courses without any project do not require one. */
  projectsAvailable: number;
  projectDone: boolean;
  eligible: boolean;
}

/** Progress indicator for the student's own page (lessons complete, quizzes at 70%+, a project where the course has one).
 *  The owner's issuance is re-checked on the server from server-side records; this is only what the student sees. */
export function courseEligibility(progress: Progress, id: Lang): CourseEligibility {
  const topicIds = COURSES[id].topics.map((t) => t.id);
  const set = new Set(topicIds);
  const projectIds = PROJECTS.filter((p) => p.topics.some((t) => set.has(t))).map((p) => p.id);
  const lessonsDone = topicIds.filter((t) => progress.completed[t]).length;
  const quizzesPassed = topicIds.filter((t) => progress.attempts.some((a) => a.topicId === t && a.total > 0 && (a.score / a.total) * 100 >= 70)).length;
  const projectDone = projectIds.some((pid) => Boolean(progress.projects[pid]));
  const eligible = topicIds.length > 0 && lessonsDone === topicIds.length && quizzesPassed === topicIds.length && (projectIds.length === 0 || projectDone);
  return { id, name: LANG[id].name, lessonsDone, lessonsTotal: topicIds.length, quizzesPassed, projectsAvailable: projectIds.length, projectDone, eligible };
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function issuedDate(value: unknown): string {
  const t = value as { toDate?: () => Date } | string | null;
  const d = typeof t === 'string' ? new Date(t) : t && typeof t.toDate === 'function' ? t.toDate() : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
}

export interface PrintableCertificate { id: string; studentName: string; courseName: string; issuedAt: unknown }

/** The printable page. The QR code and the printed link both open the public verification page with the id and the code
 *  (never a hash). Every value is escaped, because names are typed by people. */
export function certificateHtml(c: PrintableCertificate, baseUrl: string, code: string): string {
  const url = verificationUrl(baseUrl, c.id, code);
  const date = issuedDate(c.issuedAt);
  return `<!doctype html><html><head><meta charset="utf-8"><title>CodePath Academy - ${escapeHtml(c.courseName)} Certificate</title><style>
@page{size:A4 landscape;margin:12mm}body{margin:0;font-family:Georgia,serif;color:#171e19;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{box-sizing:border-box;min-height:calc(100vh - 8px);padding:40px;text-align:center;border:14px solid #14402b;background:#f5f1e5;box-shadow:inset 0 0 0 3px #d9a928,inset 0 0 0 11px #f5f1e5,inset 0 0 0 13px #d9a928;display:grid;align-content:center;justify-items:center;gap:8px}
h1{margin:0;font-size:0}.logo{width:min(320px,60%);height:auto;display:block}h2{margin:0;font-size:2.2rem}small{color:#555;word-break:break-all;max-width:80%}.course{font-size:1.5rem;font-weight:bold}.qr{margin-top:8px}
</style></head><body><main><h1>CodePath Academy</h1><img class="logo" src="${certificateLogo}" alt="CodePath Academy" width="320" height="189"><p>certifies that</p><h2>${escapeHtml(c.studentName)}</h2><p>has completed the</p><p class="course">${escapeHtml(c.courseName)} course</p>${date ? `<p>Issued ${escapeHtml(date)}</p>` : ''}<p>Certificate ID: ${escapeHtml(c.id)}<br>Verification code: ${escapeHtml(code)}</p><div class="qr">${qrSvg(url)}</div><small>Scan the QR code or open ${escapeHtml(url)}</small></main></body></html>`;
}
