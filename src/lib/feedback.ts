import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { firebase, modeInfo } from './firebase';

export const FEEDBACK_CATEGORIES = ['General', 'Lessons', 'Quizzes', 'Code Editor', 'Design and look', 'Resources', 'Bug report', 'Support request', 'Feature suggestion'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export const MAX_MESSAGE = 1000;

export interface FeedbackInput { rating: number; category: FeedbackCategory; message: string }
export interface SavedFeedback extends FeedbackInput { at: number }

const KEY = 'codepath.feedback.mine';
export const readMine = (): SavedFeedback[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedFeedback[]; } catch { return []; }
};
const rememberMine = (f: FeedbackInput) => {
  try { localStorage.setItem(KEY, JSON.stringify([{ ...f, at: Date.now() }, ...readMine()].slice(0, 20))); } catch { /* storage may be blocked */ }
};

export function validateFeedback(f: FeedbackInput): string | null {
  if (!Number.isInteger(f.rating) || f.rating < 1 || f.rating > 5) return 'Please choose a star rating from 1 to 5.';
  if (f.message.length > MAX_MESSAGE) return `Please keep your comment under ${MAX_MESSAGE} characters.`;
  return null;
}

/** Where feedback goes: Firestore in the cloud build, this browser only in the single-file/local build. */
export const feedbackGoesToCloud = modeInfo.mode === 'firebase';

export async function submitFeedback(f: FeedbackInput, user: { uid: string; name: string }): Promise<void> {
  const bad = validateFeedback(f);
  if (bad) throw new Error(bad);
  const clean = { rating: f.rating, category: f.category, message: f.message.trim() };
  if (feedbackGoesToCloud) {
    await addDoc(collection(firebase().db, 'feedback'), { ...clean, uid: user.uid, name: user.name.slice(0, 40), createdAt: serverTimestamp() });
    if (clean.category === 'Bug report' || clean.category === 'Support request' || clean.category === 'Feature suggestion') {
      await addDoc(collection(firebase().db, 'supportRequests'), {
        uid: user.uid,
        name: user.name.slice(0, 40),
        category: clean.category,
        message: clean.message,
        rating: clean.rating,
        status: 'Pending',
        createdAt: serverTimestamp(),
      });
    }
  }
  rememberMine(clean);
}
