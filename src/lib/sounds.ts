import correctUrl from '../assets/sounds/correct.mp3';
import wrongUrl from '../assets/sounds/wrong.mp3';

const URLS = { correct: correctUrl, wrong: wrongUrl } as const;

/** Plays the quiz feedback sound. Never throws: a blocked or missing sound must not break the quiz. */
export function playSound(kind: keyof typeof URLS): void {
  try {
    const audio = new Audio(URLS[kind]);
    audio.volume = 0.7;
    void audio.play().catch(() => {});
  } catch {
    /* audio unavailable */
  }
}
