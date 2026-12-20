import { describe, expect, it } from 'vitest';
import { computeAnalytics, heatGrid } from './analytics';
import {
  buildQuiz, codeChoices, compatibleChallengeSpec, decide, decodeResult, decodeSpec, encodeResult, encodeSpec, challengeRecord, questionCountOptions, questionPool,
  newChallengeId, type ChallengeResult, type ChallengeSpec,
} from './challenge';
import { ALL_TOPICS } from '../content';
import { LANG_IDS } from './langs';
import {
  allFinished, canJoin, formatCountdown, friendCodeFor, makeIcs, makeRoomCode, normalizeCode, normalizeFriendCode, phaseOf, rankPlayers, startFromPreset, winners,
  type PlayerDoc, type RoomDoc,
} from './live';
import { emptyProgress } from './progress';

const spec: ChallengeSpec = { v: 1, id: 'abc123', kind: 'quiz', host: 'Ada', seed: 12345, n: 10, scope: 'all', ex: '', pool: questionPool('all').length, at: 1 };
const res = (o: Partial<ChallengeResult>): ChallengeResult => ({ cid: 'abc123', name: 'X', score: 5, total: 10, ms: 60000, kind: 'quiz', ...o });

describe('analytics', () => {
  it('is empty and honest for a brand-new learner', () => {
    const a = computeAnalytics(emptyProgress());
    expect(a.attempts).toBe(0);
    expect(a.accuracy).toBeNull();
    expect(a.trend).toEqual([]);
    expect(a.weakTopics).toEqual([]);
    expect(a.studyMinutes).toBe(0);
  });
  it('computes accuracy, trend and weak topics from attempts', () => {
    const p = emptyProgress();
    p.attempts = [
      { id: '1', topicId: 'l1-t1', score: 5, total: 10, at: 1000, missed: [], byKind: { concept: [5, 10] } },
      { id: '2', topicId: 'l1-t1', score: 9, total: 10, at: 2000, missed: [], byKind: { concept: [9, 10] } },
    ];
    const a = computeAnalytics(p);
    expect(a.attempts).toBe(2);
    expect(a.questionsAnswered).toBe(20);
    expect(a.accuracy).toBe(70);
    expect(a.bestPercent).toBe(90);
    expect(a.trend.map((t) => t.value)).toEqual([50, 90]);
  });
  it('includes manual-course progress in level analytics and study time', () => {
    const p = emptyProgress();
    p.completed['cpp1-t1'] = 1;
    const a = computeAnalytics(p);
    expect(a.levels.find((level) => level.courseId === 'cpp' && level.level === 1)?.done).toBe(1);
    expect(a.studyMinutes).toBeGreaterThan(0);
  });
  it('builds a Monday-first heat grid of 7-day columns', () => {
    const g = heatGrid({}, 4, new Date('2026-11-16T12:00:00').getTime());
    expect(g).toHaveLength(4);
    expect(g.every((c) => c.length === 7)).toBe(true);
  });
});

