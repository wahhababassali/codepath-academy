import type { GlossaryEntry, Lang, Topic } from '../types';
import projectsJson from './projects.json';
import { PY_TOPICS } from './python';
import { JS_TOPICS } from './javascript';
import { CPP_TOPICS } from './cpp';
import { MYSQL_TOPICS } from './mysql';
import { CSHARP_TOPICS } from './csharp';
import { KOTLIN_TOPICS } from './kotlin';
import { GO_TOPICS } from './go';
import { EXTRA_GLOSSARIES, type GlossaryCourse } from './glossaries';

export type { GlossaryCourse } from './glossaries';

export interface Project {
  id: string;
  title: string;
  difficulty: string;
  topics: string[];
  goal: string;
  requirements: string[];
  steps: string[];
  starterCode: string;
  solution: string;
  stdin?: string;
  expectedOutput: string;
  hints: string[];
}

const modules = import.meta.glob<Topic>('./topics/*.json', { eager: true, import: 'default' });

function order(a: Topic, b: Topic): number {
  return a.level - b.level || a.order - b.order;
}

/** Every Java lesson that has been written, in curriculum order. (Python lessons are in ./python.) */
export const TOPICS: Topic[] = Object.values(modules).sort(order);

export const ALL_TOPICS: Topic[] = [
  ...TOPICS,
  ...PY_TOPICS,
  ...JS_TOPICS,
  ...CPP_TOPICS,
  ...MYSQL_TOPICS,
  ...CSHARP_TOPICS,
  ...KOTLIN_TOPICS,
  ...GO_TOPICS,
];

const byId = new Map(ALL_TOPICS.map((t) => [t.id, t]));
export const getTopic = (id: string | undefined): Topic | undefined => (id ? byId.get(id) : undefined);

export const PROJECTS = projectsJson as Project[];
export const getProject = (id: string | undefined): Project | undefined => PROJECTS.find((p) => p.id === id);

export interface GlossaryItem extends GlossaryEntry {
  courseId: Lang;
  topicId?: string;
  topicTitle?: string;
  level?: number;
}

function glossaryFromTopics(topics: Topic[], courseId: Lang): GlossaryItem[] {
  return topics.flatMap((t) =>
    t.glossary.map((g) => ({ ...g, courseId, topicId: t.id, topicTitle: t.title, level: t.level })),
  ).sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
}

function glossaryFromManualCourse(
  courseId: Exclude<GlossaryCourse, 'java' | 'python' | 'javascript'>,
  topics: Topic[],
): GlossaryItem[] {
  const items = new Map(glossaryFromTopics(topics, courseId).map((entry) => [entry.term.toLowerCase(), entry]));
  for (const entry of EXTRA_GLOSSARIES[courseId]) {
    const key = entry.term.toLowerCase();
    const existing = items.get(key);
    items.set(key, existing
      ? { ...existing, ...entry, courseId, topicId: existing.topicId, topicTitle: existing.topicTitle, level: existing.level }
      : { ...entry, courseId });
  }
  return [...items.values()].sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
}

export const GLOSSARY_COURSES: Record<GlossaryCourse, string> = {
  java: 'Java',
  python: 'Python',
  javascript: 'JavaScript',
  cpp: 'C++',
  mysql: 'MySQL',
  csharp: 'C#',
  kotlin: 'Kotlin',
  go: 'Go',
};

export const GLOSSARIES: Record<Lang, GlossaryItem[]> = {
  java: glossaryFromTopics(TOPICS, 'java'),
  python: glossaryFromTopics(PY_TOPICS, 'python'),
  javascript: glossaryFromTopics(JS_TOPICS, 'javascript'),
  cpp: glossaryFromManualCourse('cpp', CPP_TOPICS),
  mysql: glossaryFromManualCourse('mysql', MYSQL_TOPICS),
  csharp: glossaryFromManualCourse('csharp', CSHARP_TOPICS),
  kotlin: glossaryFromManualCourse('kotlin', KOTLIN_TOPICS),
  go: glossaryFromManualCourse('go', GO_TOPICS),
};

export const GLOSSARY = GLOSSARIES.java;
export const ALL_GLOSSARY = Object.values(GLOSSARIES).flat();

export const TOTAL_QUESTIONS = TOPICS.reduce((n, t) => n + t.quiz.length, 0);
export const ALL_TOTAL_QUESTIONS = ALL_TOPICS.reduce((n, t) => n + t.quiz.length, 0);
