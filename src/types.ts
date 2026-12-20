// Shared content types. Every file in src/content/topics/*.json must match `Topic`.
// The validator (scripts/validate-content.mjs) enforces the same rules at build time.

export type Block =
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'code'; code: string; caption?: string }
  | { type: 'note'; kind: 'tip' | 'warning' | 'version'; text: string }
  | { type: 'table'; head: string[]; rows: string[][] };

export interface Section {
  heading: string;
  body: Block[];
}

export interface LineNote {
  lines: string; // for example "3" or "5-7" (line numbers inside the example code)
  text: string;
}

export interface Example {
  id: string;
  title: string;
  description: string;
  code: string;
  /** true: a single file with `public class Main` that runs on a plain JDK. */
  runnable: boolean;
  stdin?: string;
  /** Required when runnable. Verified against a real JDK by the validator. */
  expectedOutput?: string;
  lineByLine?: LineNote[];
  /** Required when not runnable: what is needed to run it (library, project setup). */
  requires?: string;
  /** Plain-JDK code that needs a real machine (sockets, files). Verified by the validator, not run online. */
  verifiedLocally?: boolean;
}

export interface Mistake {
  title: string;
  wrong: string;
  fix: string;
  explanation: string;
}

export interface Exercise {
  id: string;
  title: string;
  prompt: string;
  starterCode: string;
  /** false for courses without an in-browser executor; learners self-assess the practical task. */
  interactive?: boolean;
  stdin?: string;
  /** Output the learner's program must print. The validator runs `solution` to confirm it. */
  expectedOutput: string;
  hint: string;
  solution: string;
}

export type QuestionKind = 'concept' | 'trace' | 'debug' | 'output' | 'practical';

export interface Question {
  id: string;
  kind: QuestionKind;
  difficulty: 1 | 2 | 3;
  question: string;
  /** Optional code shown under the question. */
  code?: string;
  options: [string, string, string, string];
  /** Index (0-3) of the single correct option. */
  answer: 0 | 1 | 2 | 3;
  explanation: string;
  /**
   * For kind "output": when true, `code` is a complete program and the validator runs it;
   * the correct option must equal the real output (lines joined with "\n").
   */
  verified?: boolean;
  /** Input fed to the program when the answer was verified (Python lessons). */
  stdin?: string;
}

export interface GlossaryEntry {
  term: string;
  definition: string;
  explanation?: string;
  example?: string;
  related?: string[];
  category: 'Syntax' | 'Types' | 'Control flow' | 'Methods' | 'OOP' | 'Collections' | 'Exceptions' | 'I/O' | 'Concurrency' | 'JVM' | 'Tooling' | 'Data access' | 'Web' | 'Design' | 'Algorithms' | 'Language features';
}

export type Lang = 'java' | 'python' | 'javascript' | 'cpp' | 'mysql' | 'csharp' | 'kotlin' | 'go';

export interface Topic {
  id: string; // Course prefix, level and topic, e.g. "l1-t1" or "py1-t1"
  /** Left out for Java lessons. */
  language?: Lang;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  order: number; // 1-based within the level
  title: string;
  summary: string; // one sentence for cards
  minutes: number;
  /** Which Java version the topic needs, when it is not available in Java 8. */
  javaVersion?: string;
  objectives: string[];
  intro: string[]; // paragraphs
  sections: Section[];
  examples: Example[];
  mistakes: Mistake[];
  exercises: Exercise[];
  summaryPoints: string[];
  nextStep: string;
  quiz: Question[];
  glossary: GlossaryEntry[];
}

export interface LevelInfo {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  blurb: string;
  topicCount: number;
}
