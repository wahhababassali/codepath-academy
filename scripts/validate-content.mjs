#!/usr/bin/env node
// Content validator for CodePath Academy.
//
//   node scripts/validate-content.mjs                 check everything, run Java
//   node scripts/validate-content.mjs --no-java       structure only (fast)
//   node scripts/validate-content.mjs l1-t1 l2-t3     check only these topics
//   node scripts/validate-content.mjs --summary       print counts per topic
//
// What it checks
//   structure   every required field, ids, counts, option rules, answer keys
//   java        every runnable example, exercise solution and verified "output"
//               question is compiled with javac and run with java, and the real
//               output must equal the stated output
//   curriculum  35 topics, correct count per level, 20+ questions and 15+ glossary
//               entries per topic, no duplicate questions or terms

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'src', 'content', 'topics');
const args = process.argv.slice(2);
const NO_JAVA = args.includes('--no-java');
const SUMMARY = args.includes('--summary');
const only = args.filter((a) => !a.startsWith('--'));

const LEVEL_COUNTS = { 1: 7, 2: 7, 3: 6, 4: 5, 5: 6, 6: 4 };
const MIN_QUESTIONS = 20;
const MIN_GLOSSARY = 15;
const KINDS = ['concept', 'trace', 'debug', 'output', 'practical'];
const CATEGORIES = ['Syntax', 'Types', 'Control flow', 'Methods', 'OOP', 'Collections', 'Exceptions', 'I/O', 'Concurrency', 'JVM', 'Tooling', 'Data access', 'Web', 'Design', 'Algorithms', 'Language features'];
const BLOCKS = ['p', 'list', 'code', 'note', 'table'];

const errors = [];
const warnings = [];
const err = (topic, msg) => errors.push(`${topic}: ${msg}`);
const warn = (topic, msg) => warnings.push(`${topic}: ${msg}`);

const isStr = (v, min = 1) => typeof v === 'string' && v.trim().length >= min;
const isArr = (v) => Array.isArray(v);

/* ------------------------------------------------------------------ Java */

const cleanEnv = { ...process.env };
delete cleanEnv.JAVA_TOOL_OPTIONS;
delete cleanEnv._JAVA_OPTIONS;

let javaOk = false;
if (!NO_JAVA) {
  const v = spawnSync('javac', ['-version'], { env: cleanEnv, encoding: 'utf8' });
  javaOk = v.status === 0;
  if (!javaOk) {
    console.error('javac was not found. Install a JDK (17 or newer) or run with --no-java.');
    process.exit(2);
  }
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'codepath-'));
let javaRuns = 0;

function normalize(s) {
  return String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/^\n+|\n+$/g, '');
}

/** Compile and run a single-file program whose class is Main. */
function runJava(code, stdin = '') {
  const dir = fs.mkdtempSync(path.join(TMP, 'run-'));
  fs.writeFileSync(path.join(dir, 'Main.java'), code);
  const c = spawnSync('javac', ['-encoding', 'UTF-8', '-d', dir, path.join(dir, 'Main.java')], { env: cleanEnv, encoding: 'utf8', timeout: 60000 });
  javaRuns++;
  if (c.status !== 0) return { ok: false, stage: 'compile', text: (c.stderr || c.stdout || '').trim().split('\n').slice(0, 6).join(' | ') };
  const r = spawnSync('java', ['-cp', dir, 'Main'], { env: cleanEnv, encoding: 'utf8', input: stdin, timeout: 20000, maxBuffer: 4 * 1024 * 1024 });
  if (r.error && r.error.code === 'ETIMEDOUT') return { ok: false, stage: 'run', text: 'timed out after 20 s' };
  if (r.status !== 0) return { ok: false, stage: 'run', text: (r.stderr || '').trim().split('\n').slice(0, 4).join(' | ') };
  return { ok: true, out: normalize(r.stdout) };
}

