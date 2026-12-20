import type { Lang } from '../types';

// One place for everything that differs between the courses.
export interface LangInfo {
  name: string;
  /** Accessible name of a code box. */
  codeLabel: string;
  /** File name used for downloads and editor tabs. */
  mainFile: string;
  ext: string;
  /** Title shown on a code block that has no title of its own. */
  blockTitle: string;
  /** Text shown while a program runs. */
  running: string;
  /** Does this code read keyboard input? */
  readsInput: RegExp;
  /** Says what the expected output was checked with. */
  checkedWith: string;
  /** Where the course starts. */
  path: string;
  /** Prefix of lesson ids. */
  idPrefix: string;
}

export const LANG: Record<Lang, LangInfo> = {
  java: {
    name: 'Java', codeLabel: 'Java code', mainFile: 'Main.java', ext: '.java', blockTitle: 'Java',
    running: 'Compiling and running on a real Java compiler…', readsInput: /System\.in|Scanner|BufferedReader/,
    checkedWith: 'checked with a real JDK', path: '/learn', idPrefix: 'l',
  },
  python: {
    name: 'Python', codeLabel: 'Python code', mainFile: 'main.py', ext: '.py', blockTitle: 'Python',
    running: 'Running on a real Python interpreter…', readsInput: /\binput\s*\(|sys\.stdin/,
    checkedWith: 'checked with real Python', path: '/learn/python', idPrefix: 'py',
  },
  javascript: {
    name: 'JavaScript', codeLabel: 'JavaScript code', mainFile: 'main.js', ext: '.js', blockTitle: 'JavaScript',
    running: 'Running in your browser…', readsInput: /\bprompt\s*\(/,
    checkedWith: 'checked in a browser Web Worker', path: '/learn/javascript', idPrefix: 'js',
  },
  cpp: {
    name: 'C++', codeLabel: 'C++ code', mainFile: 'main.cpp', ext: '.cpp', blockTitle: 'C++',
    running: 'C++ examples are displayed for local compilation; the browser runner is not available.',
    readsInput: /\bstd::cin\b|\bgetline\s*\(/, checkedWith: 'not run in the browser',
    path: '/learn/cpp', idPrefix: 'cpp',
  },
  mysql: {
    name: 'MySQL', codeLabel: 'MySQL query', mainFile: 'query.sql', ext: '.sql', blockTitle: 'MySQL',
    running: 'No MySQL runtime is configured; queries cannot run in this editor.',
    readsInput: /$a/, checkedWith: 'not run in this editor',
    path: '/learn/mysql', idPrefix: 'mysql',
  },
  csharp: {
    name: 'C#', codeLabel: 'C# code', mainFile: 'Program.cs', ext: '.cs', blockTitle: 'C#',
    running: 'Compiling and running on a C# runtime…',
    readsInput: /\bConsole\.Read(Line|Key)\s*\(/, checkedWith: 'not run in the browser',
    path: '/learn/csharp', idPrefix: 'cs',
  },
  kotlin: {
    name: 'Kotlin', codeLabel: 'Kotlin code', mainFile: 'Main.kt', ext: '.kt', blockTitle: 'Kotlin',
    running: 'Compiling and running on a Kotlin runtime…',
    readsInput: /\breadLine\s*\(|\breadln\s*\(/, checkedWith: 'not run in the browser',
    path: '/learn/kotlin', idPrefix: 'kt',
  },
  go: {
    name: 'Go', codeLabel: 'Go code', mainFile: 'main.go', ext: '.go', blockTitle: 'Go',
    running: 'Compiling and running on a Go runtime…',
    readsInput: /\bfmt\.Scan|\bbufio\.NewReader\b/, checkedWith: 'not run in the browser',
    path: '/learn/go', idPrefix: 'go',
  },
};

export const LANG_IDS = Object.keys(LANG) as Lang[];
