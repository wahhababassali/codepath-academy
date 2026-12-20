// Database side of live matches (Firestore). The screens use only the LiveBackend interface from live.ts.
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc, updateDoc, type Timestamp } from 'firebase/firestore';
import { firebase, modeInfo } from './firebase';
import { friendCodeFor, type Friend, type Invite, type LiveBackend, type MyRoom, type PlayerDoc, type RoomDoc } from './live';

/** True when live matches can work: they need cloud accounts, so players can see each other's data. */
export const liveSupported = modeInfo.mode === 'firebase';

/** Test builds swap this file for a fake; the real app never overrides who the user is. */
export const identityOverride = (): { uid: string; name: string } | null => null;

let skew = 0; // serverTime - deviceTime, learned from server timestamps we write
const toMs = (t: unknown, fallback: number): number => (t && typeof (t as Timestamp).toMillis === 'function' ? (t as Timestamp).toMillis() : fallback);

function roomFrom(id: string, d: Record<string, unknown>): RoomDoc {
  return {
    id,
    spec: d.spec as RoomDoc['spec'],
    hostUid: String(d.hostUid),
    hostName: String(d.hostName),
    title: String(d.title ?? ''),
    startAt: Number(d.startAt),
    maxPlayers: Number(d.maxPlayers) || 2,
    state: d.state === 'finished' ? 'finished' : 'lobby',
    createdAt: toMs(d.createdAt, 0),
  };
}

function playerFrom(uid: string, d: Record<string, unknown>): PlayerDoc {
  return {
    uid,
    name: String(d.name ?? 'Player'),
    joinedAt: toMs(d.joinedAt, Date.now()),
    answered: Number(d.answered) || 0,
    correct: Number(d.correct) || 0,
    answers: Array.isArray(d.answers) ? d.answers.filter((answer): answer is number => Number.isInteger(answer) && answer >= 0 && answer <= 3).slice(0, 30) : [],
    finished: d.finished === true,
    score: Number(d.score) || 0,
    total: Number(d.total) || 0,
    ms: Number(d.ms) || 0,
  };
}

async function learnSkew(read: () => Promise<unknown>, sentAt: number): Promise<void> {
  try {
    const server = toMs(await read(), NaN);
    if (!Number.isFinite(server)) return;
    const mid = sentAt + (Date.now() - sentAt) / 2; // the write happened somewhere in the middle
    skew = server - mid;
  } catch {
    /* the clock estimate is a nicety; matches still work without it */
  }
}

const mine = (uid: string, id: string) => doc(firebase().db, 'users', uid, 'rooms', id);

export const liveBackend: LiveBackend = {
  now: () => Date.now() + skew,

  async createRoom(room) {
    const { db } = firebase();
    const ref = doc(db, 'rooms', room.id);
    const t0 = Date.now();
    await setDoc(ref, {
      spec: room.spec,
      hostUid: room.hostUid,
      hostName: room.hostName,
      title: room.title,
      startAt: room.startAt,
      maxPlayers: room.maxPlayers,
      state: 'lobby',
      createdAt: serverTimestamp(),
    });
    await learnSkew(async () => (await getDoc(ref)).data()?.createdAt, t0);
    await setDoc(mine(room.hostUid, room.id), { title: room.title, role: 'host', startAt: room.startAt, kind: room.spec.kind, at: Date.now() });
  },

  async getRoom(id) {
    const snap = await getDoc(doc(firebase().db, 'rooms', id));
    return snap.exists() ? roomFrom(id, snap.data()) : null;
  },

  watchRoom(id, cb, onError) {
    return onSnapshot(doc(firebase().db, 'rooms', id), (s) => cb(s.exists() ? roomFrom(id, s.data()) : null), onError);
  },

  watchPlayers(id, cb, onError) {
    return onSnapshot(collection(firebase().db, 'rooms', id, 'players'), (s) => cb(s.docs.map((d) => playerFrom(d.id, d.data()))), onError);
  },

  async join(room, uid, name) {
    const { db } = firebase();
    const ref = doc(db, 'rooms', room.id, 'players', uid);
    const t0 = Date.now();
    await setDoc(ref, { name: name.slice(0, 40), joinedAt: serverTimestamp(), answered: 0, correct: 0, answers: [], finished: false, score: 0, total: 0, ms: 0 });
    await learnSkew(async () => (await getDoc(ref)).data()?.joinedAt, t0);
    await setDoc(mine(uid, room.id), { title: room.title, role: room.hostUid === uid ? 'host' : 'player', startAt: room.startAt, kind: room.spec.kind, at: Date.now() });
  },

  async leave(roomId, uid) {
    await deleteDoc(doc(firebase().db, 'rooms', roomId, 'players', uid));
  },

  async progress(roomId, uid, answered, correct, answers) {
    await updateDoc(doc(firebase().db, 'rooms', roomId, 'players', uid), { answered, correct, answers });
  },

  async finish(roomId, uid, r) {
    await updateDoc(doc(firebase().db, 'rooms', roomId, 'players', uid), {
      answered: r.total,
      correct: r.correct,
      answers: r.answers,
      finished: true,
      score: r.correct,
      total: r.total,
      ms: Math.max(0, Math.round(r.ms)),
    });
  },

  async setStart(roomId, startAt) {
    await updateDoc(doc(firebase().db, 'rooms', roomId), { startAt });
  },

  async endRoom(roomId) {
    await updateDoc(doc(firebase().db, 'rooms', roomId), { state: 'finished' });
  },

  async myRooms(uid) {
    const snap = await getDocs(collection(firebase().db, 'users', uid, 'rooms'));
    const list: MyRoom[] = snap.docs.map((d) => {
      const x = d.data();
      return { id: d.id, title: String(x.title ?? ''), role: x.role === 'host' ? 'host' : 'player', startAt: Number(x.startAt) || 0, kind: x.kind === 'code' ? 'code' : 'quiz', at: Number(x.at) || 0 };
    });
    return list.sort((a, b) => b.at - a.at).slice(0, 30);
  },

  async registerFriend(uid, name) {
    await setDoc(doc(firebase().db, 'friendCodes', friendCodeFor(uid)), { uid, name: name.slice(0, 40) });
  },

  async findFriend(code) {
    const snap = await getDoc(doc(firebase().db, 'friendCodes', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { uid: String(d.uid), name: String(d.name ?? 'Player') } satisfies Friend;
  },

  async sendInvite(toUid, inv) {
    await setDoc(doc(firebase().db, 'users', toUid, 'invites', inv.roomId), {
      fromUid: inv.fromUid, fromName: inv.fromName, title: inv.title, startAt: inv.startAt, kind: inv.kind, at: inv.at,
    });
  },

  watchInvites(uid, cb, onError) {
    return onSnapshot(collection(firebase().db, 'users', uid, 'invites'), (s) => {
      const list: Invite[] = s.docs.map((d) => {
        const x = d.data();
        return { roomId: d.id, fromUid: String(x.fromUid), fromName: String(x.fromName ?? 'Someone'), title: String(x.title ?? ''), startAt: Number(x.startAt) || 0, kind: x.kind === 'code' ? 'code' : 'quiz', at: Number(x.at) || 0 };
      });
      cb(list.sort((a, b) => b.at - a.at));
    }, onError);
  },

  async dismissInvite(uid, roomId) {
    await deleteDoc(doc(firebase().db, 'users', uid, 'invites', roomId));
  },
};
