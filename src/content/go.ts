import type { LevelInfo, Topic } from '../types';

export const GO_LEVELS: LevelInfo[] = [
  { level: 1, title: 'Go Foundations', blurb: 'Install Go and modules, write your first program, then learn values, control flow, functions, arrays, slices, and maps.', topicCount: 3 },
  { level: 2, title: 'Go Intermediate', blurb: 'Types and methods, packages and modules, files and JSON, HTTP, errors, and testing.', topicCount: 3 },
  { level: 3, title: 'Go Advanced', blurb: 'Concurrency, HTTP services, databases, profiling, performance, and a Student API project.', topicCount: 3 },
];

export const GO_OUTLINE: Record<string, string> = {
  'go1-t1': 'Go installation, modules, and the first program',
  'go1-t2': 'Values, types, operators, I/O, decisions, and loops',
  'go1-t3': 'Functions, arrays, slices, and maps',
  'go2-t1': 'Structs, methods, pointers, interfaces, and errors',
  'go2-t2': 'Packages, modules, files, and JSON',
  'go2-t3': 'HTTP requests and testing fundamentals',
  'go3-t1': 'Goroutines, channels, synchronization, select, and context',
  'go3-t2': 'HTTP servers, REST APIs, and middleware',
  'go3-t3': 'Database connectivity, performance, profiling, and the Student API',
};

const modules = import.meta.glob<Topic>('./go/topics/*.json', { eager: true, import: 'default' });

export const GO_TOPICS: Topic[] = Object.values(modules)
  .map((topic) => ({
    ...topic,
    language: 'go' as const,
    exercises: topic.exercises.map((exercise) => ({ ...exercise, interactive: false })),
  }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const GO_ALL_IDS = Object.keys(GO_OUTLINE);
export const goTopicIdsForLevel = (level: number): string[] =>
  GO_ALL_IDS.filter((id) => id.startsWith(`go${level}-`));
