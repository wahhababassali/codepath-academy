import type { LevelInfo, Topic } from '../types';

export const MYSQL_LEVELS: LevelInfo[] = [
  { level: 1, title: 'MySQL Foundations', blurb: 'Databases, installation, Workbench, schemas, tables, keys, constraints, relationships, and CRUD.', topicCount: 3 },
  { level: 2, title: 'MySQL Intermediate', blurb: 'Aggregates, joins, subqueries, views, indexes, normalization, transactions, routines, and triggers.', topicCount: 3 },
  { level: 3, title: 'MySQL Advanced', blurb: 'Design, optimization, concurrency, security, backup, recovery, monitoring, and the university project.', topicCount: 3 },
];

export const MYSQL_OUTLINE: Record<string, string> = {
  'mysql1-t1': 'MySQL, databases, installation, and Workbench',
  'mysql1-t2': 'Schemas, tables, types, keys, constraints, and relationships',
  'mysql1-t3': 'INSERT, SELECT, WHERE, sorting, UPDATE, and DELETE',
  'mysql2-t1': 'Aggregates, GROUP BY, HAVING, joins, subqueries, and UNION',
  'mysql2-t2': 'Views, indexes, and normalization',
  'mysql2-t3': 'Transactions, ACID, procedures, functions, and triggers',
  'mysql3-t1': 'Database design and MySQL query optimization',
  'mysql3-t2': 'Concurrency, isolation, security, and privileges',
  'mysql3-t3': 'Backup, recovery, import, export, monitoring, and the University DB project',
};

const modules = import.meta.glob<Topic>('./mysql/topics/*.json', { eager: true, import: 'default' });

export const MYSQL_TOPICS: Topic[] = Object.values(modules)
  .map((topic) => ({
    ...topic,
    language: 'mysql' as const,
    exercises: topic.exercises.map((exercise) => ({ ...exercise, interactive: false })),
  }))
  .sort((a, b) => a.level - b.level || a.order - b.order);

export const MYSQL_ALL_IDS = Object.keys(MYSQL_OUTLINE);
export const mysqlTopicIdsForLevel = (level: number): string[] =>
  MYSQL_ALL_IDS.filter((id) => id.startsWith(`mysql${level}-`));
