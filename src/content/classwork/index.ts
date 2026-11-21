import type { ClassChapter, ClassTask } from './types';
import { ch9 } from './ch9';
import { ch10 } from './ch10';
import { ch11 } from './ch11';
import tasksJson from './tasks.json';

export const TASKS = tasksJson as ClassTask[];

export const CHAPTERS: ClassChapter[] = [
  { id: 'ch9', number: 9, title: 'Objects and Classes', blurb: 'Fields, constructors, static and instance members, this, immutability and passing objects to methods.', questions: ch9 },
  { id: 'ch10', number: 10, title: 'Thinking in Objects', blurb: 'Aggregation, wrapper classes, BigInteger and BigDecimal, String and StringBuilder.', questions: ch10 },
  { id: 'ch11', number: 11, title: 'Inheritance and Polymorphism', blurb: 'extends, super, overriding vs overloading, equals, ArrayList, casting and visibility.', questions: ch11 },
];

export const chapterTasks = (n: number) => TASKS.filter((t) => t.chapter === n);
export const PROJECT_TASKS = TASKS.filter((t) => t.chapter === 0);
export const getChapter = (id?: string) => CHAPTERS.find((c) => c.id === id);
export const getTask = (id?: string) => TASKS.find((t) => t.id === id);
