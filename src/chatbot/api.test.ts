import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChatHandler, parseMessages, parseTutorContext } from '../../api/chat';
import { fakeStore } from '../../api/_lib/fakeStore';
import type { ServerDeps } from '../../api/_lib/store';

type Out = { code: number; body: unknown };
let fake = fakeStore();
let clock = Date.parse('2026-12-14T10:00:00Z');
const deps = (): ServerDeps => ({
  store: fake.store,
  now: () => clock,
  verify: async (t) => t === 'good-unverified-aaaaaaaaaaaaaaaaaaaa' ? { uid: 'u9', emailVerified: false } : t.startsWith('good-') ? { uid: t.split('-')[1], emailVerified: true } : null,
});
function call(method: string, body: unknown, ip = '1.1.1.1', auth: string | null = 'Bearer good-u1-aaaaaaaaaaaaaaaaaaaa', d: ServerDeps | null = deps()): Promise<Out> {
  return new Promise((resolve) => {
    const out: Out = { code: 0, body: null };
    const res = { status(c: number) { out.code = c; return res; }, json(b: unknown) { out.body = b; resolve(out); } };
    void createChatHandler(() => d)({ method, headers: { 'x-forwarded-for': ip, ...(auth ? { authorization: auth } : {}) }, body }, res);
  });
}
const ok = { messages: [{ role: 'user', content: 'What is a loop?' }] };
const gemini = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });

