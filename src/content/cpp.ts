import type { LevelInfo, Topic } from '../types';

export const CPP_LEVELS: LevelInfo[] = [
  { level: 1, title: 'Foundations', blurb: 'Build C++ programs, work with types and control flow, and organize code with functions, arrays and strings.', topicCount: 3 },
  { level: 2, title: 'Intermediate', blurb: 'Understand memory and object relationships through pointers, classes, inheritance and exceptions.', topicCount: 3 },
  { level: 3, title: 'Advanced', blurb: 'Use the STL and modern C++, then debug, measure performance and complete a capstone.', topicCount: 3 },
];

export const CPP_OUTLINE: Record<string, string> = {
  'cpp1-t1': 'C++ toolchain, first program and input/output',
  'cpp1-t2': 'Values, types, constants, operators, decisions and loops',
  'cpp1-t3': 'Functions, arrays and strings',
  'cpp2-t1': 'Pointers, references, dynamic memory, structs and enums',
  'cpp2-t2': 'Classes, constructors, destructors and encapsulation',
  'cpp2-t3': 'Inheritance, polymorphism, overloading, exceptions and files',
  'cpp3-t1': 'Templates, STL containers, iterators and algorithms',
  'cpp3-t2': 'Smart pointers, move semantics, lambdas and modern C++',
  'cpp3-t3': 'Debugging, performance and a C++ capstone',
};

const modules = import.meta.glob<Topic>('./cpp/topics/*.json', { eager: true, import: 'default' });

export const CPP_TOPICS: Topic[] = Object.values(modules)
  .map((topic) => ({
    ...topic,
    language: 'cpp' as const,
    exercises: topic.exercises.map((exercise) => ({ ...exercise, interactive: false })),
  }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const CPP_ALL_IDS = Object.keys(CPP_OUTLINE);
export const cppTopicIdsForLevel = (level: number): string[] =>
  CPP_ALL_IDS.filter((id) => id.startsWith(`cpp${level}-`));
