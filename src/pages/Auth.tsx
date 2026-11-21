import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { Globe, type Pin } from '../components/Globe';
import { ColorModeToggle } from '../components/ColorMode';
import '../home.css';
import '../auth.css';

const PINS: Pin[] = [
  { id: '156', name: 'China', lat: 32.06, lon: 118.8, home: true },
  { id: '288', name: 'Ghana', lat: 5.6, lon: -0.19 },
  { id: '566', name: 'Nigeria', lat: 9.06, lon: 7.49 },
  { id: '404', name: 'Kenya', lat: -1.29, lon: 36.82 },
  { id: '356', name: 'India', lat: 28.6, lon: 77.2 },
  { id: '826', name: 'UK', lat: 51.5, lon: -0.12 },
  { id: '840', name: 'USA', lat: 38.9, lon: -77 },
  { id: '076', name: 'Brazil', lat: -15.8, lon: -47.9 },
];
const noop = () => {};

const SLIDES = [
  'Learn Java from your first program to real-world projects.',
  'Run real Java code right in your browser. No setup needed.',
  'Test yourself with quizzes and challenge a friend.',
];

function Eye({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function Auth() {
  const app = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const dest = from && from.startsWith('/') && !from.startsWith('/auth') && !from.startsWith('/account') ? from : '/dashboard';
  const [tab, setTab] = useState<'in' | 'up'>(params.get('mode') === 'up' ? 'up' : 'in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const [flow, setFlow] = useState<'auth' | 'reset' | 'verify'>('auth');

  useEffect(() => {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const h = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 5200);
    return () => clearInterval(h);
  }, []);

  if (app.user) return <Navigate to={dest} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (flow === 'reset') {
        await app.sendPasswordReset(email);
        setNotice('If an account exists for this email, password reset instructions have been sent.');
      } else if (tab === 'up') {
        await app.signUp(name, email, password);
        setFlow('verify');
        setNotice(`We sent a verification link to ${email.trim()}. Verify your email, then sign in.`);
      } else {
        const result = await app.signIn(email, password);
        if (result === 'verification-required') {
          setFlow('verify');
          setNotice(`Your email is not verified yet. We sent a verification link to ${email.trim()}.`);
        } else {
          nav(dest);
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const resendVerification = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const verified = await app.resendVerification(email, password);
      if (verified) nav(dest);
      else setNotice(`A new verification link has been sent to ${email.trim()}.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const signInWithGoogle = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await app.signInWithGoogle();
      nav(dest);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const signInWithGitHub = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await app.signInWithGitHub();
      nav(dest);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const switchTab = (t: 'in' | 'up') => { setTab(t); setFlow('auth'); setError(''); setNotice(''); };

  return (
    <div className="au">
      <div className="au-bg" aria-hidden="true"><i /><i /></div>
      <ColorModeToggle className="auth-theme-toggle" />
      <main className="au-card">
        <section className="au-form" aria-labelledby="au-h">
          <Link to="/" className="au-brand"><span className="au-logo" aria-hidden="true">{'{ }'}</span>CodePath Academy</Link>
          <h1 id="au-h">{flow === 'reset' ? 'Forgot password?' : flow === 'verify' ? 'Check your email' : tab === 'in' ? 'Hello Again!' : 'Welcome!'}</h1>
          <p className="au-sub">{flow === 'reset' ? 'Reset your password' : flow === 'verify' ? 'Verify your email address' : tab === 'in' ? 'Sign in to continue your lessons' : 'Create a free account to start learning Java'}</p>

          {flow === 'verify' ? (
            <div className="au-flow">
              <p className="au-info" role="status">{notice}</p>
              {error && <p className="au-error" role="alert">{error}</p>}
              <button type="button" className="au-submit" onClick={() => void resendVerification()} disabled={busy}>
                {busy ? 'Please wait…' : 'Resend verification email'}
              </button>
              <button type="button" className="au-text-btn" onClick={() => { setFlow('auth'); setTab('in'); setError(''); setNotice(''); }}>Back to sign in</button>
            </div>
          ) : flow === 'reset' ? (
            <form onSubmit={(e) => void submit(e)} noValidate>
              <div className="au-field">
                <label className="sr" htmlFor="acc-email">Email</label>
                <input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Email" />
              </div>
              {error && <p className="au-error" role="alert">{error}</p>}
              {notice && <p className="au-info" role="status">{notice}</p>}
              <button type="submit" className="au-submit" disabled={busy}>{busy ? 'Please wait…' : 'Send reset link'}</button>
              <button type="button" className="au-text-btn" onClick={() => { setFlow('auth'); setError(''); setNotice(''); }}>Back to sign in</button>
            </form>
          ) : (
            <>
              {app.mode.mode === 'firebase' && (
                <>
                  <p className="au-register">
                    {tab === 'in' ? (
                      <>Don&apos;t have an account? <button type="button" onClick={() => switchTab('up')}>Register</button></>
                    ) : (
                      <>Already have an account? <button type="button" onClick={() => switchTab('in')}>Sign in</button></>
                    )}
                  </p>
                  <div className="au-social" aria-label="Social sign-in options">
                    <button type="button" className="au-social-btn" onClick={() => void signInWithGoogle()} disabled={busy} aria-label="Continue with Google" title="Continue with Google">
                      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                        <path fill="#4285F4" d="M21.35 12.2c0-.71-.06-1.23-.2-1.77H12v3.22h5.38a4.6 4.6 0 0 1-2 3.02l-.02.12 2.9 2.24.2.02c1.84-1.7 2.89-4.2 2.89-6.85z" />
                        <path fill="#34A853" d="M12 21.75c2.55 0 4.69-.84 6.26-2.28l-2.98-2.31c-.8.54-1.87.91-3.28.91a5.7 5.7 0 0 1-5.39-3.94l-.11.01-2.92 2.26-.04.1A9.47 9.47 0 0 0 12 21.75z" />
                        <path fill="#FBBC05" d="M6.61 14.13A5.84 5.84 0 0 1 6.3 12c0-.74.11-1.46.3-2.13v-.12l-2.96-2.3-.1.05A9.67 9.67 0 0 0 2.49 12c0 1.56.37 3.04 1.05 4.35l3.07-2.22z" />
                        <path fill="#EA4335" d="M12 5.93c1.77 0 2.96.76 3.64 1.4l2.66-2.59A9.1 9.1 0 0 0 12 2.25 9.47 9.47 0 0 0 3.54 7.65l3.07 2.22A5.72 5.72 0 0 1 12 5.93z" />
                      </svg>
                    </button>
                    <button type="button" className="au-social-btn" onClick={() => void signInWithGitHub()} disabled={busy} aria-label="Continue with GitHub" title="Continue with GitHub">
                      <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="currentColor">
                        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.46-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86V21c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
                      </svg>
                    </button>
                  </div>
                  <div className="au-or"><span>or continue with email</span></div>
                </>
              )}
              <form onSubmit={(e) => void submit(e)} noValidate>
                {tab === 'up' && (
                  <div className="au-field">
                    <label className="sr" htmlFor="acc-name">Name</label>
                    <input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} placeholder="Name" />
                  </div>
                )}
                <div className="au-field">
                  <label className="sr" htmlFor="acc-email">Email</label>
                  <input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Email" />
                </div>
                <div className="au-field">
                  <label className="sr" htmlFor="acc-pw">Password</label>
                  <div className="au-pw">
                    <input id="acc-pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === 'up' ? 'new-password' : 'current-password'} placeholder={tab === 'up' ? 'Password (at least 8 characters)' : 'Password'} />
                    <button type="button" className="au-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}><Eye off={!show} /></button>
                  </div>
                </div>
                {error && <p className="au-error" role="alert">{error}</p>}
                <button type="submit" className="au-submit" disabled={busy || (tab === 'up' && app.mode.mode !== 'firebase')}>{busy ? 'Please wait…' : tab === 'in' ? 'Sign in' : 'Create account'}</button>
              </form>
              {tab === 'in' && app.mode.mode === 'firebase' && (
                <button type="button" className="au-text-btn au-forgot" onClick={() => { setFlow('reset'); setError(''); setNotice(''); }}>Forgot password?</button>
              )}
              {tab === 'up' && app.mode.mode !== 'firebase' && (
                <p className="au-info">Email verification needs a Firebase-enabled hosted build. Account creation is unavailable in local mode.</p>
              )}
              {app.mode.mode !== 'firebase' && (
                <p className="au-switch">
                  {tab === 'in' ? 'New here?' : 'Already have an account?'}{' '}
                  <button type="button" onClick={() => switchTab(tab === 'in' ? 'up' : 'in')}>{tab === 'in' ? 'Create an account' : 'Sign in'}</button>
                </p>
              )}
            </>
          )}
          <p className="au-mode">
            {app.mode.mode === 'firebase'
              ? 'Cloud account: your progress is stored securely in Firebase and follows you to any device.'
              : `Local mode. ${app.mode.reason} Existing local accounts can still sign in, but new accounts and password resets require Firebase.`}
          </p>
        </section>

        <aside className="au-art" aria-label="About CodePath Academy">
          <div className="au-globe"><Globe pins={PINS} focusId={null} onPick={noop} /></div>
          <div className="au-cap">
            <p key={slide} className="au-slide" aria-live="off">{SLIDES[slide]}</p>
            <div className="au-arrows">
              <button type="button" onClick={() => setSlide((s) => (s + SLIDES.length - 1) % SLIDES.length)} aria-label="Previous message">←</button>
              <button type="button" onClick={() => setSlide((s) => (s + 1) % SLIDES.length)} aria-label="Next message">→</button>
              <span className="au-dots" aria-hidden="true">{SLIDES.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} />)}</span>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
