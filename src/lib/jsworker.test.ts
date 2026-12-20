import { describe, expect, it } from 'vitest';
import vm from 'node:vm';
import { JS_WORKER_SOURCE } from './runner';

// Runs the exact worker source the editor sends to the browser, inside a Node vm context.
type Result = { type: string; stdout?: string; stderr?: string; error?: string | null; message?: string };
function run(code: string, stdin = ''): Promise<Result> {
  return new Promise((resolve) => {
    const sandbox: Record<string, unknown> = { setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone, postMessage: (r: Result) => resolve(r), addEventListener: () => {} };
    sandbox.self = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(JS_WORKER_SOURCE, sandbox);
    (sandbox.onmessage as (e: unknown) => void)({ data: { code, stdin } });
  });
}

describe('JavaScript worker', () => {
  it('prints with console.log in Node format', async () => {
    const r = await run("console.log('hi', [1, 'a'], { n: 1 }, null, undefined)");
    expect(r.stdout).toBe("hi [ 1, 'a' ] { n: 1 } null undefined\n");
  });
  it('shows the class name of an instance like the browser console', async () => {
    const r = await run('class P { constructor() { this.x = 1; } } console.log(new P(), [new P()])');
    expect(r.stdout).toBe('P { x: 1 } [ P { x: 1 } ]\n');
  });
  it('keeps console.error out of stdout', async () => {
    const r = await run("console.log('a'); console.error('b')");
    expect(r.stdout).toBe('a\n');
    expect(r.stderr).toBe('b\n');
  });
  it('reads input with prompt', async () => {
    const r = await run("const n = prompt('Name? '); console.log(n)", 'Ann\n');
    expect(r.stdout).toBe('Name? Ann\n');
  });
  it('waits for timers and supports top-level await', async () => {
    const r = await run("setTimeout(() => console.log('later'), 5); await Promise.resolve(); console.log('now')");
    expect(r.stdout).toBe('now\nlater\n');
  });
  it('reports syntax errors separately', async () => {
    const r = await run('let x = ;');
    expect(r.type).toBe('syntax');
    expect(r.message).toMatch(/SyntaxError/);
  });
  it('reports runtime errors with earlier output kept', async () => {
    const r = await run("console.log(1); null.x");
    expect(r.stdout).toBe('1\n');
    expect(r.error).toMatch(/TypeError/);
  });
  it('switches network access off', async () => {
    const r = await run('console.log(typeof fetch, typeof XMLHttpRequest)');
    expect(r.stdout).toBe('undefined undefined\n');
  });
});
