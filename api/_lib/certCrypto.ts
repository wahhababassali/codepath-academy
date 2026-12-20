// Server-only certificate cryptography (Node's built-in crypto; no extra packages).
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ALPHABET, formatCode } from './certFormat.js';

function base32(bytes: Uint8Array, chars: number): string {
  let out = '';
  let bits = 0;
  let acc = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5 && out.length < chars) { out += ALPHABET[(acc >>> (bits - 5)) & 31]; bits -= 5; }
    acc &= (1 << bits) - 1;
  }
  return out;
}

/** 120 random bits: CPA-XXXXXX-XXXXXX-XXXXXX-XXXXXX. Not derived from the student or the course. */
export function newCertificateId(): string {
  const s = base32(randomBytes(15), 24);
  return `CPA-${s.slice(0, 6)}-${s.slice(6, 12)}-${s.slice(12, 18)}-${s.slice(18, 24)}`;
}

/** 80 random bits as 16 characters (shown to people as ABCD-EFGH-JKMN-PQRS). */
export function newVerificationCode(): string {
  return base32(randomBytes(10), 16);
}
export { formatCode };

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;
export interface CodeRecord { salt: string; hash: string; at: number }

const derive = (code: string, saltHex: string): Promise<Buffer> =>
  new Promise((resolve, reject) => scrypt(code, Buffer.from(saltHex, 'hex'), 32, SCRYPT, (e, key) => (e ? reject(e) : resolve(key))));

/** A fresh random salt plus the scrypt hash of the code. Only this record is ever stored, never the code. */
export async function makeCodeRecord(code: string, at: number): Promise<CodeRecord> {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: (await derive(code, salt)).toString('hex'), at };
}

const DUMMY_SALT = '00'.repeat(16);

/** True when the code matches any stored record. Always does the same amount of hashing work, even when nothing is stored,
 *  and compares in constant time. */
export async function codeMatches(code: string, records: unknown): Promise<boolean> {
  const list = Array.isArray(records)
    ? records.filter((r): r is CodeRecord => !!r && typeof (r as CodeRecord).salt === 'string' && typeof (r as CodeRecord).hash === 'string' && /^[0-9a-f]{32}$/.test((r as CodeRecord).salt) && /^[0-9a-f]{64}$/.test((r as CodeRecord).hash))
    : [];
  let matched = false;
  for (const r of list.length ? list : [{ salt: DUMMY_SALT, hash: '00'.repeat(32), at: 0 }]) {
    const candidate = await derive(code, r.salt);
    const stored = Buffer.from(r.hash, 'hex');
    if (stored.length === candidate.length && timingSafeEqual(candidate, stored) && list.length) matched = true;
  }
  return matched;
}

/** Rate-limit key for a caller: a hash of the address, so raw addresses are never stored. */
export const callerKey = (address: string): string => createHash('sha256').update(`cpa-cert:${address}`).digest('hex').slice(0, 32);
export const idKey = (certificateId: string): string => createHash('sha256').update(`cpa-cert-id:${certificateId}`).digest('hex').slice(0, 32);
