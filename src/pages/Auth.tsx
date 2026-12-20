import { useEffect, useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/Brand';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, Code2, Trophy } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp, isPreviewBuild, DEMO_EMAIL, DEMO_PASSWORD } from '../lib/auth';
import '../home.css';
import '../auth.css';
import '../cinema.css';
import fallbackBg from '../assets/hero-bg.jpg';

const SLIDES = [
  'Learn programming from your first program to real-world projects.',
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
  const calm = useReducedMotion();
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

  const heading = flow === 'reset' ? 'Forgot password?' : flow === 'verify' ? 'Check your email' : tab === 'in' ? 'Hello Again!' : 'Welcome!';
  const subtitle = flow === 'reset' ? 'Reset your password' : flow === 'verify' ? 'Verify your email address' : tab === 'in' ? 'Sign in to continue your lessons' : 'Create a free account to start learning Java';

  return (
    <div className="lm lm-space">
      <section className="lm-visual" aria-label="About CodePath Academy">
        <div className="lm-scene" style={{ backgroundImage: `url(${fallbackBg})` }}>
          {!calm && <video className="lm-video" src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202422_3ffb4889-c520-432d-8458-038009eb40df.mp4" poster="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202133_508c64b8-a31e-4290-bdfc-1187df70e0a6.png" autoPlay muted loop playsInline preload="auto" aria-hidden="true" />}
          <div className="lm-shade-overlay" aria-hidden="true" />
          <motion.ul className="lm-chips" aria-hidden="true" initial={calm ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            <li><BookOpen size={16} />Structured lessons</li>
            <li><Code2 size={16} />Built-in editor</li>
            <li><Trophy size={16} />Quizzes and projects</li>
          </motion.ul>
          <div className="lm-caption">
            <AnimatePresence mode="wait">
              <motion.p key={slide} className="lm-slide" aria-live="off" initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={calm ? undefined : { opacity: 0, y: -10 }} transition={{ duration: 0.4 }}>{SLIDES[slide]}</motion.p>
            </AnimatePresence>
            <div className="lm-arrows">
              <button type="button" onClick={() => setSlide((s) => (s + SLIDES.length - 1) % SLIDES.length)} aria-label="Previous message"><ChevronLeft size={18} aria-hidden="true" /></button>
              <span className="lm-dots" aria-hidden="true">{SLIDES.map((_, i) => <i key={i} className={i === slide ? 'on' : ''} />)}</span>
              <button type="button" onClick={() => setSlide((s) => (s + 1) % SLIDES.length)} aria-label="Next message"><ChevronRight size={18} aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </section>

      <main className="lm-auth">
        <motion.section className="lm-card" aria-labelledby="au-h" initial={calm ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
          <Link to="/" className="lm-brand"><BrandLogo on="dark" /></Link>
          <h1 id="au-h" className="lm-heading">{heading}</h1>
          <p className="lm-sub">{subtitle}</p>

          {flow === 'verify' ? (
            <div className="lm-flow">
              <p className="lm-info" role="status">{notice}</p>
              {error && <p className="lm-error" role="alert">{error}</p>}
              <button type="button" className="lm-primary" onClick={() => void resendVerification()} disabled={busy}>
                {busy ? 'Please wait…' : 'Resend verification email'}
              </button>
              <button type="button" className="lm-link" onClick={() => { setFlow('auth'); setTab('in'); setError(''); setNotice(''); }}>Back to sign in</button>
            </div>
          ) : flow === 'reset' ? (
            <form onSubmit={(e) => void submit(e)} noValidate>
              <div className="lm-group">
                <label htmlFor="acc-email">Email</label>
                <input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Email" />
              </div>
              {error && <p className="lm-error" role="alert">{error}</p>}
              {notice && <p className="lm-info" role="status">{notice}</p>}
              <button type="submit" className="lm-primary" disabled={busy}>{busy ? 'Please wait…' : 'Send reset link'}</button>
              <button type="button" className="lm-link" onClick={() => { setFlow('auth'); setError(''); setNotice(''); }}>Back to sign in</button>
            </form>
          ) : (
            <>
              <div className="lm-tabs" role="tablist" aria-label="Sign in or create an account">
                <button type="button" role="tab" aria-selected={tab === 'in'} className={`lm-tab${tab === 'in' ? ' active' : ''}`} onClick={() => switchTab('in')}>Sign in</button>
                <button type="button" role="tab" aria-selected={tab === 'up'} className={`lm-tab${tab === 'up' ? ' active' : ''}`} onClick={() => switchTab('up')}>Create account</button>
              </div>
              <form onSubmit={(e) => void submit(e)} noValidate>
                {tab === 'up' && (
                  <div className="lm-group">
                    <label htmlFor="acc-name">Name</label>
                    <input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} placeholder="Name" />
                  </div>
                )}
                <div className="lm-group">
                  <label htmlFor="acc-email">Email</label>
                  <input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Email" />
                </div>
                <div className="lm-group">
                  <label htmlFor="acc-pw">Password</label>
                  <div className="lm-pw">
                    <input id="acc-pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === 'up' ? 'new-password' : 'current-password'} placeholder={tab === 'up' ? 'Password (at least 8 characters)' : 'Password'} />
                    <button type="button" className="lm-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}><Eye off={!show} /></button>
                  </div>
                </div>
                {tab === 'in' && (
                  <div className="lm-options">
                    <button type="button" className="lm-textlink" onClick={() => { setFlow('reset'); setError(''); setNotice(''); }}>Forgot password?</button>
                  </div>
                )}
                {error && <p className="lm-error" role="alert">{error}</p>}
                <button type="submit" className="lm-primary" disabled={busy || (tab === 'up' && app.mode.mode !== 'firebase')}>{busy ? 'Please wait…' : tab === 'in' ? 'Sign in' : 'Create account'}</button>
              </form>
              <div className="lm-divider"><span>or continue with</span></div>
              <div className="lm-social" aria-label="Social sign-in options">
                <button type="button" className="lm-social-btn" onClick={() => void signInWithGoogle()} disabled={busy} aria-label="Continue with Google" title="Continue with Google">
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path fill="#4285F4" d="M21.35 12.2c0-.71-.06-1.23-.2-1.77H12v3.22h5.38a4.6 4.6 0 0 1-2 3.02l-.02.12 2.9 2.24.2.02c1.84-1.7 2.89-4.2 2.89-6.85z" />
                    <path fill="#34A853" d="M12 21.75c2.55 0 4.69-.84 6.26-2.28l-2.98-2.31c-.8.54-1.87.91-3.28.91a5.7 5.7 0 0 1-5.39-3.94l-.11.01-2.92 2.26-.04.1A9.47 9.47 0 0 0 12 21.75z" />
                    <path fill="#FBBC05" d="M6.61 14.13A5.84 5.84 0 0 1 6.3 12c0-.74.11-1.46.3-2.13v-.12l-2.96-2.3-.1.05A9.67 9.67 0 0 0 2.49 12c0 1.56.37 3.04 1.05 4.35l3.07-2.22z" />
                    <path fill="#EA4335" d="M12 5.93c1.77 0 2.96.76 3.64 1.4l2.66-2.59A9.1 9.1 0 0 0 12 2.25 9.47 9.47 0 0 0 3.54 7.65l3.07 2.22A5.72 5.72 0 0 1 12 5.93z" />
                  </svg>
                  Google
                </button>
                <button type="button" className="lm-social-btn" onClick={() => void signInWithGitHub()} disabled={busy} aria-label="Continue with GitHub" title="Continue with GitHub">
                  <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="currentColor">
                    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.46-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86V21c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
                  </svg>
                  GitHub
                </button>
              </div>
              {isPreviewBuild && tab === 'in' && (
                <p className="lm-info">Preview file: use the demo login <strong>{DEMO_EMAIL}</strong> / <strong>{DEMO_PASSWORD}</strong>.{' '}
                  <button type="button" className="lm-link inline" onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); }}>Fill it in</button></p>
              )}
              {tab === 'up' && app.mode.mode !== 'firebase' && (
                <p className="lm-info">Email verification needs a Firebase-enabled hosted build. Account creation is unavailable in local mode.</p>
              )}
            </>
          )}
          <p className="lm-mode">
            {app.mode.mode === 'firebase'
              ? 'Cloud account: your progress is stored securely in Firebase and follows you to any device.'
              : `Local mode. ${app.mode.reason} Existing local accounts can still sign in, but Google/GitHub sign-in, new accounts, and password resets require Firebase.`}
          </p>
        </motion.section>
      </main>
    </div>
  );
}
