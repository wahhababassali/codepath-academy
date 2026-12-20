// Runs one JavaScript program exactly the way the editor does: it loads the *same* worker source that
// src/lib/runner.ts sends to the browser's Web Worker and runs it inside a Node vm context.
//   node scripts/js-harness.mjs <program.js> [stdin-file]   prints one JSON line:
//   { kind: 'ok' | 'syntax' | 'runtime', stdout, stderr, error }
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runnerTs = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'runner.ts'), 'utf8');
const m = /JS_WORKER_SOURCE = `([\s\S]*?)`;\n/.exec(runnerTs);
if (!m) { console.error('worker source not found in runner.ts'); process.exit(2); }
const source = new Function('return `' + m[1] + '`')();

const code = fs.readFileSync(process.argv[2], 'utf8');
const stdin = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '';

let result = null;
// A browser worker also has these globals; Node's bare vm context does not.
const sandbox = { setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone, TextEncoder, TextDecoder, URL, URLSearchParams, atob, btoa, postMessage: (r) => { result ??= r; }, addEventListener: () => {} };
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const wait = () => new Promise((r) => { const t = setInterval(() => { if (result) { clearInterval(t); r(); } }, 5); });
sandbox.onmessage({ data: { code, stdin } });
const timer = setTimeout(() => { console.log(JSON.stringify({ kind: 'runtime', stdout: '', stderr: '', error: 'timed out after 5 s' })); process.exit(0); }, 5000);
await wait();
clearTimeout(timer);
const out = result.type === 'syntax'
  ? { kind: 'syntax', stdout: '', stderr: '', error: result.message }
  : { kind: result.error ? 'runtime' : 'ok', stdout: result.stdout, stderr: result.stderr, error: result.error };
console.log(JSON.stringify(out));
process.exit(0);
