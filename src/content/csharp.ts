import type { LevelInfo, Topic } from '../types';

export const CSHARP_LEVELS: LevelInfo[] = [
  { level: 1, title: 'C# Foundations', blurb: 'C#, .NET, tooling, values, console I/O, decisions, loops, methods and core strings and arrays.', topicCount: 3 },
  { level: 2, title: 'C# Intermediate', blurb: 'Classes, constructors, inheritance, polymorphism, interfaces, collections, generics, exceptions, files and LINQ.', topicCount: 3 },
  { level: 3, title: 'C# Advanced', blurb: 'Delegates, events, lambdas, async tasks, extension methods, nullable types, DI, APIs, EF Core and architecture.', topicCount: 3 }
];

export const CSHARP_OUTLINE: Record<string, string> = {
  'cs1-t1': 'C# and .NET: Tooling and Your First App',
  'cs1-t2': 'Values, Types, Operators and Console I/O',
  'cs1-t3': 'Decisions, Loops, Methods, Arrays and Strings',
  'cs2-t1': 'Classes, Constructors, Encapsulation and Properties',
  'cs2-t2': 'Inheritance, Polymorphism, Interfaces and Abstract Classes',
  'cs2-t3': 'Collections, Generics, Exceptions, Files and LINQ',
  'cs3-t1': 'Delegates, Events, Lambdas and Async Tasks',
  'cs3-t2': 'Extension Methods, Nullable Types and Dependency Injection',
  'cs3-t3': 'APIs, EF Core, Architecture and Library Management Project'
};

const modules = import.meta.glob<Topic>('./csharp/topics/*.json', { eager: true, import: 'default' });

export const CSHARP_TOPICS: Topic[] = Object.values(modules)
  .map((topic) => ({
    ...topic,
    language: 'csharp' as const,
    exercises: topic.exercises.map((exercise) => ({ ...exercise, interactive: false })),
  }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const CSHARP_ALL_IDS = Object.keys(CSHARP_OUTLINE);
export const csharpTopicIdsForLevel = (level: number): string[] =>
  CSHARP_ALL_IDS.filter((id) => id.startsWith(`cs${level}-`));
