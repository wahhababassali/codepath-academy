import { bestScore, currentStreak, percentOf, type Progress } from './progress';
import { topicIdsForLevel } from '../content/curriculum';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  test: (p: Progress) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-lesson', title: 'First lesson', description: 'Complete your first lesson.', test: (p) => Object.keys(p.completed).length >= 1 },
  { id: 'first-quiz', title: 'Quiz taker', description: 'Finish your first quiz.', test: (p) => p.attempts.length >= 1 },
  { id: 'perfect-score', title: 'Full marks', description: 'Score 100% on a quiz.', test: (p) => p.attempts.some((a) => a.total > 0 && a.score === a.total) },
  { 
    id: 'solid-three',
    title: 'Solid foundations',
    description: 'Score at least 80% on quizzes for three different topics.',
    test: (p) => new Set(p.attempts.filter((a) => percentOf(a) >= 80).map((a) => a.topicId)).size >= 3,
  },
  { id: 'streak-3', title: 'Three days running', description: 'Learn on three days in a row.', test: (p) => currentStreak(p.activeDays) >= 3 },
  { id: 'first-project', title: 'Builder', description: 'Complete your first practical project.', test: (p) => Object.keys(p.projects).length >= 1 },
  {
    id: 'level-1',
    title: 'Java Level 1 complete',
    description: 'Complete every Java Level 1 lesson and pass each quiz with 70% or more.',
    test: (p) => topicIdsForLevel(1).every((id) => p.completed[id] && (bestScore(p, id) ? percentOf(bestScore(p, id)!) >= 70 : false)),
  },
];

export function titleOf(id: string): string {
  return ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id;
}

/** Ids of achievements the progress qualifies for but has not been awarded yet. */
export function newlyEarned(p: Progress): string[] {
  return ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.test(p)).map((a) => a.id);
}
