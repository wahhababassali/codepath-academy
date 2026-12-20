// Runs every challenge-eligible exercise solution of a course on the real toolchain and compares the output with
// expectedOutput, and records the ones that really pass in src/content/verifiedExercises.json (the allowlist used by
// code challenges).   npx vite-node scripts/validate-exercises.ts cpp go python javascript
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { codeChoices } from '../src/lib/challenge';
import type { Lang } from '../src/types';

const OUT = 'src/content/verifiedExercises.json';
const verified: Record<string, string[]> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
for (const course of process.argv.slice(2) as Lang[]) {
const norm = (s: string) => s.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();
  const dir = mkdtempSync(join(tmpdir(), `ex-${course}-`));
let pass = 0; const fails: string[] = []; const okRefs: string[] = [];
for (const c of codeChoices(course)) {
  let r;
  if (course === 'cpp') {
    writeFileSync(join(dir, 'a.cpp'), c.exercise.solution);
    const b = spawnSync('g++', ['-std=c++20', '-O0', '-o', join(dir, 'a.out'), join(dir, 'a.cpp')], { encoding: 'utf8' });
    if (b.status !== 0) { fails.push(`${c.ref}: compile error ${b.stderr.split('\n')[0]}`); continue; }
    r = spawnSync(join(dir, 'a.out'), [], { encoding: 'utf8', timeout: 10000 });
  } else if (course === 'go') {
    writeFileSync(join(dir, 'main.go'), c.exercise.solution);
    r = spawnSync('go', ['run', join(dir, 'main.go')], { encoding: 'utf8', timeout: 60000, env: { ...process.env, GOCACHE: join(dir, 'cache'), GOFLAGS: '-mod=mod' } });
  } else if (course === 'python') {
    writeFileSync(join(dir, 'main.py'), c.exercise.solution);
    r = spawnSync('python3', ['-I', join(dir, 'main.py')], { encoding: 'utf8', timeout: 20000 });
  } else if (course === 'javascript') {
    writeFileSync(join(dir, 'main.js'), c.exercise.solution);
    r = spawnSync('node', [join(dir, 'main.js')], { encoding: 'utf8', timeout: 20000 });
  } else { console.error('use cpp, go, python or javascript'); process.exit(2); }
  if (r.status === 0 && norm(r.stdout) === norm(c.exercise.expectedOutput)) { pass++; okRefs.push(c.ref); }
  else fails.push(`${c.ref}: ${r.status === 0 ? `output mismatch` : (r.stderr || '').split('\n')[0]}`);
}
console.log(`${course}: ${pass}/${pass + fails.length} exercise solutions match expectedOutput`);
for (const f of fails) console.log('  FAIL', f);
  verified[course] = okRefs;
}
writeFileSync(OUT, `${JSON.stringify(verified, null, 1)}\n`);