describe('friend challenge', () => {
  it('round-trips a challenge code and accepts it inside a link', () => {
    const code = encodeSpec(spec);
    const decoded = { ...spec, courseId: 'java' };
    expect(decodeSpec(code)).toEqual(decoded);
    expect(decodeSpec(`https://example.com/#/challenge?c=${code}`)).toEqual(decoded);
  });
  it('round-trips the selected course in challenge codes', () => {
    for (const courseId of LANG_IDS) {
      const courseSpec = { ...spec, courseId };
      expect(decodeSpec(encodeSpec(courseSpec))).toEqual(courseSpec);
    }
  });
  it('rejects tampered or unrelated text', () => {
    expect(decodeSpec('hello')).toBeNull();
    expect(decodeSpec('CP1-!!!')).toBeNull();
    expect(decodeResult(encodeResult(res({ score: 11 })))).toBeNull();
    expect(decodeResult(encodeSpec(spec))).toBeNull();
  });
  it('round-trips a result code, including non-ASCII names', () => {
    const r = res({ name: 'Wahhab Ali 你好' });
    expect(decodeResult(encodeResult(r))).toEqual(r);
  });
  it('gives both players exactly the same questions and option order', () => {
    const a = buildQuiz(spec).shown;
    const b = buildQuiz({ ...spec }).shown;
    expect(a).toHaveLength(10);
    expect(a.map((s) => s.question.id + s.options.join('|'))).toEqual(b.map((s) => s.question.id + s.options.join('|')));
    a.forEach((s) => expect(s.options[s.correct]).toBe(s.question.options[s.question.answer]));
    expect(buildQuiz({ ...spec, seed: 999 }).shown.map((s) => s.question.id)).not.toEqual(a.map((s) => s.question.id));
  });
  it('uses only questions from each selected course and keeps matches reproducible', () => {
    for (const courseId of LANG_IDS) {
      const pool = questionPool('all', courseId);
      expect(pool.length, `${courseId} question pool`).toBeGreaterThan(0);
      expect(pool.every(({ topicId }) => {
        const topic = ALL_TOPICS.find((item) => item.id === topicId);
        return (topic?.language ?? 'java') === courseId;
      })).toBe(true);
      expect(pool.every(({ question }) => question.options.length === 4
        && Number.isInteger(question.answer)
        && question.answer >= 0
        && question.answer < question.options.length)).toBe(true);

      const courseSpec: ChallengeSpec = {
        ...spec, courseId, n: Math.min(5, pool.length), pool: pool.length,
      };
      expect(compatibleChallengeSpec(courseSpec)).toBe(true);
      const first = buildQuiz(courseSpec);
      const second = buildQuiz({ ...courseSpec });
      expect(first.topicIds).toEqual(second.topicIds);
      expect(first.shown.map((item) => item.question.id)).toEqual(second.shown.map((item) => item.question.id));
      expect(new Set(first.topicIds.map((topicId, index) => `${topicId}:${first.shown[index].question.id}`)).size).toBe(first.shown.length);
      expect(first.topicIds.every((topicId) => pool.some((item) => item.topicId === topicId))).toBe(true);
    }
  });
  it('filters course questions by level and topic', () => {
    for (const courseId of LANG_IDS) {
      const levelQuestions = questionPool('L1', courseId);
      expect(levelQuestions.every(({ topicId }) =>
        ALL_TOPICS.some((topic) => topic.id === topicId
          && (topic.language ?? 'java') === courseId
          && topic.level === 1))).toBe(true);
      if (levelQuestions.length) {
        const topicId = levelQuestions[0].topicId;
        expect(questionPool(topicId, courseId).every((item) => item.topicId === topicId)).toBe(true);
      }
    }
  });
  it('rejects a course match if its question pool has changed or is underfilled', () => {
    const courseId = LANG_IDS.find((id) => id !== 'java')!;
    const pool = questionPool('all', courseId);
    const courseSpec: ChallengeSpec = { ...spec, courseId, n: pool.length + 1, pool: pool.length };
    expect(compatibleChallengeSpec(courseSpec)).toBe(false);
    expect(compatibleChallengeSpec({ ...courseSpec, n: 1, pool: pool.length + 1 })).toBe(false);
  });
  it('offers only question counts available in the selected pool', () => {
    expect(questionCountOptions(0)).toEqual([]);
    expect(questionCountOptions(3)).toEqual([3]);
    expect(questionCountOptions(12)).toEqual([5, 10]);
    expect(questionCountOptions(100)).toEqual([5, 10, 15, 20]);
  });
  it('decides by score, then time, and ties when nothing separates them', () => {
    expect(decide(res({ score: 8 }), res({ score: 6 }))).toBe('mine');
    expect(decide(res({ score: 6 }), res({ score: 8 }))).toBe('theirs');
    expect(decide(res({ ms: 30000 }), res({ ms: 40000 }))).toBe('mine');
    expect(decide(res({ ms: 50000 }), res({ ms: 40000 }))).toBe('theirs');
    expect(decide(res({}), res({}))).toBe('tie');
    expect(decide(res({ kind: 'code', score: 0, total: 1, ms: 1 }), res({ kind: 'code', score: 0, total: 1, ms: 9 }))).toBe('tie');
  });
  it('counts wins, losses and ties', () => {
    const r = challengeRecord([
      { spec, role: 'host', mine: res({ score: 9 }), theirs: res({ score: 3 }) },
      { spec, role: 'host', mine: res({ score: 2 }), theirs: res({ score: 3 }) },
      { spec, role: 'guest', mine: res({}) },
    ]);
    expect(r).toEqual({ played: 3, won: 1, lost: 1, tied: 0 });
  });
  it('only offers code challenges that need no input and have an expected output', () => {
    const c = codeChoices();
    expect(c.length).toBeGreaterThan(20);
    expect(c.every((x) => !x.exercise.stdin && x.exercise.expectedOutput.trim())).toBe(true);
  });
});

