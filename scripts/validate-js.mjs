#!/usr/bin/env node
// Content validator for the JavaScript course (src/content/javascript/topics/*.json).
//
//   node scripts/validate-js.mjs               check everything, run Node.js
//   node scripts/validate-js.mjs js1-t1        check only these topics
//   node scripts/validate-js.mjs --summary     print counts per topic
//
// structure  required fields, ids, counts, option rules, answer keys, no duplicate questions or terms
// real run   every runnable example, every exercise solution and every verified "output" question is run
//            with real Node.js (through the same worker code the editor uses) and the real output must equal the stated output
// Starter code of an exercise must NOT already print the expected output (so it is a real task).

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'src', 'content', 'javascript', 'topics');
const args = process.argv.slice(2);
const SUMMARY = args.includes('--summary');
const only = args.filter((a) => !a.startsWith('--'));

const MIN_QUESTIONS = 15;
const MIN_GLOSSARY = 10;
const KINDS = ['concept', 'trace', 'debug', 'output', 'practical'];
const CATEGORIES = ['Syntax', 'Types', 'Control flow', 'Methods', 'OOP', 'Collections', 'Exceptions', 'I/O', 'Concurrency', 'JVM', 'Tooling', 'Data access', 'Web', 'Design', 'Algorithms', 'Language features'];
const BLOCKS = ['p', 'list', 'code', 'note', 'table'];

const errors = [];
const err = (t, m) => errors.push(`${t}: ${m}`);
const isStr = (v, min = 1) => typeof v === 'string' && v.trim().length >= min;
const isArr = (v) => Array.isArray(v);

const py = spawnSync('node', ['--version'], { encoding: 'utf8' });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'codepath-js-'));
let runs = 0;

const normalize = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');