describe('api/chat', () => {
  beforeEach(() => { fake = fakeStore(); vi.stubGlobal('process', { env: { GEMINI_API_KEY: 'secret-key-123' } }); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('only accepts POST', async () => { expect((await call('GET', ok, '2.0.0.1')).code).toBe(405); });
  it('rejects bad bodies', async () => {
    for (const b of [undefined, {}, { messages: [] }, { messages: 'x' }, { messages: [{ role: 'system', content: 'x' }] },
      { messages: [{ role: 'user', content: 5 }] }, { messages: [{ role: 'assistant', content: 'hi' }] }, { messages: [{ role: 'user', content: '   ' }] },
      { messages: Array.from({ length: 11 }, () => ({ role: 'user', content: 'a' })) }]) {
      expect((await call('POST', b, '2.0.0.2')).code, JSON.stringify(b)).toBe(400);
    }
  });
  it('accepts a JSON string body and trims to 500 characters', () => {
    const m = parseMessages(JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(900) }] }));
    expect(m?.[0].content.length).toBe(500);
  });
  it('accepts course and lesson context only when the lesson belongs to that course', () => {
    expect(parseTutorContext({ context: { courseId: 'cpp', lessonId: 'cpp2-t1', lessonTitle: 'Pointers' } }))
      .toEqual({ courseId: 'cpp', lessonId: 'cpp2-t1', lessonTitle: 'Pointers' });
    expect(parseTutorContext({ context: { courseId: 'cpp', lessonId: 'py2-t1' } })).toBeNull();
    expect(parseTutorContext({ context: { courseId: 'administrator' } })).toBeNull();
  });
  it('returns a generic error when the key is missing, without leaking anything', async () => {
    vi.stubGlobal('process', { env: {} });
    const r = await call('POST', ok, '2.0.0.3');
    expect(r.code).toBe(500); expect(JSON.stringify(r.body)).not.toMatch(/GEMINI|key/i);
  });
  it('calls Gemini with the key header, system instruction and mapped roles, and returns the reply', async () => {
    const f = vi.fn().mockResolvedValue(gemini('A loop repeats code.'));
    vi.stubGlobal('fetch', f);
    const r = await call('POST', { messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }, { role: 'user', content: 'loops?' }] }, '2.0.0.4');
    expect(r).toEqual({ code: 200, body: { reply: 'A loop repeats code.' } });
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/models/gemini-2.5-flash:generateContent');
    expect(url).not.toContain('secret-key-123');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-key-123');
    const sent = JSON.parse(String(init.body));
    expect(sent.contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model', 'user']);
    expect(sent.systemInstruction.parts[0].text).toMatch(/CodePath Assistant/);
    expect(sent.generationConfig).toEqual({ temperature: 0.4, maxOutputTokens: 700 });
  });
  it('includes validated course context with the latest question', async () => {
    const f = vi.fn().mockResolvedValue(gemini('Pointers store addresses.'));
    vi.stubGlobal('fetch', f);
    await call('POST', {
      messages: [{ role: 'user', content: 'What is a pointer?' }],
      context: { courseId: 'cpp', lessonId: 'cpp2-t1', lessonTitle: 'Pointers and references' },
    }, '2.0.0.6');
    const [, init] = f.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(String(init.body));
    expect(sent.contents[0].parts[0].text).toContain('C++; lesson ID: cpp2-t1; lesson title: Pointers and references');
  });
  it('maps upstream failures without exposing details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('quota secret-key-123', { status: 429 })).mockResolvedValueOnce(new Response('boom', { status: 500 })).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [] }), { status: 200 })));
    const a = await call('POST', ok, '2.0.0.5'); const b = await call('POST', ok, '2.0.0.5'); const c = await call('POST', ok, '2.0.0.5'); const d = await call('POST', ok, '2.0.0.5');
    expect([a.code, b.code, c.code, d.code]).toEqual([429, 502, 502, 502]);
    expect(JSON.stringify([a, b, c, d])).not.toContain('secret-key-123');
  });
  it('requires a signed-in, email-verified Firebase user (token verified server-side)', async () => {
    const f = vi.fn().mockResolvedValue(gemini('ok')); vi.stubGlobal('fetch', f);
    expect((await call('POST', ok, '3.0.0.1', null)).code).toBe(401);
    expect((await call('POST', ok, '3.0.0.2', 'Bearer not-a-real-token-aaaaaaaaaaaaaaaa')).code).toBe(401);
    expect((await call('POST', ok, '3.0.0.3', 'Bearer good-unverified-aaaaaaaaaaaaaaaaaaaa')).code).toBe(401);
    expect((await call('POST', ok, '3.0.0.4', 'Basic abc')).code).toBe(401);
    expect(f).not.toHaveBeenCalled(); // Gemini is never reached without authentication
  });
  it('fails closed (503) when the Firebase Admin service account is not configured', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    expect((await call('POST', ok, '3.0.0.5', undefined, null)).code).toBe(503);
    expect(f).not.toHaveBeenCalled();
  });
  it('rejects oversized request bodies', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const big = { messages: [{ role: 'user', content: 'hi' }], pad: 'x'.repeat(20_000) };
    expect((await call('POST', big, '3.0.0.6')).code).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('persists a per-user limit in the shared store, so another server instance sees it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(gemini('ok'))));
    const codes: number[] = [];
    for (let i = 0; i < 14; i++) codes.push((await call('POST', ok, `5.5.5.${i}`)).code); // 14 different IPs, same user
    expect(codes.slice(0, 12).every((c) => c === 200)).toBe(true);
    expect(codes.slice(12)).toEqual([429, 429]);
    expect(fake.docs().get('rateLimits/chat-u1')).toMatchObject({ minCount: 12 });
    expect((await call('POST', ok, '5.5.6.1', 'Bearer good-u2-aaaaaaaaaaaaaaaaaaaa')).code).toBe(200); // other users unaffected
    clock += 61_000;
    expect((await call('POST', ok, '5.5.6.2')).code).toBe(200); // window resets
  });
  it('enforces a daily quota per user', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(gemini('ok'))));
    let ok200 = 0;
    for (let i = 0; i < 160; i++) { clock += 6_000; if ((await call('POST', ok, `6.6.${i % 200}.1`)).code === 200) ok200 += 1; }
    expect(ok200).toBe(150);
  });
  it('limits each caller to 12 requests a minute', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(gemini('ok'))));
    const codes: number[] = [];
    for (let i = 0; i < 14; i++) codes.push((await call('POST', ok, '9.9.9.9', `Bearer good-user${i}-aaaaaaaaaaaaaaaaaaaa`)).code);
    expect(codes.slice(0, 12).every((c) => c === 200)).toBe(true);
    expect(codes.slice(12)).toEqual([429, 429]);
    expect((await call('POST', ok, '9.9.9.8', 'Bearer good-fresh-aaaaaaaaaaaaaaaaaaaa')).code).toBe(200);
  });
});