const pl = (o: Partial<PlayerDoc> & { uid: string }): PlayerDoc => ({ name: o.uid, joinedAt: 1, answered: 0, correct: 0, answers: [], finished: false, score: 0, total: 0, ms: 0, ...o });
const room = (o: Partial<RoomDoc> = {}): RoomDoc => ({ id: 'K7M2QX9P', spec, hostUid: 'h', hostName: 'Ada', title: 'T', startAt: 100_000, maxPlayers: 3, state: 'lobby', createdAt: 1, ...o });

describe('live matches', () => {
  it('makes unambiguous 8-character codes and reads them back from codes or links', () => {
    const c = makeRoomCode();
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(normalizeCode('k7m2-qx9p')).toBe('K7M2QX9P');
    expect(normalizeCode('https://x.test/#/challenge?room=K7M2QX9P')).toBe('K7M2QX9P');
    expect(normalizeCode('K7M2')).toBeNull();
    expect(normalizeCode('K7M2QX90')).toBeNull(); // 0 is never used
    expect(normalizeFriendCode('abcd-2345')).toBe('ABCD2345');
  });
  it('gives each account a stable friend code and different accounts different codes', () => {
    expect(friendCodeFor('uidOne123')).toBe(friendCodeFor('uidOne123'));
    expect(friendCodeFor('uidOne123')).not.toBe(friendCodeFor('uidTwo456'));
    expect(friendCodeFor('uidOne123')).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
  it('moves through lobby, countdown, live and ended', () => {
    const r = room();
    expect(phaseOf(r, 0)).toBe('lobby');
    expect(phaseOf(r, 95_000)).toBe('countdown');
    expect(phaseOf(r, 100_000)).toBe('live');
    expect(phaseOf({ ...r, state: 'finished' }, 0)).toBe('ended');
    expect(formatCountdown(65_000)).toBe('01:05');
    expect(formatCountdown(3_700_000)).toBe('1:01:40');
  });
  it('reads schedule presets and custom times', () => {
    expect(startFromPreset('10', 1000, '')).toBe(1000 + 600_000);
    expect(startFromPreset('custom', 0, 'not a date')).toBeNull();
    expect(startFromPreset('custom', 0, '2026-12-01T10:00')).toBe(new Date('2026-12-01T10:00').getTime());
  });
  it('stops joining when the match is full, ended, or you are already in', () => {
    const ps = [pl({ uid: 'a' }), pl({ uid: 'b' }), pl({ uid: 'c' })];
    expect(canJoin(room(), ps.slice(0, 2), 'z').ok).toBe(true);
    expect(canJoin(room(), ps, 'z').ok).toBe(false);
    expect(canJoin(room(), ps.slice(0, 1), 'a').ok).toBe(false);
    expect(canJoin(room({ state: 'finished' }), [], 'z').ok).toBe(false);
  });
  it('ranks by score then time, shares ties, and keeps unfinished players below', () => {
    const ps = [
      pl({ uid: 'slow', finished: true, score: 8, total: 10, ms: 90_000 }),
      pl({ uid: 'fast', finished: true, score: 8, total: 10, ms: 60_000 }),
      pl({ uid: 'best', finished: true, score: 10, total: 10, ms: 120_000 }),
      pl({ uid: 'mid', answered: 4 }),
      pl({ uid: 'tie', finished: true, score: 8, total: 10, ms: 60_000 }),
    ];
    const r = rankPlayers(ps, true, false);
    expect(r.map((x) => x.uid).slice(0, 3)).toEqual(['best', 'fast', 'tie']);
    expect(r.find((x) => x.uid === 'fast')?.rank).toBe(2);
    expect(r.find((x) => x.uid === 'tie')?.rank).toBe(2);
    expect(r.find((x) => x.uid === 'slow')?.rank).toBe(4);
    expect(r.find((x) => x.uid === 'mid')?.status).toBe('playing');
    expect(rankPlayers(ps, true, true).find((x) => x.uid === 'mid')?.status).toBe('dnf');
    expect(winners(r).map((x) => x.uid)).toEqual(['best']);
    expect(allFinished(ps)).toBe(false);
  });
  it('writes a calendar file with the code and link', () => {
    const ics = makeIcs(room(), 'https://x.test/#/challenge?room=K7M2QX9P');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:19700101T000140Z');
    expect(ics).toContain('K7M2-QX9P');
  });
  it('creates long unguessable ids for offline challenges', () => {
    const id = newChallengeId();
    expect(id.length).toBeGreaterThanOrEqual(16);
    expect(id).toMatch(/^[a-z0-9]+$/);
  });
});