function checkJavaShape(topic, where, code) {
  if (!/public\s+class\s+Main\b/.test(code)) err(topic, `${where}: runnable code must declare "public class Main"`);
  if (!/public\s+static\s+void\s+main\s*\(/.test(code)) err(topic, `${where}: runnable code must have public static void main`);
  if (/^\s*package\s/m.test(code)) err(topic, `${where}: runnable code must not declare a package`);
}

/* ------------------------------------------------------------- structure */

const allQuestionText = new Map(); // normalized question text -> topic id
const allTerms = new Map(); // lower-cased term -> topic id (only warns on exact repeats)
const seenIds = new Set();

function checkBlock(t, where, b) {
  if (!b || typeof b !== 'object' || !BLOCKS.includes(b.type)) return err(t, `${where}: unknown block type`);
  if (b.type === 'p' && !isStr(b.text, 10)) err(t, `${where}: empty paragraph`);
  if (b.type === 'list' && (!isArr(b.items) || b.items.length < 2 || !b.items.every((x) => isStr(x)))) err(t, `${where}: list needs 2+ non-empty items`);
  if (b.type === 'code' && !isStr(b.code, 3)) err(t, `${where}: empty code block`);
  if (b.type === 'note' && (!['tip', 'warning', 'version'].includes(b.kind) || !isStr(b.text, 10))) err(t, `${where}: bad note`);
  if (b.type === 'table') {
    if (!isArr(b.head) || b.head.length < 2 || !isArr(b.rows) || b.rows.length < 1) err(t, `${where}: table needs a head and rows`);
    else if (b.rows.some((r) => !isArr(r) || r.length !== b.head.length)) err(t, `${where}: every table row must have ${b.head.length} cells`);
  }
}

function checkTopic(file, topic) {
  const t = topic && topic.id ? topic.id : file;
  if (!topic || typeof topic !== 'object') return err(t, 'file is not a JSON object');

  const m = /^l([1-6])-t([1-9])$/.exec(topic.id || '');
  if (!m) err(t, 'id must look like "l1-t1"');
  else {
    if (topic.level !== Number(m[1])) err(t, `level ${topic.level} does not match id`);
    if (topic.order !== Number(m[2])) err(t, `order ${topic.order} does not match id`);
    if (Number(m[2]) > LEVEL_COUNTS[m[1]]) err(t, `level ${m[1]} only has ${LEVEL_COUNTS[m[1]]} topics`);
    if (file !== `${topic.id}.json`) err(t, `file name must be ${topic.id}.json`);
  }
  if (!isStr(topic.title, 5)) err(t, 'title missing');
  if (!isStr(topic.summary, 30)) err(t, 'summary must be a real sentence (30+ characters)');
  if (!Number.isInteger(topic.minutes) || topic.minutes < 5 || topic.minutes > 90) err(t, 'minutes must be 5 to 90');
  if (topic.javaVersion !== undefined && !isStr(topic.javaVersion)) err(t, 'javaVersion must be a string when present');

  if (!isArr(topic.objectives) || topic.objectives.length < 3 || topic.objectives.length > 7 || !topic.objectives.every((o) => isStr(o, 10))) err(t, 'objectives: 3 to 7 items');
  if (!isArr(topic.intro) || topic.intro.length < 1 || !topic.intro.every((p) => isStr(p, 40))) err(t, 'intro: at least 1 paragraph of 40+ characters');

  // sections
  if (!isArr(topic.sections) || topic.sections.length < 3) err(t, 'sections: at least 3');
  else {
    let words = 0;
    topic.sections.forEach((s, i) => {
      if (!isStr(s.heading, 3)) err(t, `section ${i + 1}: heading missing`);
      if (!isArr(s.body) || s.body.length < 1) return err(t, `section ${i + 1}: body missing`);
      s.body.forEach((b, j) => {
        checkBlock(t, `section ${i + 1} block ${j + 1}`, b);
        if (b.type === 'p') words += b.text.split(/\s+/).length;
        if (b.type === 'list') words += b.items.join(' ').split(/\s+/).length;
      });
    });
    topic.intro && (words += topic.intro.join(' ').split(/\s+/).length);
    if (words < 350) err(t, `lesson text is too thin (${words} words, need 350+)`);
  }

  // examples
  const exIds = new Set();
  if (!isArr(topic.examples) || topic.examples.length < 2) err(t, 'examples: at least 2');
  else {
    topic.examples.forEach((e, i) => {
      const w = `example ${e.id || i + 1}`;
      if (!isStr(e.id) || exIds.has(e.id)) err(t, `${w}: id missing or duplicated`);
      exIds.add(e.id);
      if (!isStr(e.title, 3) || !isStr(e.description, 20)) err(t, `${w}: title or description missing`);
      if (!isStr(e.code, 10)) return err(t, `${w}: code missing`);
      if (typeof e.runnable !== 'boolean') return err(t, `${w}: runnable must be true or false`);
      if (e.runnable) {
        checkJavaShape(t, w, e.code);
        if (typeof e.expectedOutput !== 'string') err(t, `${w}: runnable examples need expectedOutput`);
        if (javaOk && typeof e.expectedOutput === 'string') {
          const r = runJava(e.code, e.stdin || '');
          if (!r.ok) err(t, `${w}: ${r.stage} failed: ${r.text}`);
          else if (r.out !== normalize(e.expectedOutput)) err(t, `${w}: output differs.\n      expected: ${JSON.stringify(normalize(e.expectedOutput))}\n      actual:   ${JSON.stringify(r.out)}`);
        }
      } else {
        if (!isStr(e.requires, 10)) err(t, `${w}: non-runnable examples must say what they require`);
        // Optional: code that needs a real machine (sockets, files) but still runs on a plain JDK.
        // It is compiled and run here so its output is verified, but the site marks it "run on your computer".
        if (e.verifiedLocally) {
          checkJavaShape(t, w, e.code);
          if (typeof e.expectedOutput !== 'string') err(t, `${w}: verifiedLocally examples need expectedOutput`);
          else if (javaOk) {
            const r = runJava(e.code, e.stdin || '');
            if (!r.ok) err(t, `${w}: ${r.stage} failed: ${r.text}`);
            else if (r.out !== normalize(e.expectedOutput)) err(t, `${w}: output differs.\n      expected: ${JSON.stringify(normalize(e.expectedOutput))}\n      actual:   ${JSON.stringify(r.out)}`);
          }
        }
      }
      if (e.lineByLine !== undefined) {
        const lines = e.code.split('\n').length;
        if (!isArr(e.lineByLine) || e.lineByLine.length < 1) err(t, `${w}: lineByLine must be a non-empty array`);
        else e.lineByLine.forEach((n) => {
          const mm = /^(\d+)(?:-(\d+))?$/.exec(String(n.lines));
          if (!mm || Number(mm[1]) < 1 || Number(mm[mm[2] ? 2 : 1]) > lines) err(t, `${w}: lineByLine range "${n.lines}" is outside the ${lines} code lines`);
          if (!isStr(n.text, 8)) err(t, `${w}: lineByLine text missing`);
        });
      }
    });
    const runnable = topic.examples.filter((e) => e.runnable).length;
    const lbl = topic.examples.filter((e) => isArr(e.lineByLine)).length;
    if (lbl < 1) err(t, 'at least one example needs lineByLine notes');
    if (runnable < 1 && !['l5-t1', 'l5-t2', 'l5-t3', 'l5-t4', 'l5-t5', 'l5-t6'].includes(t)) err(t, 'at least one example must be runnable');
  }

  // mistakes
  if (!isArr(topic.mistakes) || topic.mistakes.length < 2) err(t, 'mistakes: at least 2');
  else topic.mistakes.forEach((x, i) => {
    if (!isStr(x.title, 5) || !isStr(x.wrong, 3) || !isStr(x.fix, 3) || !isStr(x.explanation, 20)) err(t, `mistake ${i + 1}: needs title, wrong, fix and explanation`);
    if (isStr(x.wrong) && isStr(x.fix) && x.wrong.trim() === x.fix.trim()) err(t, `mistake ${i + 1}: wrong and fix are identical`);
  });

  // exercises
  const exerciseIds = new Set();
  if (!isArr(topic.exercises) || topic.exercises.length < 2) err(t, 'exercises: at least 2');
  else topic.exercises.forEach((x, i) => {
    const w = `exercise ${x.id || i + 1}`;
    if (!isStr(x.id) || exerciseIds.has(x.id)) err(t, `${w}: id missing or duplicated`);
    exerciseIds.add(x.id);
    if (!isStr(x.title, 3) || !isStr(x.prompt, 30) || !isStr(x.hint, 10)) err(t, `${w}: title, prompt or hint missing`);
    if (!isStr(x.starterCode, 10) || !isStr(x.solution, 10)) return err(t, `${w}: starterCode or solution missing`);
    if (typeof x.expectedOutput !== 'string' || !x.expectedOutput.trim()) return err(t, `${w}: expectedOutput missing`);
    checkJavaShape(t, `${w} starterCode`, x.starterCode);
    checkJavaShape(t, `${w} solution`, x.solution);
    if (normalize(x.starterCode) === normalize(x.solution)) err(t, `${w}: starterCode equals the solution`);
    if (javaOk) {
      const r = runJava(x.solution, x.stdin || '');
      if (!r.ok) err(t, `${w}: solution ${r.stage} failed: ${r.text}`);
      else if (r.out !== normalize(x.expectedOutput)) err(t, `${w}: solution output differs.\n      expected: ${JSON.stringify(normalize(x.expectedOutput))}\n      actual:   ${JSON.stringify(r.out)}`);
    }
  });

  if (!isArr(topic.summaryPoints) || topic.summaryPoints.length < 3 || !topic.summaryPoints.every((s) => isStr(s, 10))) err(t, 'summaryPoints: at least 3');
  if (!isStr(topic.nextStep, 30)) err(t, 'nextStep missing');

  // quiz
  const qs = topic.quiz;
  if (!isArr(qs) || qs.length < MIN_QUESTIONS) err(t, `quiz: need ${MIN_QUESTIONS}+ questions, found ${isArr(qs) ? qs.length : 0}`);
  if (isArr(qs)) {
    const ids = new Set();
    const answerCount = [0, 0, 0, 0];
    const kindCount = Object.fromEntries(KINDS.map((k) => [k, 0]));
    const diff = { 1: 0, 2: 0, 3: 0 };
    qs.forEach((q, i) => {
      const w = `question ${q.id || i + 1}`;
      if (!isStr(q.id) || ids.has(q.id)) err(t, `${w}: id missing or duplicated`);
      ids.add(q.id);
      if (!KINDS.includes(q.kind)) err(t, `${w}: kind must be one of ${KINDS.join(', ')}`);
      else kindCount[q.kind]++;
      if (![1, 2, 3].includes(q.difficulty)) err(t, `${w}: difficulty must be 1, 2 or 3`);
      else diff[q.difficulty]++;
      if (!isStr(q.question, 15)) err(t, `${w}: question text too short`);
      if (!isArr(q.options) || q.options.length !== 4 || !q.options.every((o) => isStr(o))) return err(t, `${w}: needs exactly 4 non-empty options`);
      if (new Set(q.options.map((o) => o.trim())).size !== 4) err(t, `${w}: options must all be different`);
      if (q.options.some((o) => /\b(all|none) of the above\b|\bboth [a-d] and [a-d]\b/i.test(o))) err(t, `${w}: avoid "all/none of the above" and "both A and B" options`);
      if (![0, 1, 2, 3].includes(q.answer)) return err(t, `${w}: answer must be 0, 1, 2 or 3`);
      answerCount[q.answer]++;
      if (!isStr(q.explanation, 25)) err(t, `${w}: explanation too short`);
      if (q.code !== undefined && !isStr(q.code, 5)) err(t, `${w}: code must be non-empty when present`);
      const key = normalize(q.question + '\n' + (q.code || '')).toLowerCase();
      if (allQuestionText.has(key)) err(t, `${w}: duplicates a question in ${allQuestionText.get(key)}`);
      else allQuestionText.set(key, t);
      // longest-option giveaway: the correct option should not be the longest in more than ~60% of questions (checked below)
      if (q.verified) {
        if (q.kind !== 'output' || !isStr(q.code)) err(t, `${w}: "verified" only applies to output questions that include code`);
        else {
          checkJavaShape(t, w, q.code);
          if (javaOk) {
            const r = runJava(q.code, '');
            if (!r.ok) err(t, `${w}: ${r.stage} failed: ${r.text}`);
            else if (r.out !== normalize(q.options[q.answer])) err(t, `${w}: marked correct "${q.options[q.answer]}" but the program printed ${JSON.stringify(r.out)}`);
          }
        }
      }
    });
    answerCount.forEach((c, i) => { if (qs.length >= 20 && (c < 3 || c > 9)) err(t, `answer key is lopsided: option ${i + 1} is correct ${c} times of ${qs.length} (aim for 4-7)`); });
    const longest = qs.filter((q) => isArr(q.options) && q.options.length === 4 && q.options.every((o) => typeof o === 'string') && q.options[q.answer].length === Math.max(...q.options.map((o) => o.length))).length;
    if (qs.length >= 20 && longest / qs.length > 0.55) warn(t, `the correct option is the longest in ${longest} of ${qs.length} questions; make distractors more detailed`);
    if (qs.length >= 20) {
      if (kindCount.concept < 4) err(t, 'quiz needs at least 4 concept questions');
      if (kindCount.trace + kindCount.output < 4) err(t, 'quiz needs at least 4 trace/output questions');
      if (kindCount.debug < 2) err(t, 'quiz needs at least 2 debug questions');
      if (kindCount.practical < 2) err(t, 'quiz needs at least 2 practical questions');
      if (diff[1] < 4 || diff[2] < 5 || diff[3] < 3) err(t, `difficulty mix is off (${diff[1]} easy, ${diff[2]} medium, ${diff[3]} hard); need 4+, 5+, 3+`);
      const firstHalf = qs.slice(0, 10).reduce((n, q) => n + (q.difficulty || 0), 0);
      const secondHalf = qs.slice(10).reduce((n, q) => n + (q.difficulty || 0), 0) / Math.max(1, qs.length - 10) * 10;
      if (secondHalf < firstHalf) warn(t, 'questions should get harder toward the end');
    }
  }

  // glossary
  const gl = topic.glossary;
  if (!isArr(gl) || gl.length < MIN_GLOSSARY) err(t, `glossary: need ${MIN_GLOSSARY}+ entries, found ${isArr(gl) ? gl.length : 0}`);
  if (isArr(gl)) {
    const seen = new Set();
    gl.forEach((g, i) => {
      const w = `glossary entry ${g.term || i + 1}`;
      if (!isStr(g.term, 2) || !isStr(g.definition, 25)) return err(t, `${w}: term or definition (25+ chars) missing`);
      const k = g.term.trim().toLowerCase();
      if (seen.has(k)) err(t, `${w}: duplicated within the topic`);
      seen.add(k);
      if (allTerms.has(k)) warn(t, `${w}: same term also in ${allTerms.get(k)} (keep only if the meaning is different)`);
      else allTerms.set(k, t);
      if (!CATEGORIES.includes(g.category)) err(t, `${w}: category must be one of ${CATEGORIES.join(', ')}`);
      if (g.example !== undefined && !isStr(g.example, 3)) err(t, `${w}: example must be non-empty when present`);
      if (g.related !== undefined && (!isArr(g.related) || !g.related.every((r) => isStr(r)))) err(t, `${w}: related must be an array of strings`);
      if (g.definition.trim().toLowerCase().startsWith(g.term.trim().toLowerCase() + ' is a term')) err(t, `${w}: filler definition`);
    });
  }
}

/* ------------------------------------------------------------------ main */

if (!fs.existsSync(DIR)) {
  console.error(`No content directory at ${DIR}`);
  process.exit(2);
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const selected = only.length ? files.filter((f) => only.includes(f.replace(/\.json$/, ''))) : files;
if (only.length && selected.length !== only.length) {
  const missing = only.filter((o) => !files.includes(`${o}.json`));
  console.error(`Not found: ${missing.join(', ')}`);
  process.exit(2);
}

const loaded = [];
for (const f of selected) {
  let topic;
  try {
    topic = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  } catch (e) {
    err(f, `invalid JSON: ${e.message}`);
    continue;
  }
  if (topic.id && seenIds.has(topic.id)) err(f, 'duplicate topic id');
  seenIds.add(topic.id);
  loaded.push(topic);
  checkTopic(f, topic);
}

// practical projects: every solution must compile, run and print the stated output
const projFile = path.join(ROOT, 'src', 'content', 'projects.json');
if (!only.length && fs.existsSync(projFile)) {
  const projects = JSON.parse(fs.readFileSync(projFile, 'utf8'));
  const pids = new Set();
  projects.forEach((p) => {
    const t = `project ${p.id}`;
    if (!isStr(p.id) || pids.has(p.id)) err(t, 'id missing or duplicated');
    pids.add(p.id);
    if (!isStr(p.title, 3) || !isStr(p.goal, 30)) err(t, 'title or goal missing');
    if (!isArr(p.requirements) || p.requirements.length < 2 || !isArr(p.steps) || p.steps.length < 2 || !isArr(p.hints) || p.hints.length < 1) err(t, 'needs requirements, steps and hints');
    if (!isArr(p.topics) || p.topics.some((x) => !/^l[1-6]-t[1-9]$/.test(x))) err(t, 'topics must be topic ids');
    if (!isStr(p.starterCode) || !isStr(p.solution) || typeof p.expectedOutput !== 'string') return err(t, 'starterCode, solution or expectedOutput missing');
    checkJavaShape(t, 'starterCode', p.starterCode);
    checkJavaShape(t, 'solution', p.solution);
    if (javaOk) {
      const r = runJava(p.solution, p.stdin || '');
      if (!r.ok) err(t, `solution ${r.stage} failed: ${r.text}`);
      else if (r.out !== normalize(p.expectedOutput)) err(t, `solution output differs.\n      expected: ${JSON.stringify(normalize(p.expectedOutput))}\n      actual:   ${JSON.stringify(r.out)}`);
      const s = runJava(p.starterCode, p.stdin || '');
      if (s.ok && s.out === normalize(p.expectedOutput)) err(t, 'the starter code already prints the expected output');
    }
  });
  console.log(`Projects: ${projects.length} checked.`);
}

// curriculum-wide checks only when validating everything
if (!only.length) {
  for (const [lvl, count] of Object.entries(LEVEL_COUNTS)) {
    for (let n = 1; n <= count; n++) if (!seenIds.has(`l${lvl}-t${n}`)) err(`l${lvl}-t${n}`, 'topic file is missing');
  }
  const totalQ = loaded.reduce((n, t) => n + (isArr(t.quiz) ? t.quiz.length : 0), 0);
  const totalG = loaded.reduce((n, t) => n + (isArr(t.glossary) ? t.glossary.length : 0), 0);
  if (loaded.length !== 35) err('curriculum', `expected 35 topics, found ${loaded.length}`);
  if (totalQ < 700) err('curriculum', `expected 700+ questions, found ${totalQ}`);
  if (totalG < 525) err('curriculum', `expected 525+ glossary entries, found ${totalG}`);
}

if (SUMMARY || !errors.length) {
  const rows = loaded.map((t) => `${String(t.id).padEnd(7)} q:${String(isArr(t.quiz) ? t.quiz.length : 0).padStart(2)}  g:${String(isArr(t.glossary) ? t.glossary.length : 0).padStart(2)}  ex:${isArr(t.examples) ? t.examples.length : 0}  run:${isArr(t.examples) ? t.examples.filter((e) => e.runnable).length : 0}  exer:${isArr(t.exercises) ? t.exercises.length : 0}  ${t.title}`);
  console.log(rows.join('\n'));
  const totalQ = loaded.reduce((n, t) => n + (isArr(t.quiz) ? t.quiz.length : 0), 0);
  const totalG = loaded.reduce((n, t) => n + (isArr(t.glossary) ? t.glossary.length : 0), 0);
  console.log(`\n${loaded.length} topics, ${totalQ} questions, ${totalG} glossary entries`);
}

if (warnings.length) console.log(`\nWarnings (${warnings.length}):\n  ` + warnings.join('\n  '));
if (javaOk) console.log(`\nJava: compiled and ran ${javaRuns} programs with the local JDK.`);
else console.log('\nJava: skipped (--no-java). Run without that flag before delivery.');

fs.rmSync(TMP, { recursive: true, force: true });

if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log('\nContent OK.');
