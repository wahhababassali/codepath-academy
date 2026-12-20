import { describe, expect, it } from 'vitest';
import { CERTIFICATE_COURSES, courseEligibility } from './certificates';
import { COURSE_NAMES } from '../../api/_lib/certFormat';
import { emptyProgress, type Progress } from './progress';
import { COURSES } from '../content/courses';
import { LANG_IDS } from './langs';

describe('certificates for every course (browser side)', () => {
  it('covers all eight courses, matching the names the server uses', () => {
    expect(CERTIFICATE_COURSES).toEqual(['Java', 'Python', 'JavaScript', 'C++', 'MySQL', 'C#', 'Kotlin', 'Go']);
    expect(CERTIFICATE_COURSES).toEqual(LANG_IDS.map((id) => COURSE_NAMES[id]));
  });
  it('a new student is eligible for nothing', () => {
    expect(LANG_IDS.map((id) => courseEligibility(emptyProgress(), id).eligible)).toEqual(Array(8).fill(false));
  });
  it('eligibility needs every lesson complete and every quiz passed at 70%, per course', () => {
    const topics = COURSES.go.topics;
    const done: Progress = { ...emptyProgress(), completed: Object.fromEntries(topics.map((t) => [t.id, 1])) };
    expect(courseEligibility(done, 'go').eligible).toBe(false);
    const failing = { ...done, attempts: topics.map((t, i) => ({ id: `f${i}`, topicId: t.id, score: 6, total: 10, at: 1, missed: [], byKind: {} })) };
    expect(courseEligibility(failing, 'go').eligible).toBe(false);
    const passing = { ...done, attempts: topics.map((t, i) => ({ id: `p${i}`, topicId: t.id, score: 7, total: 10, at: 1, missed: [], byKind: {} })) };
    const go = courseEligibility(passing, 'go');
    expect(go.eligible).toBe(go.projectsAvailable === 0 || go.projectDone);
    expect(courseEligibility(passing, 'python').eligible).toBe(false);
  });
});
