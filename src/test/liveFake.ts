// TEST-ONLY stand-in for liveStore.ts: an in-memory database shared between browser tabs through
// localStorage, so end-to-end tests can play several "users" at once. It is only used when the app is
// built with `--mode livefake` (see vite.config.ts) and is never part of the real app.
import { friendCodeFor, type Invite, type LiveBackend, type MyRoom, type PlayerDoc, type RoomDoc } from '../lib/live';

export const liveSupported = true;

const KEY = 'cpa.fakelive';
interface Db { rooms: Record<string, RoomDoc>; players: Record<string, Record<string, PlayerDoc>>; mine: Record<string, MyRoom[]>; friends: Record<string, { uid: string; name: string }>; invites: Record<string, Invite[]> }

const read = (): Db => {
  try { const d = JSON.parse(localStorage.getItem(KEY) || '') as Db; d.friends ||= {}; d.invites ||= {}; return d; } catch { return { rooms: {}, players: {}, mine: {}, friends: {}, invites: {} }; }
};
const write = (d: Db) => localStorage.setItem(KEY, JSON.stringify(d));

export const identityOverride = (): { uid: string; name: string } | null => {
  const n = new URLSearchParams(location.hash.split('?')[1] || '').get('as') || sessionStorage.getItem('cpa.fakeas');
  if (!n) return null;
  sessionStorage.setItem('cpa.fakeas', n);
  return { uid: `u-${n}`, name: n };
};

const watch = <T,>(get: () => T, cb: (v: T) => void): (() => void) => {
  let last = '';
  const tick = () => { const v = get(); const s = JSON.stringify(v); if (s !== last) { last = s; cb(v); } };
  tick();
  const h = setInterval(tick, 200);
  return () => clearInterval(h);
};

export const liveBackend: LiveBackend = {
  now: () => Date.now(),
  async createRoom(room) {
    const d = read();
    if (d.rooms[room.id]) throw new Error('exists');
    d.rooms[room.id] = { ...room, createdAt: Date.now() };
    d.players[room.id] = {};
    (d.mine[room.hostUid] ||= []).push({ id: room.id, title: room.title, role: 'host', startAt: room.startAt, kind: room.spec.kind, at: Date.now() });
    write(d);
  },
  async getRoom(id) { return read().rooms[id] ?? null; },
  watchRoom(id, cb) { return watch(() => read().rooms[id] ?? null, cb); },
  watchPlayers(id, cb) { return watch(() => Object.values(read().players[id] ?? {}), cb); },
  async join(room, uid, name) {
    const d = read();
    if (d.rooms[room.id]?.state !== 'lobby') throw new Error('closed');
    (d.players[room.id] ||= {})[uid] = { uid, name, joinedAt: Date.now(), answered: 0, correct: 0, answers: [], finished: false, score: 0, total: 0, ms: 0 };
    (d.mine[uid] ||= []).push({ id: room.id, title: room.title, role: room.hostUid === uid ? 'host' : 'player', startAt: room.startAt, kind: room.spec.kind, at: Date.now() });
    write(d);
  },
  async leave(roomId, uid) { const d = read(); delete d.players[roomId]?.[uid]; write(d); },
  async progress(roomId, uid, answered, correct, answers) {
    const d = read(); const p = d.players[roomId]?.[uid]; if (p && !p.finished) { p.answered = answered; p.correct = correct; p.answers = answers; write(d); }
  },
  async finish(roomId, uid, r) {
    const d = read(); const p = d.players[roomId]?.[uid];
    if (p && !p.finished) { Object.assign(p, { answered: r.total, correct: r.correct, answers: r.answers, finished: true, score: r.correct, total: r.total, ms: Math.round(r.ms) }); write(d); }
  },
  async setStart(roomId, startAt) { const d = read(); if (d.rooms[roomId]) d.rooms[roomId].startAt = startAt; write(d); },
  async endRoom(roomId) { const d = read(); if (d.rooms[roomId]) d.rooms[roomId].state = 'finished'; write(d); },
  async myRooms(uid) { return (read().mine[uid] ?? []).slice().reverse(); },
  async registerFriend(uid, name) { const d = read(); d.friends[friendCodeFor(uid)] = { uid, name }; write(d); },
  async findFriend(code) { return read().friends[code] ?? null; },
  async sendInvite(toUid, inv) { const d = read(); const l = (d.invites[toUid] ||= []).filter((i) => i.roomId !== inv.roomId); l.push(inv); d.invites[toUid] = l; write(d); },
  watchInvites(uid, cb) { return watch(() => (read().invites[uid] ?? []).slice().sort((a, b) => b.at - a.at), cb); },
  async dismissInvite(uid, roomId) { const d = read(); d.invites[uid] = (d.invites[uid] ?? []).filter((i) => i.roomId !== roomId); write(d); },
};
