import type { LevelInfo, Topic } from '../types';

// The Python course. Lessons live in python/topics/*.json and use ids like "py1-t1" (level 1, topic 1).
// A topic that has no file yet is shown as "coming soon" (never as a broken link).

export const PY_LEVELS: LevelInfo[] = [
  { level: 1, title: 'Python Basics', blurb: 'Your first program, values, input, decisions, loops, text and functions.', topicCount: 7 },
  { level: 2, title: 'Data Structures', blurb: 'Lists, tuples, dictionaries, sets, comprehensions and working with text.', topicCount: 6 },
  { level: 3, title: 'Writing Better Code', blurb: 'Functions in depth, modules, files, errors, testing and style.', topicCount: 6 },
  { level: 4, title: 'Object-Oriented Python', blurb: 'Classes, inheritance, special methods, dataclasses and decorators.', topicCount: 6 },
  { level: 5, title: 'The Python Toolbox', blurb: 'The standard library, virtual environments, APIs, databases and automation.', topicCount: 6 },
  { level: 6, title: 'Real Projects', blurb: 'Data analysis, algorithms, concurrency, packaging and capstone projects.', topicCount: 4 },
];

export const PY_OUTLINE: Record<string, string> = {
  'py1-t1': 'Welcome to Python and your first program',
  'py1-t2': 'Variables, numbers and text',
  'py1-t3': 'Input, output and type conversion',
  'py1-t4': 'Making decisions with if, elif and else',
  'py1-t5': 'Loops: for, while, break and continue',
  'py1-t6': 'Strings in depth',
  'py1-t7': 'Functions',
  'py2-t1': 'Lists',
  'py2-t2': 'Tuples and sets',
  'py2-t3': 'Dictionaries',
  'py2-t4': 'List and dictionary comprehensions',
  'py2-t5': 'Nested data and sorting',
  'py2-t6': 'Working with text data',
  'py3-t1': 'Functions in depth: arguments, scope and recursion',
  'py3-t2': 'Modules and packages',
  'py3-t3': 'Reading and writing files',
  'py3-t4': 'Errors and exceptions',
  'py3-t5': 'Testing your code',
  'py3-t6': 'Style, typing and clean code',
  'py4-t1': 'Classes and objects',
  'py4-t2': 'Encapsulation and properties',
  'py4-t3': 'Inheritance and polymorphism',
  'py4-t4': 'Special methods',
  'py4-t5': 'Dataclasses and enums',
  'py4-t6': 'Iterators, generators and decorators',
  'py5-t1': 'The standard library tour',
  'py5-t2': 'Virtual environments and pip',
  'py5-t3': 'Dates, times and JSON',
  'py5-t4': 'Web requests and APIs',
  'py5-t5': 'Databases with SQLite',
  'py5-t6': 'Automating tasks and scripts',
  'py6-t1': 'Data analysis with pandas',
  'py6-t2': 'Algorithms and complexity in Python',
  'py6-t3': 'Concurrency and async',
  'py6-t4': 'Capstone projects',
};

const modules = import.meta.glob<Topic>('./python/topics/*.json', { eager: true, import: 'default' });

/** Every Python lesson that has been written, in curriculum order. */
export const PY_TOPICS: Topic[] = Object.values(modules)
  .map((t) => ({ ...t, language: 'python' as const }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const PY_ALL_IDS = Object.keys(PY_OUTLINE);
export const pyTopicIdsForLevel = (level: number): string[] => PY_ALL_IDS.filter((id) => id.startsWith(`py${level}-`));
