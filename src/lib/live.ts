// Live matches: any number of signed-in players share one room, found by an 8-character code.
// This file holds the types and the pure logic (easy to test). The database code is in liveStore.ts.
import type { ChallengeSpec } from './challenge';

export interface RoomDoc {
  id: string; // the room code; also spec.id
  spec: ChallengeSpec;
  hostUid: string;
  hostName: string;
  title: string;
  /** Scheduled start, in milliseconds since 1970 (server clock). */
  startAt: number;
  maxPlayers: number;
  state: 'lobby' | 'finished';
  createdAt: number;
}

export interface PlayerDoc {
  uid: string;
  name: string;
  joinedAt: number;
  answered: number;
  correct: number;
  answers: number[];
  finished: boolean;
  score: number;
  total: number;
  ms: number;
}

export interface MyRoom {
  id: string;
  title: string;
  role: 'host' | 'player';
  startAt: number;
  kind: 'quiz' | 'code';
  at: number;
}

export interface Invite {
  roomId: string;
  fromUid: string;
  fromName: string;
  title: string;
  startAt: number;
  kind: 'quiz' | 'code';
  at: number;
}

export interface Friend { uid: string; name: string }

export type Unsub = () => void;

export interface LiveBackend {
  /** Current time on the server's clock (corrected for a wrong device clock). */
  now(): number;
  createRoom(room: Omit<RoomDoc, 'createdAt'>): Promise<void>;
  getRoom(id: string): Promise<RoomDoc | null>;
  watchRoom(id: string, cb: (r: RoomDoc | null) => void, onError: (e: unknown) => void): Unsub;
  watchPlayers(id: string, cb: (p: PlayerDoc[]) => void, onError: (e: unknown) => void): Unsub;
  join(room: RoomDoc, uid: string, name: string): Promise<void>;
  leave(roomId: string, uid: string): Promise<void>;
  progress(roomId: string, uid: string, answered: number, correct: number, answers: number[]): Promise<void>;
  finish(roomId: string, uid: string, r: { answered: number; correct: number; total: number; ms: number; answers: number[] }): Promise<void>;
  setStart(roomId: string, startAt: number): Promise<void>;
  endRoom(roomId: string): Promise<void>;
  myRooms(uid: string): Promise<MyRoom[]>;
  /** Make this player findable by their friend code. Safe to call on every sign-in. */
  registerFriend(uid: string, name: string): Promise<void>;
  findFriend(code: string): Promise<Friend | null>;
  sendInvite(toUid: string, invite: Invite): Promise<void>;
  watchInvites(uid: string, cb: (list: Invite[]) => void, onError: (e: unknown) => void): Unsub;
  dismissInvite(uid: string, roomId: string): Promise<void>;
}

// ---- codes and links ----

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export function makeRoomCode(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return s;
}

/** Accepts a bare code (any case, spaces or dashes allowed) or a whole link that contains `room=CODE`. */
export function normalizeCode(text: string): string | null {
  const t = text.trim();
  const m = /[?&]room=([A-Za-z0-9]+)/.exec(t);
  const raw = (m ? m[1] : t).replace(/[\s-]/g, '').toUpperCase();
  return /^[A-HJ-NP-Z2-9]{8}$/.test(raw) ? raw : null;
}

export const roomLink = (code: string, base = location.href.split('#')[0]) => `${base}#/challenge?room=${code}`;

export const prettyCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

// ---- friend codes ----
// A friend code is worked out from the account id, so it never changes and needs no extra storage.

export function friendCodeFor(uid: string): string {
  let h = 2166136261;
  let out = '';
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ (uid.charCodeAt(i) + round), 16777619) >>> 0;
    out += ALPHABET[h % ALPHABET.length];
  }
  return out;
}

export function normalizeFriendCode(text: string): string | null {
  const raw = text.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-HJ-NP-Z2-9]{8}$/.test(raw) ? raw : null;
}

// ---- schedule ----

