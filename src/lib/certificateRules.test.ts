// STATIC checks of firestore.rules text. They do not run the Rules engine: the emulator suite (rules-tests/) does that.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rules = readFileSync('firestore.rules', 'utf8');
const block = (name: string) => { const a = rules.indexOf(`match /${name}/`); const b = rules.indexOf('\n    match ', a + 10); return rules.slice(a, b); };

describe('certificate rules (text)', () => {
  const certs = block('certificates');
  it('has no public read and no browser-side creation', () => {
    expect(certs).not.toMatch(/allow (get|list|read)[^;]*if true/);
    expect(certs).toContain('allow create: if false;');
  });
  it('lets a student read only certificates whose uid is theirs; only the owner reads everything', () => {
    expect(certs).toMatch(/allow get: if isPlatformOwner\(\) \|\| \(signedIn\(\) && resource\.data\.uid == request\.auth\.uid\)/);
    expect(certs).toMatch(/allow list: if isPlatformOwner\(\) \|\| \(signedIn\(\) && resource\.data\.uid == request\.auth\.uid\)/);
  });
  it('allows only the owner to revoke, and only the revoked fields to change', () => {
    expect(certs).toMatch(/allow update: if isPlatformOwner\(\)[\s\S]*hasOnly\(\['revoked', 'revokedAt'\]\)/);
    expect(certs).not.toContain('verificationCode');
  });
  it('keeps hashes and one-per-course slots in server-only collections', () => {
    expect(block('certificateSecrets')).toContain('allow read, write: if false;');
    expect(block('certificateSlots')).toContain('allow read, write: if false;');
  });
});
