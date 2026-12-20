import { describe, expect, it } from 'vitest';
import { hashFromPath, readRoute, writeRoute } from './routeMemory';

const fake = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('routeMemory', () => {
  it('returns to the saved route after a reload', () => {
    const b = fake(); writeRoute('/learn/python?x=1', b); expect(readRoute(b)).toBe('/learn/python?x=1');
  });
  it('falls back to home when nothing or something unsafe is saved', () => {
    const b = fake(); expect(readRoute(b)).toBe('/'); writeRoute('//evil.com', b); expect(readRoute(b)).toBe('/'); expect(readRoute(null)).toBe('/');
  });
  it('maps path-style addresses to the hash router', () => {
    expect(hashFromPath('/dashboard', '', '')).toBe('/#/dashboard');
    expect(hashFromPath('/community/abc', '?a=1', '')).toBe('/#/community/abc?a=1');
    expect(hashFromPath('/', '', '')).toBeNull();
    expect(hashFromPath('/dashboard', '', '#/about')).toBeNull();
    expect(hashFromPath('/favicon.png', '', '')).toBeNull();
  });
});