function runJs(code, stdin = '') {
  const dir = fs.mkdtempSync(path.join(TMP, 'run-'));
  const file = path.join(dir, 'main.js');
  fs.writeFileSync(file, code);
  fs.writeFileSync(path.join(dir, 'in.txt'), stdin);
  runs++;
  const r = spawnSync('node', [path.join(ROOT, 'scripts', 'js-harness.mjs'), file, path.join(dir, 'in.txt')], { cwd: dir, encoding: 'utf8', timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
  if (r.error && r.error.code === 'ETIMEDOUT') return { ok: false, text: 'timed out after 20 s' };
  if (r.status !== 0) return { ok: false, text: (r.stderr || '').trim().split('\n').slice(-3).join(' | ') };
  let j;
  try { j = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { ok: false, text: 'harness gave no result' }; }
  if (j.kind !== 'ok') return { ok: false, text: `${j.kind}: ${j.error}` };
  return { ok: true, out: normalize(j.stdout) };
}

function check(file) {
  const id = path.basename(file, '.json');
  let t;
  try { t = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { err(id, `invalid JSON: ${e.message}`); return null; }
  if (t.id !== id) err(id, `id "${t.id}" must equal the file name`);
  const m = /^js(\d)-t(\d+)$/.exec(t.id || '');
  if (!m) err(id, 'id must look like js1-t1'); else { if (t.level !== Number(m[1])) err(id, 'level does not match id'); if (t.order !== Number(m[2])) err(id, 'order does not match id'); }
  for (const f of ['title', 'summary', 'nextStep']) if (!isStr(t[f], 5)) err(id, `missing ${f}`);
  if (!Number.isInteger(t.minutes) || t.minutes < 5) err(id, 'minutes must be an integer >= 5');
  for (const f of ['objectives', 'intro', 'sections', 'examples', 'mistakes', 'exercises', 'summaryPoints', 'quiz', 'glossary']) if (!isArr(t[f]) || !t[f].length) err(id, `${f} must be a non-empty array`);
  if (isArr(t.objectives) && t.objectives.length < 3) err(id, 'need at least 3 objectives');
  if (isArr(t.sections) && t.sections.length < 4) err(id, 'need at least 4 sections');
  if (isArr(t.examples) && t.examples.length < 3) err(id, 'need at least 3 examples');
  if (isArr(t.exercises) && t.exercises.length < 2) err(id, 'need at least 2 exercises');
  if (isArr(t.mistakes) && t.mistakes.length < 2) err(id, 'need at least 2 common mistakes');
  if (isArr(t.summaryPoints) && t.summaryPoints.length < 4) err(id, 'need at least 4 summary points');

  for (const [i, s] of (t.sections || []).entries()) {
    if (!isStr(s.heading)) err(id, `section ${i} has no heading`);
    if (!isArr(s.body) || !s.body.length) err(id, `section ${i} has no body`);
    for (const b of s.body || []) {
      if (!BLOCKS.includes(b.type)) { err(id, `section ${i}: unknown block type ${b.type}`); continue; }
      if (b.type === 'p' && !isStr(b.text)) err(id, `section ${i}: empty paragraph`);
      if (b.type === 'list' && (!isArr(b.items) || !b.items.length)) err(id, `section ${i}: empty list`);
      if (b.type === 'code' && !isStr(b.code)) err(id, `section ${i}: empty code`);
      if (b.type === 'note' && !['tip', 'warning', 'version'].includes(b.kind)) err(id, `section ${i}: bad note kind`);
      if (b.type === 'table' && (!isArr(b.head) || !isArr(b.rows) || b.rows.some((r) => r.length !== b.head.length))) err(id, `section ${i}: table rows must match head`);
    }
  }

  const seen = new Set();
  for (const e of t.examples || []) {
    const tag = `example ${e.id}`;
    if (!isStr(e.id) || seen.has(e.id)) err(id, `${tag}: missing or duplicate id`);
    seen.add(e.id);
    for (const f of ['title', 'description', 'code']) if (!isStr(e[f])) err(id, `${tag}: missing ${f}`);
    if (e.runnable !== true) { err(id, `${tag}: every JavaScript example must be runnable`); continue; }
    if (!isStr(e.expectedOutput)) { err(id, `${tag}: missing expectedOutput`); continue; }
    const r = runJs(e.code, e.stdin || '');
    if (!r.ok) err(id, `${tag}: program failed: ${r.text}`);
    else if (r.out !== normalize(e.expectedOutput)) err(id, `${tag}: output mismatch.\n   expected: ${JSON.stringify(normalize(e.expectedOutput))}\n   actual:   ${JSON.stringify(r.out)}`);
    if (e.lineByLine) {
      const n = e.code.split('\n').length;
      for (const l of e.lineByLine) {
        const mm = /^(\d+)(?:-(\d+))?$/.exec(l.lines || '');
        if (!mm || Number(mm[1]) > n || Number(mm[2] || mm[1]) > n) err(id, `${tag}: bad lineByLine range "${l.lines}"`);
        if (!isStr(l.text)) err(id, `${tag}: empty lineByLine text`);
      }
    }
  }

  for (const x of t.mistakes || []) for (const f of ['title', 'wrong', 'fix', 'explanation']) if (!isStr(x[f])) err(id, `mistake "${x.title}": missing ${f}`);

  const exIds = new Set();
  for (const x of t.exercises || []) {
    const tag = `exercise ${x.id}`;
    if (!isStr(x.id) || exIds.has(x.id)) err(id, `${tag}: missing or duplicate id`);
    exIds.add(x.id);
    for (const f of ['title', 'prompt', 'starterCode', 'expectedOutput', 'hint', 'solution']) if (!isStr(x[f])) err(id, `${tag}: missing ${f}`);
    if (!isStr(x.solution) || !isStr(x.expectedOutput)) continue;
    const r = runJs(x.solution, x.stdin || '');
    if (!r.ok) err(id, `${tag}: solution failed: ${r.text}`);
    else if (r.out !== normalize(x.expectedOutput)) err(id, `${tag}: solution output mismatch.\n   expected: ${JSON.stringify(normalize(x.expectedOutput))}\n   actual:   ${JSON.stringify(r.out)}`);
    if (isStr(x.starterCode)) {
      const s = runJs(x.starterCode, x.stdin || '');
      if (s.ok && s.out === normalize(x.expectedOutput)) err(id, `${tag}: starter code already prints the expected output`);
    }
  }

  const qs = new Set(); const qid = new Set(); const kinds = new Set(); const diffs = { 1: 0, 2: 0, 3: 0 };
  if (isArr(t.quiz) && t.quiz.length < MIN_QUESTIONS) err(id, `needs at least ${MIN_QUESTIONS} quiz questions (has ${t.quiz.length})`);
  for (const q of t.quiz || []) {
    const tag = `question ${q.id}`;
    if (!isStr(q.id) || qid.has(q.id)) err(id, `${tag}: missing or duplicate id`);
    qid.add(q.id);
    if (!KINDS.includes(q.kind)) err(id, `${tag}: bad kind`); else kinds.add(q.kind);
    if (![1, 2, 3].includes(q.difficulty)) err(id, `${tag}: difficulty must be 1, 2 or 3`); else diffs[q.difficulty]++;
    if (!isStr(q.question, 8)) err(id, `${tag}: question too short`);
    if (qs.has(q.question + (q.code || ''))) err(id, `${tag}: duplicate question`);
    qs.add(q.question + (q.code || ''));
    if (!isArr(q.options) || q.options.length !== 4 || q.options.some((o) => !isStr(o))) { err(id, `${tag}: needs exactly 4 non-empty options`); continue; }
    if (new Set(q.options.map((o) => o.trim())).size !== 4) err(id, `${tag}: options must be different`);
    if (![0, 1, 2, 3].includes(q.answer)) err(id, `${tag}: answer must be 0-3`);
    if (!isStr(q.explanation, 15)) err(id, `${tag}: explanation too short`);
    if (q.verified) {
      if (q.kind !== 'output' || !isStr(q.code)) { err(id, `${tag}: verified is only for output questions that have code`); continue; }
      const r = runJs(q.code, q.stdin || '');
      if (!r.ok) err(id, `${tag}: program failed: ${r.text}`);
      else if (r.out !== normalize(q.options[q.answer])) err(id, `${tag}: correct option "${q.options[q.answer]}" is not the real output ${JSON.stringify(r.out)}`);
      else {
        // a verified question must not have a second option that is also the real output
        if (q.options.some((o, i) => i !== q.answer && normalize(o) === r.out)) err(id, `${tag}: two options equal the real output`);
      }
    }
  }
  if (isArr(t.quiz) && t.quiz.length >= MIN_QUESTIONS) {
    if (!diffs[1] || !diffs[2] || !diffs[3]) err(id, `quiz needs all three difficulty levels (has ${JSON.stringify(diffs)})`);
    if (kinds.size < 3) err(id, 'quiz needs at least 3 different question kinds');
    const dist = [0, 0, 0, 0]; t.quiz.forEach((q) => dist[q.answer]++);
    if (Math.max(...dist) > Math.ceil(t.quiz.length * 0.45)) err(id, `correct answers are too often the same position ${JSON.stringify(dist)}`);
  }

  const terms = new Set();
  if (isArr(t.glossary) && t.glossary.length < MIN_GLOSSARY) err(id, `needs at least ${MIN_GLOSSARY} glossary entries (has ${t.glossary.length})`);
  for (const g of t.glossary || []) {
    if (!isStr(g.term) || !isStr(g.definition, 10)) err(id, `glossary "${g.term}": needs term and definition`);
    if (!CATEGORIES.includes(g.category)) err(id, `glossary "${g.term}": bad category ${g.category}`);
    if (terms.has(String(g.term).toLowerCase())) err(id, `glossary: duplicate term "${g.term}"`);
    terms.add(String(g.term).toLowerCase());
  }
  return t;
}

if (!fs.existsSync(DIR)) { console.log('No JavaScript lessons yet.'); process.exit(0); }
let files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
if (only.length) files = files.filter((f) => only.includes(path.basename(f, '.json')));
const topics = [];
for (const f of files) { const t = check(path.join(DIR, f)); if (t) topics.push(t); }
if (SUMMARY) for (const t of topics) console.log(`${t.id.padEnd(8)} sections ${String(t.sections?.length).padStart(2)}  examples ${t.examples?.length}  exercises ${t.exercises?.length}  quiz ${String(t.quiz?.length).padStart(2)}  glossary ${t.glossary?.length}  ${t.title}`);
fs.rmSync(TMP, { recursive: true, force: true });
if (errors.length) { console.error(`\n${errors.length} problem(s):\n` + errors.map((e) => ' - ' + e).join('\n')); process.exit(1); }
console.log(`\nOK: ${topics.length} JavaScript lesson(s) checked, ${runs} programs run on real Node.js ${py.stdout.trim()}.`);
