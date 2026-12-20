import { ALL_TOPICS, PROJECTS } from '../../src/content';

export interface AnswerKey {
  topics: Record<string, { course: string; exercises: string[]; answers: Record<string, string> }>;
  projects: Record<string, string>;
}

/** What the server needs to check XP claims: per topic its course, exercise ids and (question id -> text of the correct option). */
export function buildAnswerKey(): AnswerKey {
  const topics: AnswerKey['topics'] = {};
  for (const topic of ALL_TOPICS) {
    const answers: Record<string, string> = {};
    for (const q of topic.quiz) answers[q.id] = q.options[q.answer];
    topics[topic.id] = { course: topic.language ?? 'java', exercises: topic.exercises.map((e) => e.id), answers };
  }
  const projects: AnswerKey['projects'] = {};
  for (const p of PROJECTS) if (p.topics[0]) projects[p.id] = p.topics[0];
  return { topics, projects };
}
