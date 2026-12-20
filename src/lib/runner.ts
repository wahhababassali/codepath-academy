import type { Lang } from '../types';

// Real Java execution through the public Wandbox service (https://wandbox.org).
//
//   GET  {base}/api/list.json      lists compilers; we pick the newest stable OpenJDK
//   POST {base}/api/compile.json   { compiler, code, stdin, save:false } -> result JSON
//
// Wandbox sends "Access-Control-Allow-Origin: *", so the browser can call it directly and no
// secret key is needed or stored. The entry class must be called Main.
//
// Nothing here simulates Java. If the service cannot be reached, the caller gets a
// RunnerError that says so; it is never turned into fake output.

export type RunOutcome =
  | { kind: 'ok'; stdout: string; stderr: string; compiler: string }
  | { kind: 'compile-error'; message: string; compiler: string }
  | { kind: 'runtime-error'; stdout: string; stderr: string; exitCode: number; compiler: string };

export class RunnerError extends Error {}

const BASE = ((import.meta.env.VITE_WANDBOX_URL as string | undefined) || 'https://wandbox.org').replace(/\/+$/, '');
const FALLBACK_COMPILER = 'openjdk-jdk-21+35';
const FALLBACK_PYTHON = 'cpython-3.12.7';
let compilerPromise: Promise<string> | null = null;
let pythonPromise: Promise<string> | null = null;
let wandboxListPromise: Promise<WandboxCompiler[]> | null = null;
const languageCompilerPromises = new Map<Exclude<Lang, 'java' | 'python' | 'javascript' | 'mysql'>, Promise<string>>();

interface WandboxCompiler {
  name: string;
  language: string;
  version?: string;
}

/** Pick the newest released OpenJDK from the live compiler list (ignores "head" builds). */
export function pickCompiler(list: WandboxCompiler[]): string | null {
  let best: { name: string; major: number } | null = null;
  for (const c of list) {
    if (c.language !== 'Java') continue;
    const m = /^openjdk-(?:jdk-)?(\d+)/.exec(c.name);
    if (!m || /head/i.test(c.name)) continue;
    const major = Number(m[1]);
    if (!best || major > best.major) best = { name: c.name, major };
  }
  return best ? best.name : null;
}

/** Pick the newest released CPython (3.x) from the live compiler list (ignores "head" builds). */
export function pickPython(list: WandboxCompiler[]): string | null {
  let best: { name: string; v: number[] } | null = null;
  for (const c of list) {
    if (c.language !== 'Python') continue;
    const m = /^cpython-(\d+)\.(\d+)\.(\d+)$/.exec(c.name);
    if (!m) continue;
    const v = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!best || v[0] > best.v[0] || (v[0] === best.v[0] && (v[1] > best.v[1] || (v[1] === best.v[1] && v[2] > best.v[2])))) best = { name: c.name, v };
  }
  return best ? best.name : null;
}

const WANDBOX_LANGUAGES: Record<Exclude<Lang, 'java' | 'python' | 'javascript' | 'mysql'>, string> = {
  cpp: 'C++',
  csharp: 'C#',
  kotlin: 'Kotlin',
  go: 'Go',
};

export function pickWandboxCompiler(
  list: WandboxCompiler[],
  language: keyof typeof WANDBOX_LANGUAGES,
): string | null {
  const candidates = list.filter((compiler) =>
    compiler.language === WANDBOX_LANGUAGES[language] && !/head|snapshot|trunk/i.test(compiler.name),
  );
  candidates.sort((a, b) => {
    const av = a.name.match(/\d+(?:\.\d+)+/g)?.join('.').split('.').map(Number) ?? [];
    const bv = b.name.match(/\d+(?:\.\d+)+/g)?.join('.').split('.').map(Number) ?? [];
    for (let i = 0; i < Math.max(av.length, bv.length); i += 1) {
      const difference = (bv[i] ?? 0) - (av[i] ?? 0);
      if (difference) return difference;
    }
    return a.name.localeCompare(b.name);
  });
  return candidates[0]?.name ?? null;
}

async function fetchJson(url: string, init: RequestInit | undefined, ms: number): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (res.status === 429) throw new RunnerError('The code-running service is busy right now. Wait a few seconds and press Run again.');
    if (!res.ok) throw new RunnerError(`The code-running service answered with an error (HTTP ${res.status}). Try again in a moment.`);
    return await res.json();
  } catch (e) {
    if (e instanceof RunnerError) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') throw new RunnerError('The code-running service took too long to answer. Check your connection and try again.');
    throw new RunnerError('Could not reach the code-running service. Running code needs an internet connection. If you are viewing this page inside a preview in another app, that preview may block outside requests: open the file in the normal browser on your phone (Chrome or Safari) and press Run again.');
  } finally {
    clearTimeout(timer);
  }
}

