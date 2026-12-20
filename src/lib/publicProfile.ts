import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firebase, modeInfo } from './firebase';

/**
 * publicProfiles/{uid} is the ONLY profile data other signed-in users can read: display name + a tiny thumbnail.
 * Everything else (email, bio, username, full picture, activity) stays in the private users/{uid} document.
 */
export interface PublicProfile { displayName: string; thumb: string | null }

export const THUMB_SIZE = 64;
export const MAX_THUMB_CHARS = 10_000;
export const MAX_NAME_CHARS = 60;
const THUMB_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

export function validThumb(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_THUMB_CHARS && THUMB_PATTERN.test(value);
}

/** The exact document written to Firestore: three whitelisted keys, nothing private. */
export function publicProfileDoc(displayName: string, thumb: string | null, now = Date.now()): { displayName: string; thumb: string | null; updatedAt: number } {
  const name = displayName.trim().slice(0, MAX_NAME_CHARS) || 'Learner';
  return { displayName: name, thumb: validThumb(thumb) ? thumb : null, updatedAt: now };
}

/** Shrink a stored profile picture to a ~64px JPEG thumbnail (a few KB). Returns null when it cannot be made small enough. */
export async function makeThumbnail(dataUrl: string | null | undefined): Promise<string | null> {
  if (!dataUrl) return null;
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const bitmap = await createImageBitmap(blob);
    try {
      const scale = THUMB_SIZE / Math.max(bitmap.width, bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(bitmap, 0, 0, w, h);
      for (const q of [0.8, 0.6, 0.4]) {
        const url = canvas.toDataURL('image/jpeg', q);
        if (validThumb(url)) return url;
      }
      return null;
    } finally { bitmap.close(); }
  } catch { return null; }
}

export async function savePublicProfile(uid: string, displayName: string, picture: string | null | undefined): Promise<void> {
  if (modeInfo.mode !== 'firebase') return;
  const thumb = await makeThumbnail(picture);
  await setDoc(doc(firebase().db, 'publicProfiles', uid), publicProfileDoc(displayName, thumb));
}

const cache = new Map<string, Promise<PublicProfile | null>>();
export function loadPublicProfile(uid: string): Promise<PublicProfile | null> {
  if (modeInfo.mode !== 'firebase' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return Promise.resolve(null);
  let hit = cache.get(uid);
  if (!hit) {
    hit = getDoc(doc(firebase().db, 'publicProfiles', uid)).then((snap) => {
      const d = snap.data();
      return snap.exists() && d ? { displayName: typeof d.displayName === 'string' ? d.displayName : 'Learner', thumb: validThumb(d.thumb) ? d.thumb : null } : null;
    }).catch(() => { cache.delete(uid); return null; });
    cache.set(uid, hit);
  }
  return hit;
}
export function forgetPublicProfile(uid: string): void { cache.delete(uid); }

/** Best-effort one-time sync for existing accounts that already have a picture but no public profile yet. */
export async function ensurePublicProfile(uid: string, displayName: string, picture: string | null | undefined): Promise<void> {
  if (modeInfo.mode !== 'firebase') return;
  const existing = await loadPublicProfile(uid);
  if (existing && existing.displayName === (displayName.trim().slice(0, MAX_NAME_CHARS) || 'Learner')) return;
  await savePublicProfile(uid, displayName, picture);
  forgetPublicProfile(uid);
}
