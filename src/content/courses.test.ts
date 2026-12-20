import { describe, expect, it } from 'vitest';
import { ALL_TOPICS, GLOSSARIES, getTopic } from './index';
import { COURSES } from './courses';
import { EXTRA_GLOSSARIES } from './glossaries';

type ManualCourse = 'cpp' | 'mysql' | 'csharp' | 'kotlin' | 'go';
const MANUAL_COURSES: ManualCourse[] = ['cpp', 'mysql', 'csharp', 'kotlin', 'go'];

function lessonWords(topic: (typeof ALL_TOPICS)[number]): number {
  const prose = topic.sections.flatMap((section) => section.body.flatMap((block) => {
    if (block.type === 'p' || block.type === 'note') return [block.text];
    if (block.type === 'list') return block.items;
    return [];
  }));
  return [...topic.intro, ...prose].join(' ').trim().split(/\s+/).length;
}

describe('manual-practice course content', () => {
  for (const language of MANUAL_COURSES) {
    it(`${language} has complete, searchable lessons without claiming a browser runner`, () => {
      const course = COURSES[language];
      expect(course.levels.map((level) => level.level)).toEqual([1, 2, 3]);
      expect(course.topics).toHaveLength(9);
      expect(GLOSSARIES[language].length).toBeGreaterThanOrEqual(10);
      expect(EXTRA_GLOSSARIES[language].length).toBe(10);
      expect(EXTRA_GLOSSARIES[language].every((entry) => Boolean(entry.explanation?.trim()))).toBe(true);

      for (let level = 1; level <= 3; level++) {
        expect(course.idsForLevel(level)).toHaveLength(3);
      }

      for (const topic of course.topics) {
        expect(topic.language).toBe(language);
        expect(course.outline[topic.id]).toBeTruthy();
        expect(getTopic(topic.id)).toBe(topic);
        expect(topic.objectives.length).toBeGreaterThanOrEqual(3);
        expect(topic.sections.length).toBeGreaterThanOrEqual(3);
        expect(lessonWords(topic)).toBeGreaterThanOrEqual(275);
        expect(topic.quiz).toHaveLength(20);
        expect(new Set(topic.quiz.map((question) => question.question.trim().toLowerCase())).size).toBe(20);
        expect(topic.quiz.every((question) => question.options.length === 4 && question.answer >= 0 && question.answer <= 3)).toBe(true);
        expect(topic.examples.length).toBeGreaterThanOrEqual(2);
        expect(topic.examples.every((example) => example.runnable === false && Boolean(example.requires))).toBe(true);
        expect(topic.mistakes.length).toBeGreaterThanOrEqual(2);
        expect(topic.exercises.length).toBeGreaterThanOrEqual(2);
        expect(topic.summaryPoints.length).toBeGreaterThanOrEqual(3);
        expect(topic.exercises.every((exercise) => exercise.interactive === false)).toBe(true);
      }
    });
  }

  it('registers every authored topic exactly once', () => {
    const ids = ALL_TOPICS.map((topic) => topic.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^(?:l[1-6]|py[1-6]|js[1-6]|cpp[1-3]|mysql[1-3]|cs[1-3]|kt[1-3]|go[1-3])-t[1-9][0-9]?$/.test(id))).toBe(true);
  });

  it('uses globally unique Firestore-safe IDs across the new manual courses', () => {
    const manualCourses = new Set<string>(MANUAL_COURSES);
    const ids = ALL_TOPICS
      .filter((topic) => topic.language && manualCourses.has(topic.language))
      .flatMap((topic) => topic.exercises.map((exercise) => exercise.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^[a-zA-Z0-9_-]{1,100}$/.test(id))).toBe(true);
  });
});
