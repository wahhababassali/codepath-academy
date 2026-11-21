import type { GlossaryEntry, Topic } from '../types';
import projectsJson from './projects.json';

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

/** Every lesson that has been written, in curriculum order. */
export const TOPICS: Topic[] = Object.values(modules).sort(order);

const byId = new Map(TOPICS.map((t) => [t.id, t]));
export const getTopic = (id: string | undefined): Topic | undefined => (id ? byId.get(id) : undefined);

export const PROJECTS = projectsJson as Project[];
export const getProject = (id: string | undefined): Project | undefined => PROJECTS.find((p) => p.id === id);

export interface GlossaryItem extends GlossaryEntry {
  topicId: string;
  topicTitle: string;
  level: number;
}

export const GLOSSARY: GlossaryItem[] = TOPICS.flatMap((t) =>
  t.glossary.map((g) => ({ ...g, topicId: t.id, topicTitle: t.title, level: t.level })),
).sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));

export const TOTAL_QUESTIONS = TOPICS.reduce((n, t) => n + t.quiz.length, 0);
