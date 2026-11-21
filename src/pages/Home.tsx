import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Globe, type Pin } from '../components/Globe';
import { LanguageCards } from '../components/LanguageCards';
import { GLOSSARY, TOPICS, TOTAL_QUESTIONS } from '../content';
import { LEVELS } from '../content/curriculum';
import { ColorModeToggle } from '../components/ColorMode';
import '../home.css';

const PINS: Pin[] = [
  { id: '156', name: 'China', lat: 32.06, lon: 118.8, home: true },
  { id: '288', name: 'Ghana', lat: 5.6, lon: -0.19 },
  { id: '566', name: 'Nigeria', lat: 9.06, lon: 7.49 },
  { id: '404', name: 'Kenya', lat: -1.29, lon: 36.82 },
  { id: '710', name: 'South Africa', lat: -25.75, lon: 28.19 },
  { id: '818', name: 'Egypt', lat: 30.04, lon: 31.24 },
  { id: '356', name: 'India', lat: 28.61, lon: 77.21 },
  { id: '392', name: 'Japan', lat: 35.68, lon: 139.69 },
  { id: '036', name: 'Australia', lat: -35.28, lon: 149.13 },
  { id: '276', name: 'Germany', lat: 52.52, lon: 13.4 },
  { id: '826', name: 'United Kingdom', lat: 51.5, lon: -0.13 },
  { id: '840', name: 'United States', lat: 38.9, lon: -77.04 },
  { id: '124', name: 'Canada', lat: 45.42, lon: -75.7 },
  { id: '076', name: 'Brazil', lat: -15.79, lon: -47.88 },
];

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function useInView<T extends Element>(once = true) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { setSeen(true); if (once) io.disconnect(); }
        else if (!once) setSeen(false);
      }
    }, { threshold: 0.18 });
    io.observe(el);
    return () => io.disconnect();
  }, [once]);
  return [ref, seen] as const;
}