function getWandboxList(): Promise<WandboxCompiler[]> {
  if (!wandboxListPromise) {
    wandboxListPromise = fetchJson(`${BASE}/api/list.json`, undefined, 15000)
      .then((list) => Array.isArray(list) ? list.filter((item): item is WandboxCompiler =>
        Boolean(item && typeof item === 'object'
          && typeof (item as WandboxCompiler).name === 'string'
          && typeof (item as WandboxCompiler).language === 'string'),
      ) : [])
      .catch((error: unknown) => {
        wandboxListPromise = null;
        throw error;
      });
  }
  return wandboxListPromise;
}

function getLanguageCompiler(language: keyof typeof WANDBOX_LANGUAGES): Promise<string> {
  const cached = languageCompilerPromises.get(language);
  if (cached) return cached;
  const promise = getWandboxList().then((list) => {
    const compiler = pickWandboxCompiler(list, language);
    if (!compiler) throw new RunnerError(`Wandbox does not currently list a stable ${WANDBOX_LANGUAGES[language]} compiler.`);
    return compiler;
  }).catch((error: unknown) => {
    languageCompilerPromises.delete(language);
    throw error;
  });
  languageCompilerPromises.set(language, promise);
  return promise;
}

function getCompiler(): Promise<string> {
  if (!compilerPromise) {
    compilerPromise = fetchJson(`${BASE}/api/list.json`, undefined, 15000)
      .then((list) => (Array.isArray(list) ? pickCompiler(list as WandboxCompiler[]) : null) || FALLBACK_COMPILER)
      .catch(() => {
        compilerPromise = null; // allow a retry next time
        return FALLBACK_COMPILER;
      });
  }
  return compilerPromise;
}

function getPython(): Promise<string> {
  if (!pythonPromise) {
    pythonPromise = fetchJson(`${BASE}/api/list.json`, undefined, 15000)
      .then((list) => (Array.isArray(list) ? pickPython(list as WandboxCompiler[]) : null) || FALLBACK_PYTHON)
      .catch(() => {
        pythonPromise = null;
        return FALLBACK_PYTHON;
      });
  }
  return pythonPromise;
}

interface WandboxResult {
  status?: string | number;
  signal?: string;
  compiler_error?: string;
  compiler_message?: string;
  program_output?: string;
  program_error?: string;
  program_message?: string;
}

/** Turn Wandbox's JSON into a typed outcome. Exported so it can be unit tested. */
export function interpretResult(r: WandboxResult, compiler: string): RunOutcome {
  const status = Number(r.status ?? 0);
  const stdout = r.program_output ?? '';
  const stderr = r.program_error ?? '';
  const compilerText = (r.compiler_error || '').trim();
  const ranProgram = stdout !== '' || stderr !== '' || (r.program_message ?? '') !== '';
  if (compilerText && !ranProgram && status !== 0) return { kind: 'compile-error', message: compilerText, compiler };
  if (status !== 0 || r.signal) {
    return { kind: 'runtime-error', stdout, stderr: stderr || r.signal || `The program exited with status ${status}.`, exitCode: status, compiler };
  }
  return { kind: 'ok', stdout, stderr, compiler };
}

/**
 * Wandbox saves the program as prog.java, and javac rejects a *public* top-level class whose name
 * differs from the file name. Lessons teach `public class Main`, so the word `public` is dropped from
 * top-level type declarations (column 0 only) before sending. Nothing else changes, so error line
 * numbers still match what the learner typed.
 */
