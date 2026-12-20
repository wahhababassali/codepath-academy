import { describe, expect, it } from 'vitest';
import rules from '../../firestore.rules?raw';
import { MAX_NAME_CHARS, MAX_THUMB_CHARS, publicProfileDoc, validThumb } from './publicProfile';

const block = (path: string) => {
  const start = rules.indexOf(`match ${path}`);
  expect(start, `${path} block exists`).toBeGreaterThan(-1);
  const open = rules.indexOf('{', start + `match ${path}`.length);
  let depth = 0; let i = open;
  for (; i < rules.length; i++) { if (rules[i] === '{') depth++; if (rules[i] === '}' && --depth === 0) break; }
  return rules.slice(start, i + 1);
};
const thumb = `data:image/jpeg;base64,${'A'.repeat(3000)}`;

describe('public profile document', () => {
  it('contains exactly displayName, thumb and updatedAt, never private fields', () => {
    const d = publicProfileDoc('Ada', thumb, 5);
    expect(Object.keys(d).sort()).toEqual(['displayName', 'thumb', 'updatedAt']);
    const hostile = publicProfileDoc('Ada', thumb) as Record<string, unknown>;
    for (const k of ['email', 'bio', 'username', 'photoUrl', 'profilePictureDataUrl', 'uid']) expect(hostile).not.toHaveProperty(k);
  });
  it('truncates names and drops bad or oversized thumbnails', () => {
    expect(publicProfileDoc('x'.repeat(200), null).displayName).toHaveLength(MAX_NAME_CHARS);
    expect(publicProfileDoc('   ', null).displayName).toBe('Learner');
    expect(publicProfileDoc('Ada', 'data:image/png;base64,AAAA').thumb).toBeNull();
    expect(publicProfileDoc('Ada', `data:image/jpeg;base64,${'A'.repeat(MAX_THUMB_CHARS)}`).thumb).toBeNull();
    expect(publicProfileDoc('Ada', 'https://evil.example/x.jpg').thumb).toBeNull();
    expect(validThumb('data:image/jpeg;base64,<script>')).toBe(false);
    expect(validThumb(thumb)).toBe(true);
  });
});

describe('firestore.rules privacy (static inspection of the rules text)', () => {
  const pub = block('/publicProfiles/{uid}');
  it('publicProfiles: only signed-in users read; only the owner writes; whitelisted keys and size caps', () => {
    expect(pub).toMatch(/allow read: if signedIn\(\)/);
    expect(pub).toMatch(/allow create, update: if signedIn\(\)\s*&& request\.auth\.uid == uid/);
    expect(pub).toContain("keys().hasOnly(['displayName', 'thumb', 'updatedAt'])");
    expect(pub).toMatch(/thumb\.size\(\) <= 10000/);
    expect(pub).toContain('data:image/jpeg;base64');
    expect(pub).toMatch(/allow delete: if signedIn\(\) && request\.auth\.uid == uid/);
    expect(pub).not.toMatch(/allow (read|write|create|update|delete)[^;]*if true/);
  });
  it('the private users/{uid} document is still readable only by its owner or the platform owner', () => {
    const users = rules.slice(rules.indexOf('match /users/{uid}'), rules.indexOf('match /users/{uid}') + 400);
    expect(users).toContain('allow read: if isUser(uid) || isPlatformOwner();');
    expect(rules).not.toMatch(/match \/users\/\{uid\}[^}]*allow read: if signedIn\(\);/);
  });
  it('does not open a Firebase Storage rule or weaken the final deny-all', () => {
    expect(rules).not.toMatch(/service firebase\.storage/);
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  });
  it('xpTransactions stay owner-only to create (clients cannot award themselves XP)', () => {
    expect(block('/xpTransactions/{transactionId}')).toMatch(/allow create: if isPlatformOwner\(\)/);
  });
});