function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`reveal${seen ? ' in' : ''} ${className}`} style={{ '--d': `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const [ref, seen] = useInView<HTMLElement>();
  const [n, setN] = useState(reduceMotion() ? to : 0);
  useEffect(() => {
    if (!seen || reduceMotion()) { if (seen) setN(to); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, to]);
  return <b ref={ref}>{n.toLocaleString('en-US')}</b>;
}

const HELLO = 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, world!");\n    }\n}';

function TypedCode({ text, active }: { text: string; active: boolean }) {
  const [len, setLen] = useState(reduceMotion() ? text.length : 0);
  useEffect(() => {
    if (!active || reduceMotion()) { if (reduceMotion()) setLen(text.length); return; }
    let i = 0;
    let hold = 0;
    const id = window.setInterval(() => {
      if (i < text.length) { i += 1; setLen(i); }
      else if (hold < 40) hold += 1;
      else { i = 0; hold = 0; setLen(0); }
    }, 55);
    return () => window.clearInterval(id);
  }, [active, text]);
  const shown = text.slice(0, len);
  return <pre className="mock-code" aria-label="Example Java program"><code>{shown}<span className="caret" aria-hidden="true" /></code></pre>;
}

const STARS = Array.from({ length: 70 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  const c = Math.sin(i * 39.425) * 9876.543;
  const f = (v: number) => v - Math.floor(v);
  return { x: f(a) * 100, y: f(b) * 100, s: 1 + f(c) * 2, d: f(a + b) * 6 };
});

const LEVEL_ICONS = [
  'M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z',
  'M4 8l8-4 8 4-8 4zM4 8v8l8 4M20 8v8l-8 4M12 12v8',
  'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  'M13 2L4 14h7l-1 8 9-12h-7z',
  'M5 4h14v6H5zM5 14h14v6H5zM8 7h.01M8 17h.01',
  'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
];

export function Home() {
  const [focus, setFocus] = useState<string | null>(null);
  const [editorRef, editorSeen] = useInView<HTMLDivElement>(false);
  const focused = PINS.find((p) => p.id === focus);
  const marquee = useMemo(() => TOPICS.map((t) => t.title), []);

  return (
    <div className="home">
      <header className="home-top">
        <Link to="/" className="home-brand"><span className="logo-mark" aria-hidden="true">{'{ }'}</span><span>CodePath <b>Academy</b></span></Link>
        <nav className="home-nav" aria-label="Site">
          <Link to="/learn">Learning paths</Link>
          <Link to="/editor">Java editor</Link>
          <Link to="/glossary">Glossary</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/about">About</Link>
        </nav>
        <ColorModeToggle className="home-theme-toggle" />
        <Link to="/dashboard" className="btn yellow small">Dashboard</Link>
      </header>

      <main id="content" tabIndex={-1}>
        <section className="home-hero" aria-labelledby="hero-h">
          <div className="space" aria-hidden="true">
            <i className="blob b1" /><i className="blob b2" /><i className="blob b3" />
            {STARS.map((s, i) => <span key={i} className="star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}
          </div>

          <div className="hero-copy">
            <p className="pill"><span className="dot" />Free · {LEVELS.length} levels · {TOPICS.length} lessons</p>
            <h1 id="hero-h">Learn Java the <span className="shine">fun way</span>, from your first program to real projects</h1>
            <p className="lead">Clear lessons, code you can run, quizzes that explain every answer, and a glossary you can search. Built so that anybody, anywhere, can learn Java.</p>
            <div className="cta">
              <Link to="/lesson/l1-t1" className="btn yellow big glow">Start learning</Link>
              <Link to="/editor" className="btn ghost big">Try the Java editor</Link>
            </div>
            <ul className="hero-stats">
              <li><CountUp to={TOPICS.length} /><span>lessons</span></li>
              <li><CountUp to={TOTAL_QUESTIONS} /><span>quiz questions</span></li>
              <li><CountUp to={GLOSSARY.length} /><span>glossary terms</span></li>
            </ul>
          </div>

          <div className="hero-globe">
            <div className="globe-stage">
              <i className="orbit o1" aria-hidden="true" /><i className="orbit o2" aria-hidden="true" />
              <Globe pins={PINS} focusId={focus} onPick={setFocus} />
              <div className="float-card fc1" aria-hidden="true"><span className="fc-k">Main.java</span><code>System.out.println("Hello!");</code></div>
              <div className="float-card fc2" aria-hidden="true"><span className="fc-k">Quiz</span><b>9 / 10</b><span className="fc-s">correct</span></div>
              <div className="float-card fc3" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={LEVEL_ICONS[5]} /></svg><span>Achievement unlocked</span></div>
            </div>
            <p className="globe-caption" role="status">
              {focused ? (focused.home ? 'Built in Nanjing, China, at NUIST.' : `${focused.name}: Java learners are welcome here.`) : 'Drag the globe, or pick a country.'}
            </p>
            <div className="chips-row" role="group" aria-label="Pinned countries">
              {PINS.map((p) => (
                <button key={p.id} type="button" className={`pin-chip${focus === p.id ? ' on' : ''}${p.home ? ' is-home' : ''}`} aria-pressed={focus === p.id} onClick={() => setFocus(p.id)}>{p.name}</button>
              ))}
            </div>
            <p className="globe-note">Highlighted countries are examples. The course is free for learners in every country.</p>
          </div>
        </section>

        <div className="marquee" aria-label="Topics you will learn">
          <div className="marquee-track" aria-hidden="true">
            {[...marquee, ...marquee].map((t, i) => <span key={i}>{t}</span>)}
          </div>
        </div>

        <section className="home-sec" aria-labelledby="feat-h">
          <Reveal><p className="eyebrow">Everything in one place</p><h2 id="feat-h">Learn, run, test and track</h2><p className="sec-sub">Every lesson connects four things, so that you understand an idea, try it yourself, check it and see your progress.</p></Reveal>

          <div className="feat-grid">
            <Reveal className="feat">
              <div className="mock window" ref={editorRef}>
                <div className="win-bar"><i /><i /><i /><span>Main.java</span></div>
                <TypedCode text={HELLO} active={editorSeen} />
                <div className="mock-run"><span className="run-btn">Run</span><span className="run-out">Hello, world!</span></div>
              </div>
              <h3>A real Java editor</h3>
              <p>Write code and run it on a real Java compiler. Errors are shown honestly, exactly as the compiler reports them.</p>
            </Reveal>

            <Reveal className="feat" delay={120}>
              <div className="mock quiz-mock" aria-hidden="true">
                <p className="q">What does <code>5 / 2</code> print in Java?</p>
                <div className="o">2.5</div>
                <div className="o right">2<em>Correct</em></div>
                <div className="o">3</div>
                <div className="o">2.0</div>
                <p className="why">Both numbers are int, so the division drops the decimals.</p>
              </div>
              <h3>Quizzes that teach</h3>
              <p>{TOTAL_QUESTIONS} questions with an explanation for every answer, a results screen and the topics to review.</p>
            </Reveal>

            <Reveal className="feat" delay={240}>
              <div className="mock gloss-mock" aria-hidden="true">
                <div className="g-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg><span className="typing">polymorphism</span></div>
                <div className="g-item"><b>polymorphism</b><span>One call, different behaviour for each object.</span></div>
                <div className="g-item"><b>dynamic dispatch</b><span>The method that runs is chosen at run time.</span></div>
                <div className="g-item"><b>upcasting</b><span>Treating a subclass object as its parent type.</span></div>
              </div>
              <h3>A searchable glossary</h3>
              <p>{GLOSSARY.length} terms with short definitions and examples, filtered by category or lesson.</p>
            </Reveal>

            <Reveal className="feat" delay={360}>
              <div className="mock prog-mock" aria-hidden="true">
                <svg viewBox="0 0 120 120" className="ring">
                  <circle cx="60" cy="60" r="48" className="ring-bg" />
                  <circle cx="60" cy="60" r="48" className="ring-fg" />
                  <text x="60" y="66" textAnchor="middle">78%</text>
                </svg>
                <div className="home-badges"><span>First program</span><span>Quiz ace</span><span>5-day streak</span></div>
              </div>
              <h3>Progress and achievements</h3>
              <p>See what you finished, your best quiz scores and your streak. Progress is saved in your browser, or in your account.</p>
            </Reveal>
          </div>
        </section>

        <section className="home-sec alt" aria-labelledby="path-h">
          <Reveal><p className="eyebrow">Your path</p><h2 id="path-h">Six levels, from zero to mastery</h2><p className="sec-sub">Start at Level 1 if you are new. Each level builds on the one before.</p></Reveal>
          <ol className="levels">
            {LEVELS.map((l, i) => (
              <li key={l.level}>
                <Reveal delay={i * 90}>
                  <Link to="/learn" className={`hlevel lv${l.level}`}>
                    <span className="lv-num">{l.level}</span>
                    <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LEVEL_ICONS[i]} /></svg>
                    <h3>{l.title}</h3>
                    <p>{l.blurb}</p>
                    <span className="lv-count">{l.topicCount} lessons</span>
                  </Link>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        <section className="home-sec" aria-labelledby="lang-h">
          <Reveal><p className="eyebrow">The academy</p><h2 id="lang-h">Java today, more languages soon</h2><p className="sec-sub">We are growing into an academy for many programming languages. Java is ready now; the rest are coming soon.</p></Reveal>
          <Reveal delay={120}><LanguageCards /></Reveal>
        </section>

        <section className="home-sec" aria-labelledby="how-h">
          <Reveal><p className="eyebrow">How a lesson works</p><h2 id="how-h">Learn it, try it, prove it</h2></Reveal>
          <div className="steps">
            <Reveal className="step"><span className="step-n">1</span><h3>Read</h3><p>Plain-language explanations with complete examples and line-by-line notes.</p></Reveal>
            <Reveal className="step" delay={140}><span className="step-n">2</span><h3>Run</h3><p>Change the code and run it. Mistakes are the fastest way to learn.</p></Reveal>
            <Reveal className="step" delay={280}><span className="step-n">3</span><h3>Test</h3><p>Take the quiz, read the explanations and retake it until it feels easy.</p></Reveal>
          </div>
        </section>

        <section className="home-sec alt" aria-labelledby="maker-h">
          <Reveal className="maker">
            <div>
              <p className="eyebrow">Who built it</p>
              <h2 id="maker-h">Made by a student, for students</h2>
              <p>CodePath Academy was created and developed by <strong>Wahhab Abdulai Ali</strong>, a Computer Science student at Nanjing University of Information Science and Technology (NUIST), China. The mission is to make Java easier to understand through structured learning and practical application.</p>
              <Link to="/about" className="btn">About the project</Link>
            </div>
            <div className="maker-card" aria-hidden="true"><span className="avatar-lg">W</span><b>Wahhab Abdulai Ali</b><span>Computer Science Student</span><span>NUIST, China</span></div>
          </Reveal>
        </section>

        <section className="home-cta" aria-labelledby="cta-h">
          <Reveal>
            <h2 id="cta-h">Ready to write your first Java program?</h2>
            <p>It takes about ten minutes, and it is free.</p>
            <div className="cta center">
              <Link to="/lesson/l1-t1" className="btn yellow big glow">Start Lesson 1</Link>
              <Link to="/dashboard" className="btn ghost big">Open the dashboard</Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="home-foot">
        <span>CodePath Academy · Free coding lessons</span>
        <nav aria-label="Footer">
          <Link to="/learn">Learning paths</Link>
          <Link to="/editor">Editor</Link>
          <Link to="/glossary">Glossary</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/progress">Progress</Link>
          <Link to="/about">About</Link>
        </nav>
      </footer>
    </div>
  );
}