export function prepareForWandbox(code: string): string {
  return code.replace(/^public(\s+(?:(?:final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\b)/gm, (_m, rest: string) => rest.replace(/^\s+/, ''));
}

export async function runJava(code: string, stdin = ''): Promise<RunOutcome> {
  const compiler = await getCompiler();
  const body = JSON.stringify({ compiler, code: prepareForWandbox(code), stdin, save: false });
  const json = (await fetchJson(`${BASE}/api/compile.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 45000)) as WandboxResult;
  if (!json || typeof json !== 'object') throw new RunnerError('The code-running service sent a reply this page does not understand.');
  return interpretResult(json, compiler);
}

/** Run a Python 3 program on a real CPython through Wandbox. Nothing is simulated. */
export async function runPython(code: string, stdin = ''): Promise<RunOutcome> {
  const compiler = await getPython();
  const body = JSON.stringify({ compiler, code, stdin, save: false });
  const json = (await fetchJson(`${BASE}/api/compile.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 45000)) as WandboxResult;
  if (!json || typeof json !== 'object') throw new RunnerError('The Python service sent a reply this page does not understand.');
  return interpretResult(json, compiler);
}

async function runWandboxLanguage(
  language: keyof typeof WANDBOX_LANGUAGES,
  code: string,
  stdin = '',
): Promise<RunOutcome> {
  const compiler = await getLanguageCompiler(language);
  const body = JSON.stringify({ compiler, code, stdin, save: false });
  const json = (await fetchJson(`${BASE}/api/compile.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 45000)) as WandboxResult;
  if (!json || typeof json !== 'object') throw new RunnerError('The code-running service sent a reply this page does not understand.');
  return interpretResult(json, compiler);
}

export const runCpp = (code: string, stdin = ''): Promise<RunOutcome> => runWandboxLanguage('cpp', code, stdin);
export const runCSharp = (code: string, stdin = ''): Promise<RunOutcome> => runWandboxLanguage('csharp', code, stdin);
export const runKotlin = (code: string, stdin = ''): Promise<RunOutcome> => runWandboxLanguage('kotlin', code, stdin);
export const runGo = (code: string, stdin = ''): Promise<RunOutcome> => runWandboxLanguage('go', code, stdin);

// ---- JavaScript: runs in the learner's own browser, in a Web Worker --------------------------------
// No network and no service: the code never leaves the page. The worker has no DOM, and fetch,
// XMLHttpRequest, WebSocket and importScripts are removed. A run is stopped after 5 seconds.

export const JS_WORKER_SOURCE = `
'use strict';
const send = (m) => self.postMessage(m);
let out = '', err = '';
const fmt = (v) => {
  if (typeof v === 'string') return v;
  if (typeof v === 'function') return String(v);
  if (typeof v === 'symbol' || typeof v === 'bigint') return v.toString() + (typeof v === 'bigint' ? 'n' : '');
  if (v instanceof Error) return v.name + ': ' + v.message;
  try {
    if (v === undefined) return 'undefined';
    if (v === null || typeof v !== 'object') return String(v);
    const seen = new WeakSet();
    const show = (x, depth, inArr) => {
      if (typeof x === 'string') return inArr !== 'top' ? "'" + x + "'" : x;
      if (x === null || typeof x !== 'object') return typeof x === 'function' ? '[Function]' : typeof x === 'bigint' ? x + 'n' : String(x);
      if (seen.has(x)) return '[Circular]';
      if (depth > 2) return Array.isArray(x) ? '[Array]' : '[Object]';
      seen.add(x);
      let r;
      if (Array.isArray(x)) r = x.length ? '[ ' + x.map((i) => show(i, depth + 1, 'in')).join(', ') + ' ]' : '[]';
      else if (x instanceof Map) r = 'Map(' + x.size + ') { ' + [...x].map(([k, v2]) => show(k, depth + 1, 'in') + ' => ' + show(v2, depth + 1, 'in')).join(', ') + ' }';
      else if (x instanceof Set) r = 'Set(' + x.size + ') { ' + [...x].map((i) => show(i, depth + 1, 'in')).join(', ') + ' }';
      else if (x instanceof Date) r = x.toISOString();
      else { const pr = Object.getPrototypeOf(x); const cn = pr && pr.constructor && pr.constructor.name; const pre = cn && cn !== 'Object' ? cn + ' ' : ''; const k = Object.keys(x); r = k.length ? pre + '{ ' + k.map((n) => (/^[A-Za-z_$][\\w$]*$/.test(n) ? n : "'" + n + "'") + ': ' + show(x[n], depth + 1, 'in')).join(', ') + ' }' : pre + '{}'; }
      seen.delete(x);
      return r;
    };
    return show(v, 0, 'top');
  } catch (e) { return String(v); }
};
const line = (args) => args.map(fmt).join(' ') + '\\n';
const con = {
  log: (...a) => { out += line(a); }, info: (...a) => { out += line(a); }, debug: (...a) => { out += line(a); },
  warn: (...a) => { err += line(a); }, error: (...a) => { err += line(a); },
  table: (v) => { out += fmt(v) + '\\n'; },
};
self.console = con;
for (const n of ['fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'EventSource', 'indexedDB', 'caches']) { try { self[n] = undefined; } catch (e) {} }
let pending = 0;
const st = self.setTimeout, si = self.setInterval, ci = self.clearInterval, ct = self.clearTimeout;
const timers = new Map();
self.setTimeout = (fn, ms, ...a) => { pending++; const id = st(() => { timers.delete(id); try { typeof fn === 'function' && fn(...a); } catch (e) { fail(e); } finally { pending--; check(); } }, Math.min(Number(ms) || 0, 4000)); timers.set(id, 't'); return id; };
self.clearTimeout = (id) => { if (timers.get(id) === 't') { timers.delete(id); pending--; } ct(id); check(); };
self.setInterval = (fn, ms, ...a) => { pending++; const id = si(() => { try { typeof fn === 'function' && fn(...a); } catch (e) { fail(e); } }, Math.max(Number(ms) || 0, 1)); timers.set(id, 'i'); return id; };
self.clearInterval = (id) => { if (timers.get(id) === 'i') { timers.delete(id); pending--; } ci(id); check(); };
let input = [];
self.prompt = (msg) => { if (msg !== undefined) out += String(msg); return input.length ? input.shift() : null; };
let main = false, done = false, failed = null;
function finish() { if (done) return; done = true; send({ type: 'done', stdout: out, stderr: err, error: failed }); }
function check() { if (main && pending <= 0 && !done) finish(); }
function fail(e) { if (!failed) failed = e && e.stack ? String(e.name + ': ' + e.message) : String(e); finish(); }
self.addEventListener('unhandledrejection', (ev) => { ev.preventDefault && ev.preventDefault(); fail(ev.reason); });
self.onmessage = async (ev) => {
  input = String(ev.data.stdin || '').split('\\n');
  if (input.length && input[input.length - 1] === '') input.pop();
  let fn;
  try { fn = new (Object.getPrototypeOf(async function () {}).constructor)('"use strict";\\n' + ev.data.code); }
  catch (e) { send({ type: 'syntax', message: e.name + ': ' + e.message }); return; }
  try { await fn(); } catch (e) { fail(e); return; }
  main = true; check();
};
`;

export function runJavaScript(code: string, stdin = ''): Promise<RunOutcome> {
  const compiler = 'JavaScript in your browser';
  return new Promise((resolve, reject) => {
    let worker: Worker;
    let url = '';
    try {
      url = URL.createObjectURL(new Blob([JS_WORKER_SOURCE], { type: 'text/javascript' }));
      worker = new Worker(url);
    } catch {
      if (url) URL.revokeObjectURL(url);
      reject(new RunnerError('This browser would not start the JavaScript runner. Try a current Chrome, Edge, Firefox or Safari.'));
      return;
    }
    const cleanup = () => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); };
    const timer = setTimeout(() => {
      cleanup();
      resolve({ kind: 'runtime-error', stdout: '', stderr: 'Stopped: the program ran for more than 5 seconds. Is there a loop that never ends?', exitCode: 1, compiler });
    }, 5000);
    worker.onmessage = (ev: MessageEvent) => {
      const d = ev.data as { type: string; stdout?: string; stderr?: string; error?: string | null; message?: string };
      cleanup();
      if (d.type === 'syntax') resolve({ kind: 'compile-error', message: d.message ?? 'SyntaxError', compiler });
      else if (d.error) resolve({ kind: 'runtime-error', stdout: d.stdout ?? '', stderr: (d.stderr ?? '') + d.error, exitCode: 1, compiler });
      else resolve({ kind: 'ok', stdout: d.stdout ?? '', stderr: d.stderr ?? '', compiler });
    };
    worker.onerror = (ev) => { cleanup(); resolve({ kind: 'runtime-error', stdout: '', stderr: ev.message || 'The program stopped with an error.', exitCode: 1, compiler }); };
    worker.postMessage({ code, stdin });
  });
}

export type RunLanguage = Lang;
export const runCode = (language: RunLanguage, code: string, stdin = ''): Promise<RunOutcome> => {
  if (language === 'python') return runPython(code, stdin);
  if (language === 'javascript') return runJavaScript(code, stdin);
  if (language === 'cpp') return runCpp(code, stdin);
  if (language === 'csharp') return runCSharp(code, stdin);
  if (language === 'kotlin') return runKotlin(code, stdin);
  if (language === 'go') return runGo(code, stdin);
  if (language === 'mysql') return Promise.reject(new RunnerError('A MySQL-compatible SQL engine is not available in this app. Your query was not sent or run.'));
  return runJava(code, stdin);
};

export function normalizeOutput(s: string): string {
  return s.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');
}
