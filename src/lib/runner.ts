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
let compilerPromise: Promise<string> | null = null;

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

async function fetchJson(url: string, init: RequestInit | undefined, ms: number): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (res.status === 429) throw new RunnerError('The Java service is busy right now. Wait a few seconds and press Run again.');
    if (!res.ok) throw new RunnerError(`The Java service answered with an error (HTTP ${res.status}). Try again in a moment.`);
    return await res.json();
  } catch (e) {
    if (e instanceof RunnerError) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') throw new RunnerError('The Java service took too long to answer. Check your connection and try again.');
    throw new RunnerError('Could not reach the Java service. Running code needs an internet connection. If you are viewing this page inside a preview in another app, that preview may block outside requests: open the file in the normal browser on your phone (Chrome or Safari) and press Run again.');
  } finally {
    clearTimeout(timer);
  }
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
  if (!json || typeof json !== 'object') throw new RunnerError('The Java service sent a reply this page does not understand.');
  return interpretResult(json, compiler);
}

export function normalizeOutput(s: string): string {
  return s.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');
}
