import type { Lang, LevelInfo, Topic } from '../types';
import { LEVELS, OUTLINE, topicIdsForLevel } from './curriculum';
import { PY_LEVELS, PY_OUTLINE, PY_TOPICS, pyTopicIdsForLevel } from './python';
import { JS_LEVELS, JS_OUTLINE, JS_TOPICS, jsTopicIdsForLevel } from './javascript';
import { CPP_LEVELS, CPP_OUTLINE, CPP_TOPICS, cppTopicIdsForLevel } from './cpp';
import { MYSQL_LEVELS, MYSQL_OUTLINE, MYSQL_TOPICS, mysqlTopicIdsForLevel } from './mysql';
import { CSHARP_LEVELS, CSHARP_OUTLINE, CSHARP_TOPICS, csharpTopicIdsForLevel } from './csharp';
import { KOTLIN_LEVELS, KOTLIN_OUTLINE, KOTLIN_TOPICS, kotlinTopicIdsForLevel } from './kotlin';
import { GO_LEVELS, GO_OUTLINE, GO_TOPICS, goTopicIdsForLevel } from './go';
import { TOPICS } from './index';

// Everything a page needs to show one course, looked up by language.
export interface Course {
  levels: LevelInfo[];
  outline: Record<string, string>;
  topics: Topic[];
  idsForLevel: (level: number) => string[];
}

export const COURSES: Record<Lang, Course> = {
  java: { levels: LEVELS, outline: OUTLINE, topics: TOPICS, idsForLevel: topicIdsForLevel },
  python: { levels: PY_LEVELS, outline: PY_OUTLINE, topics: PY_TOPICS, idsForLevel: pyTopicIdsForLevel },
  javascript: { levels: JS_LEVELS, outline: JS_OUTLINE, topics: JS_TOPICS, idsForLevel: jsTopicIdsForLevel },
  cpp: { levels: CPP_LEVELS, outline: CPP_OUTLINE, topics: CPP_TOPICS, idsForLevel: cppTopicIdsForLevel },
  mysql: { levels: MYSQL_LEVELS, outline: MYSQL_OUTLINE, topics: MYSQL_TOPICS, idsForLevel: mysqlTopicIdsForLevel },
  csharp: { levels: CSHARP_LEVELS, outline: CSHARP_OUTLINE, topics: CSHARP_TOPICS, idsForLevel: csharpTopicIdsForLevel },
  kotlin: { levels: KOTLIN_LEVELS, outline: KOTLIN_OUTLINE, topics: KOTLIN_TOPICS, idsForLevel: kotlinTopicIdsForLevel },
  go: { levels: GO_LEVELS, outline: GO_OUTLINE, topics: GO_TOPICS, idsForLevel: goTopicIdsForLevel },
};

/** Title of a lesson that is in the outline, whichever course it belongs to. */
export const outlineTitle = (id: string): string | undefined =>
  OUTLINE[id] ?? PY_OUTLINE[id] ?? JS_OUTLINE[id] ?? CPP_OUTLINE[id] ?? MYSQL_OUTLINE[id]
  ?? CSHARP_OUTLINE[id] ?? KOTLIN_OUTLINE[id] ?? GO_OUTLINE[id];
