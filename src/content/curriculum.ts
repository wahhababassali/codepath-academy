import type { LevelInfo } from '../types';

// The full 6-level, 35-topic curriculum. Lessons are loaded from topics/*.json.
// A topic that has no file yet is shown as "coming soon" (never as a broken link).

export const LEVELS: LevelInfo[] = [
  { level: 1, title: 'Foundations', blurb: 'Syntax, data, decisions, loops, arrays, strings and methods.', topicCount: 7 },
  { level: 2, title: 'Object-Oriented Programming', blurb: 'Classes, objects, inheritance, interfaces, enums and records.', topicCount: 7 },
  { level: 3, title: 'Core Java', blurb: 'Exceptions, collections, generics, files, dates, lambdas and streams.', topicCount: 6 },
  { level: 4, title: 'Advanced Java', blurb: 'Concurrency, the JVM, reflection and modern language features.', topicCount: 5 },
  { level: 5, title: 'Real-World Java', blurb: 'Build tools, testing, databases, REST APIs, Spring Boot and Git.', topicCount: 6 },
  { level: 6, title: 'Mastery', blurb: 'Design patterns, algorithms, performance and capstone projects.', topicCount: 4 },
];

export const OUTLINE: Record<string, string> = {
  'l1-t1': 'Introduction to Java, the JDK, JVM, JRE and your first program',
  'l1-t2': 'Variables, data types and operators',
  'l1-t3': 'Input/output and type casting',
  'l1-t4': 'Conditional statements: if, else and switch',
  'l1-t5': 'Loops, break and continue',
  'l1-t6': 'Arrays and Strings',
  'l1-t7': 'Methods',
  'l2-t1': 'Classes, objects and constructors',
  'l2-t2': 'Encapsulation and access modifiers',
  'l2-t3': 'Inheritance and the super keyword',
  'l2-t4': 'Polymorphism, method overriding and method overloading',
  'l2-t5': 'Abstraction, abstract classes and interfaces',
  'l2-t6': 'static, final, this, enums and records',
  'l2-t7': 'Packages and inner classes',
  'l3-t1': 'Exception handling',
  'l3-t2': 'Collections Framework',
  'l3-t3': 'Generics',
  'l3-t4': 'File I/O and NIO',
  'l3-t5': 'Date and Time API',
  'l3-t6': 'Lambdas, functional interfaces, Streams and Optional',
  'l4-t1': 'Multithreading, synchronization and ExecutorService',
  'l4-t2': 'CompletableFuture and concurrency utilities',
  'l4-t3': 'JVM internals, memory management and garbage collection',
  'l4-t4': 'Reflection and annotations',
  'l4-t5': 'Java modules and modern language features',
  'l5-t1': 'Build tools: Maven and Gradle',
  'l5-t2': 'Testing with JUnit and Mockito',
  'l5-t3': 'JDBC, SQL, JPA and Hibernate',
  'l5-t4': 'Networking and REST APIs',
  'l5-t5': 'Spring Boot',
  'l5-t6': 'Git, logging and debugging',
  'l6-t1': 'Design patterns, SOLID principles and clean code',
  'l6-t2': 'Data structures and algorithms in Java',
  'l6-t3': 'Performance tuning',
  'l6-t4': 'Capstone projects: a to-do API, a chat application and a mini banking system',
};

export const ALL_TOPIC_IDS = Object.keys(OUTLINE);

export function topicIdsForLevel(level: number): string[] {
  return ALL_TOPIC_IDS.filter((id) => id.startsWith(`l${level}-`));
}
