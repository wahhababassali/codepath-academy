// Certificate identifiers and verification codes: formats only (no Node-only imports), shared by the server and the browser.
// Alphabet: Crockford base32 (no I, L, O, U), so a code that is read aloud or retyped is hard to get wrong.
export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const COURSE_NAMES: Record<string, string> = {
  java: 'Java', python: 'Python', javascript: 'JavaScript', cpp: 'C++', mysql: 'MySQL', csharp: 'C#', kotlin: 'Kotlin', go: 'Go',
};
export const COURSE_IDS = Object.keys(COURSE_NAMES);

const GROUP = '[0-9A-HJKMNP-TV-Z]{6}';
const ID_RE = new RegExp(`^CPA-${GROUP}-${GROUP}-${GROUP}-${GROUP}$`);
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{16}$/;

/** "cpa-ab12cd-..." -> "CPA-AB12CD-..."; null when it is not a well-formed certificate id. */
export function normalizeCertificateId(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 64) return null;
  const id = input.trim().toUpperCase();
  return ID_RE.test(id) ? id : null;
}

/** Accepts the code as printed ("ABCD-EFGH-JKMN-PQRS"), in any case, with spaces or dashes; maps look-alike letters (O->0, I/L->1). */
export function normalizeVerificationCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 40) return null;
  const clean = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return CODE_RE.test(clean) ? clean : null;
}

/** 16 characters -> "ABCD-EFGH-JKMN-PQRS" */
export const formatCode = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? code;

/** The public verification link. It carries the certificate id and the code the holder was given, never a hash. */
export function verificationUrl(base: string, certificateId: string, code?: string): string {
  const q = code ? `?code=${encodeURIComponent(code)}` : '';
  return `${base.replace(/#.*$/, '').replace(/\?.*$/, '')}#/verify/${encodeURIComponent(certificateId)}${q}`;
}