export const START_PRESETS = [
  { id: '2', label: 'In 2 minutes', ms: 2 * 60_000 },
  { id: '10', label: 'In 10 minutes', ms: 10 * 60_000 },
  { id: '30', label: 'In 30 minutes', ms: 30 * 60_000 },
  { id: '60', label: 'In 1 hour', ms: 60 * 60_000 },
  { id: 'custom', label: 'Pick a date and time', ms: 0 },
] as const;

export function startFromPreset(id: string, now: number, customLocal: string): number | null {
  if (id === 'custom') {
    const t = new Date(customLocal).getTime();
    return Number.isFinite(t) ? t : null;
  }
  const p = START_PRESETS.find((x) => x.id === id);
  return p ? now + p.ms : null;
}

/** Value for an <input type="datetime-local"> in the user's own time zone. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

export type Phase = 'ended' | 'lobby' | 'countdown' | 'live';

export const COUNTDOWN_MS = 10_000;

export function phaseOf(room: Pick<RoomDoc, 'state' | 'startAt'>, now: number): Phase {
  if (room.state === 'finished') return 'ended';
  if (now >= room.startAt) return 'live';
  if (room.startAt - now <= COUNTDOWN_MS) return 'countdown';
  return 'lobby';
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`;
}

// ---- joining ----

export type JoinCheck = { ok: true } | { ok: false; reason: string };

export function canJoin(room: RoomDoc, players: PlayerDoc[], uid: string): JoinCheck {
  if (players.some((p) => p.uid === uid)) return { ok: false, reason: 'You are already in this match.' };
  if (room.state === 'finished') return { ok: false, reason: 'This match has ended.' };
  if (players.length >= room.maxPlayers) return { ok: false, reason: `This match is full (${room.maxPlayers} players).` };
  return { ok: true };
}

// ---- leaderboard ----

export interface Ranked extends PlayerDoc {
  rank: number | null; // null while still playing
  status: 'finished' | 'playing' | 'waiting' | 'dnf';
}

/** Finished players first: higher score, then lower time. Ties share a rank. */
export function rankPlayers(players: PlayerDoc[], started: boolean, ended: boolean): Ranked[] {
  const done = players.filter((p) => p.finished).sort((a, b) => b.score - a.score || a.ms - b.ms || a.joinedAt - b.joinedAt);
  const rest = players.filter((p) => !p.finished).sort((a, b) => b.answered - a.answered || a.joinedAt - b.joinedAt);
  const out: Ranked[] = [];
  done.forEach((p, i) => {
    const prev = done[i - 1];
    const tie = prev && prev.score === p.score && prev.ms === p.ms;
    out.push({ ...p, rank: tie ? (out[i - 1].rank as number) : i + 1, status: 'finished' });
  });
  rest.forEach((p) => out.push({ ...p, rank: null, status: ended ? 'dnf' : started ? 'playing' : 'waiting' }));
  return out;
}

export function allFinished(players: PlayerDoc[]): boolean {
  return players.length > 0 && players.every((p) => p.finished);
}

/** Everyone sharing first place, but only if they actually scored something. */
export function winners(ranked: Ranked[]): Ranked[] {
  return ranked.filter((r) => r.rank === 1 && r.score > 0);
}

// ---- calendar file ----

const icsDate = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;');

export function makeIcs(room: Pick<RoomDoc, 'id' | 'title' | 'startAt' | 'hostName'>, link: string, durationMin = 20): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CodePath Academy//Live match//EN',
    'BEGIN:VEVENT',
    `UID:${room.id}@codepath-academy`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(room.startAt)}`,
    `DTEND:${icsDate(room.startAt + durationMin * 60_000)}`,
    `SUMMARY:${icsText(`CodePath match: ${room.title}`)}`,
    `DESCRIPTION:${icsText(`Hosted by ${room.hostName}. Join with code ${prettyCode(room.id)}: ${link}`)}`,
    `URL:${link}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
