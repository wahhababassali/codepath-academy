import type { LevelInfo, Topic } from '../types';

// The JavaScript course. Lessons live in javascript/topics/*.json and use ids like "js1-t1" (level 1, topic 1).
// A topic that has no file yet is shown as "coming soon" (never as a broken link).

export const JS_LEVELS: LevelInfo[] = [
  { level: 1, title: 'JavaScript Basics', blurb: 'Your first program, values, text, decisions, loops, functions and a first look at arrays and objects.', topicCount: 7 },
  { level: 2, title: 'Working with Data', blurb: 'Arrays, array methods, objects, destructuring, maps, sets, JSON and dates.', topicCount: 6 },
  { level: 3, title: 'Writing Better Code', blurb: 'Closures and scope, modules, errors, testing, regular expressions and style.', topicCount: 6 },
  { level: 4, title: 'Objects and Classes', blurb: 'Classes, inheritance, private fields, prototypes, iterators and generators.', topicCount: 6 },
  { level: 5, title: 'Async and the Web', blurb: 'Timers, promises, async/await, fetch, the DOM and events.', topicCount: 6 },
  { level: 6, title: 'Real Projects', blurb: 'Node.js and npm, data work, performance and capstone projects.', topicCount: 4 },
];

export const JS_OUTLINE: Record<string, string> = {
  'js1-t1': 'Welcome to JavaScript and your first program',
  'js1-t2': 'Variables, types and operators',
  'js1-t3': 'Strings and template literals',
  'js1-t4': 'Making decisions',
  'js1-t5': 'Loops',
  'js1-t6': 'Functions',
  'js1-t7': 'Arrays and objects: a first look',
  'js2-t1': 'Arrays in depth',
  'js2-t2': 'Array methods: map, filter and reduce',
  'js2-t3': 'Objects',
  'js2-t4': 'Destructuring, spread and rest',
  'js2-t5': 'Maps and sets',
  'js2-t6': 'JSON and dates',
  'js3-t1': 'Scope and closures',
  'js3-t2': 'The this keyword and function tools',
  'js3-t3': 'Modules',
  'js3-t4': 'Errors and exceptions',
  'js3-t5': 'Testing your code',
  'js3-t6': 'Regular expressions and clean code',
  'js4-t1': 'Classes and objects',
  'js4-t2': 'Inheritance and polymorphism',
  'js4-t3': 'Private fields, getters and setters',
  'js4-t4': 'Prototypes under the hood',
  'js4-t5': 'Iterators and generators',
  'js4-t6': 'Symbols, immutability and design patterns',
  'js5-t1': 'Timers and callbacks',
  'js5-t2': 'Promises',
  'js5-t3': 'Async and await',
  'js5-t4': 'Fetching data from APIs',
  'js5-t5': 'The DOM',
  'js5-t6': 'Events and interactive pages',
  'js6-t1': 'Node.js and npm',
  'js6-t2': 'Working with data and files in Node',
  'js6-t3': 'Algorithms and performance',
  'js6-t4': 'Capstone projects',
};

const modules = import.meta.glob<Topic>('./javascript/topics/*.json', { eager: true, import: 'default' });

/** Every JavaScript lesson that has been written, in curriculum order. */
export const JS_TOPICS: Topic[] = Object.values(modules)
  .map((t) => ({ ...t, language: 'javascript' as const }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const JS_ALL_IDS = Object.keys(JS_OUTLINE);
export const jsTopicIdsForLevel = (level: number): string[] => JS_ALL_IDS.filter((id) => id.startsWith(`js${level}-`));
