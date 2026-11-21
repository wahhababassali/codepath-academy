import { useState } from 'react';
import { PageHero } from '../components/PageHero';
import { useApp } from '../lib/auth';
import { FEEDBACK_CATEGORIES, MAX_MESSAGE, feedbackGoesToCloud, readMine, submitFeedback, type FeedbackCategory, type SavedFeedback } from '../lib/feedback';

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z';
const WORDS = ['', 'Poor', 'Could be better', 'Good', 'Very good', 'Excellent'];

export function Stars({ value, size = 22 }: { value: number; size?: number }) {
  return (
    <span className="fbstars static" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <svg key={n} width={size} height={size} viewBox="0 0 24 24" className={n <= value ? 'on' : ''} aria-hidden="true"><path d={STAR} /></svg>)}
    </span>
  );
}

export function Feedback() {
  const { user } = useApp();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [category, setCategory] = useState<FeedbackCategory>('General');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const [mine, setMine] = useState<SavedFeedback[]>(() => readMine());

  const shown = hover || rating;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    if (rating === 0) { setError('Please choose a star rating first.'); return; }
    setState('sending');
    try {
      await submitFeedback({ rating, category, message }, { uid: user.uid, name: user.name });
      setMine(readMine());
      setState('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setState('idle');
      setError(err instanceof Error && !/permission|firestore|network/i.test(err.message) ? err.message : 'Your feedback could not be sent. Check your connection and try again.');
    }
  };
  const again = () => { setRating(0); setMessage(''); setCategory('General'); setState('idle'); };

  return (
    <>
      <PageHero art="trophy" eyebrow="Your voice" title="Rate CodePath Academy" lede="Tell us what you think. Give the site a star rating and say what you like or what should be better. Every message helps improve the Academy." />

      {state === 'done' ? (
        <section className="card fb-thanks" role="status">
          <span className="fb-check" aria-hidden="true">✓</span>
          <h2>Thank you for your feedback</h2>
          <p>You rated the Academy <strong>{rating} out of 5</strong>.</p>
          <p className="muted small">{feedbackGoesToCloud ? 'Your message was sent to the creator.' : 'This is the single-file version, so your message is saved in this browser only and was not sent to anyone. In the online version it goes to the creator.'}</p>
          <div className="btns"><button type="button" className="btn alt" onClick={again}>Send more feedback</button></div>
        </section>
      ) : (
        <form className="card fb-form" onSubmit={send} noValidate>
          <fieldset className="fb-rate">
            <legend>How would you rate the site?</legend>
            <div className="fbstars" role="radiogroup" aria-label="Star rating" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={`fbstar${n <= shown ? ' on' : ''}`} onMouseEnter={() => setHover(n)}>
                  <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} star${n > 1 ? 's' : ''}: ${WORDS[n]}`} />
                  <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
                </label>
              ))}
            </div>
            <p className="fb-word" aria-live="polite">{shown ? WORDS[shown] : 'Tap a star'}</p>
          </fieldset>

          <fieldset className="fb-cat">
            <legend>What is it about?</legend>
            <div className="chips">
              {FEEDBACK_CATEGORIES.map((c) => (
                <button key={c} type="button" className={`chipbtn${category === c ? ' on' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="fb-msg">Your thoughts and ideas (optional)</label>
            <textarea id="fb-msg" rows={5} maxLength={MAX_MESSAGE} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What do you like? What is confusing? What should we improve or add?" />
            <span className="muted small">{message.length} / {MAX_MESSAGE}</span>
          </div>

          {error && <p className="error" role="alert">{error}</p>}
          <div className="btns"><button type="submit" className="btn yellow" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send feedback'}</button></div>
          <p className="muted small">{feedbackGoesToCloud ? `Sent as ${user?.name ?? 'you'}. Only the creator can read it.` : 'You are using the single-file version: feedback stays in this browser.'}</p>
        </form>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="mine-h">
          <h2 id="mine-h">Your earlier feedback</h2>
          <ul className="fb-list">
            {mine.map((m) => (
              <li key={m.at} className="card"><Stars value={m.rating} size={18} /><span className="chip">{m.category}</span>{m.message && <p>{m.message}</p>}<span className="muted small">{new Date(m.at).toLocaleString()}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
