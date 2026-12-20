import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandLogo } from '../components/Brand';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, Code2, Compass, Rocket } from 'lucide-react';
import { Globe, type Pin } from '../components/Globe';
import { LanguageCards } from '../components/LanguageCards';
import { GLOSSARY, TOPICS, TOTAL_QUESTIONS } from '../content';
import { LANGUAGES } from '../content/languages';
import { EditorShowcase, CertShowcase, Faq, CtaArt } from '../components/HomeShowcase';
import { ColorModeToggle } from '../components/ColorMode';
import heroBg from '../assets/hero-bg.jpg';
import pathPreview from '../assets/path-preview.jpg';
import '../home.css';
import '../cinema.css';
import { CountUp, Parallax, Reveal as SharedReveal } from '../lib/motion';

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
  return <SharedReveal delay={delay / 1000} className={className}>{children}</SharedReveal>;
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

const LEVEL_ICONS = [
  'M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z',
  'M4 8l8-4 8 4-8 4zM4 8v8l8 4M20 8v8l-8 4M12 12v8',
  'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  'M13 2L4 14h7l-1 8 9-12h-7z',
  'M5 4h14v6H5zM5 14h14v6H5zM8 7h.01M8 17h.01',
  'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
];

const OLD_WAY = [
  'Scattered tutorials with no clear order',
  'Quizzes that mark you wrong and never say why',
  'Installing a compiler before you write line one',
  'No idea what you finished or what to review',
];
const NEW_WAY = [
  'Six levels of lessons, in a clear order',
  'Every quiz answer comes with an explanation',
  'Run code in the built-in editor, nothing to install',
  'Progress, streaks and achievements show what is next',
];

function XIcon() {
  return <svg className="ic ic-x" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
}
function CheckIcon() {
  return <svg className="ic ic-ok" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>;
}


const EARTH_CLIP = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202422_3ffb4889-c520-432d-8458-038009eb40df.mp4';
const EARTH_STILL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260827_202133_508c64b8-a31e-4290-bdfc-1187df70e0a6.png';

function HeroBanner() {
  const calm = useReducedMotion();
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 700], [0, calm ? 0 : 140]);
  const fade = useTransform(scrollY, [0, 520], [1, calm ? 1 : 0.15]);
  const rise = (i: number) => calm ? {} : {
    initial: { opacity: 0, y: 28, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.8, delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] as const },
  };
  const next = () => document.querySelector('.hero-globe')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  return (
    <div className="hero-banner" style={{ backgroundImage: `url(${heroBg})` }}>
      <motion.div className="hero-sky" aria-hidden="true" style={{ y: drift }}>
        {!calm && <video className="hero-video" src={EARTH_CLIP} poster={EARTH_STILL} autoPlay muted loop playsInline preload="auto" />}
      </motion.div>
      <motion.div className="hero-copy" style={{ opacity: fade }}>
        <motion.p className="pill" {...rise(0)}><span className="dot" />Free · {LANGUAGES.length} courses</motion.p>
        <motion.h1 id="hero-h" {...rise(1)}>Learn programming the <span className="shine">fun way</span>, from your first program to real <span className="hl">projects</span></motion.h1>
        <motion.span className="hero-rule" aria-hidden="true" initial={calm ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, delay: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        <motion.p className="lead" {...rise(3)}>Choose Java, Python, JavaScript, C++, MySQL, C#, Kotlin or Go. Learn with clear lessons, quizzes that explain every answer, a course-aware glossary, and honest practice tools.</motion.p>
        <motion.div className="cta center" {...rise(4)}>
          <Link to="/lesson/l1-t1" className="btn yellow big glow"><Rocket size={18} aria-hidden="true" />Start learning</Link>
          <Link to="/editor" className="btn ghost big"><Code2 size={18} aria-hidden="true" />Try the Java editor</Link>
          <Link to="/courses" className="btn ghost big"><Compass size={18} aria-hidden="true" />Explore courses</Link>
        </motion.div>
        <motion.ul className="hero-stats" {...rise(5)}>
          <li><CountUp to={TOPICS.length} /><span>Java lessons</span></li>
          <li><CountUp to={TOTAL_QUESTIONS} /><span>Java quiz questions</span></li>
          <li><CountUp to={GLOSSARY.length} /><span>Java glossary terms</span></li>
        </motion.ul>
      </motion.div>
      <button type="button" className="hero-scroll" aria-label="Scroll to the globe" onClick={next}><ArrowDown size={22} aria-hidden="true" /></button>
    </div>
  );
}

export function Home() {
  const [focus, setFocus] = useState<string | null>(null);
  const [editorRef, editorSeen] = useInView<HTMLDivElement>(false);
  const focused = PINS.find((p) => p.id === focus);
  const [menu, setMenu] = useState(false);
  const app = useApp();
  const nav = useNavigate();
  const signOut = () => void app.signOut().then(() => { setMenu(false); nav('/'); });
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);

  return (
    <div className="home">
      <header className="home-top">
        <Link to="/" className="home-brand" aria-label="CodePath Academy home"><BrandLogo /></Link>
        <nav className="home-nav" aria-label="Site">
          <Link to="/learn">Learning paths</Link>
          <Link to="/courses">Courses</Link>
          <Link to="/editor">Java editor</Link>
          <Link to="/glossary">Glossary</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/about">About</Link>
        </nav>
        <div className="home-top-actions">
          <ColorModeToggle className="home-theme-toggle" />
          {app.user ? <button type="button" className="home-login home-signout" onClick={signOut}>Sign out</button> : <Link to="/auth" className="home-login">Login</Link>}
          <Link to="/dashboard" className="home-pill">Dashboard</Link>
          <button type="button" className="home-burger" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="home-menu" onClick={() => setMenu((m) => !m)}>
            <span aria-hidden="true"><i /><i /><i /></span>
          </button>
        </div>
      </header>
      {menu && (
        <nav id="home-menu" className="home-menu" aria-label="Site menu" onClick={() => setMenu(false)}>
          <Link to="/learn">Learning paths</Link>
          <Link to="/courses">Courses</Link>
          <Link to="/editor">Java editor</Link>
          <Link to="/glossary">Glossary</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/about">About</Link>
          <div className="home-menu-actions">{app.user ? <button type="button" className="btn ghost" onClick={signOut}>Sign out</button> : <Link to="/auth" className="btn ghost">Login</Link>}<Link to="/dashboard" className="btn yellow">Dashboard</Link></div>
        </nav>
      )}

      <main id="content" tabIndex={-1}>
        <section className="home-hero grid-bg" aria-labelledby="hero-h">
          <HeroBanner />

          <div className="hero-globe">
            <div className="globe-frame">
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
          </div>
        </section>

        <section className="contrast" aria-label="The old way compared with the CodePath way">
          <div className="contrast-half old">
            <h2>The old way</h2>
            <ul>{OLD_WAY.map((t) => <li key={t}><XIcon /><span>{t}</span></li>)}</ul>
          </div>
          <div className="contrast-half new">
            <h2>The CodePath way</h2>
            <ul>{NEW_WAY.map((t) => <li key={t}><CheckIcon /><span>{t}</span></li>)}</ul>
          </div>
        </section>

        <section className="home-sec" aria-labelledby="feat-h">
          <Reveal><p className="eyebrow">Everything in one place</p><h2 id="feat-h">Learn, run, test and track</h2><p className="sec-sub">Every lesson connects four things, so that you understand an idea, try it yourself, check it and see your progress.</p></Reveal>

          <div className="bento">
            <Reveal className="feat f1 dark">
              <div className="mock window" ref={editorRef}>
                <div className="win-bar"><i /><i /><i /><span>Main.java</span></div>
                <TypedCode text={HELLO} active={editorSeen} />
                <div className="mock-run"><span className="run-btn">Run</span><span className="run-out">Hello, world!</span></div>
              </div>
              <h3>A real Java editor</h3>
              <p>Write code and run it on a real Java compiler. Errors are shown honestly, exactly as the compiler reports them.</p>
            </Reveal>

            <Reveal className="feat f2" delay={120}>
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

            <Reveal className="feat f3" delay={240}>
              <div className="mock gloss-mock" aria-hidden="true">
                <div className="g-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg><span className="typing">polymorphism</span></div>
                <div className="g-item"><b>polymorphism</b><span>One call, different behaviour for each object.</span></div>
                <div className="g-item"><b>dynamic dispatch</b><span>The method that runs is chosen at run time.</span></div>
                <div className="g-item"><b>upcasting</b><span>Treating a subclass object as its parent type.</span></div>
              </div>
              <h3>A searchable glossary</h3>
              <p>{GLOSSARY.length} terms with short definitions and examples, filtered by category or lesson.</p>
            </Reveal>

            <Reveal className="feat f4 dark" delay={360}>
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

        <section className="home-sec soft" aria-labelledby="lang-h">
          <Reveal><p className="eyebrow">The academy</p><h2 id="lang-h">Choose your learning path</h2><p className="sec-sub">Explore Java, Python, JavaScript, C++, MySQL, C#, Kotlin and Go. Courses without a browser runner use honest local practice tasks.</p></Reveal>
          <Reveal delay={120}><LanguageCards /></Reveal>
        </section>

        <section className="home-sec" aria-labelledby="path-h">
          <div className="split">
            <Reveal className="split-copy">
              <p className="eyebrow">Your journey</p>
              <h2 id="path-h">One clear path, one lesson at a time</h2>
              <p className="sec-sub">Open any language and your learning path is ready: finish a lesson, light up the next step and watch your streak and XP grow. Every path works on your phone as well as on your computer.</p>
              <div className="cta"><Link to="/learn" className="btn yellow">Open the learning paths</Link></div>
            </Reveal>
            <Reveal delay={120}><Parallax speed={0.06}><img className="path-pic" src={pathPreview} alt="The learning path shown in a browser window and on a phone" width="1080" height="1264" loading="lazy" /></Parallax></Reveal>
          </div>
        </section>

        <section className="home-sec soft" aria-labelledby="ed-h">
          <div className="split rev">
            <Reveal className="split-copy">
              <p className="eyebrow">Practice</p>
              <h2 id="ed-h">Write real code and check it</h2>
              <p className="sec-sub">Run your program, compare the result with the expected output and read a short hint when something is off. A practice editor is docked next to every lesson, so you never have to leave the page to try an idea.</p>
              <div className="cta"><Link to="/editor" className="btn yellow">Open the editor</Link></div>
            </Reveal>
            <Reveal delay={120}><EditorShowcase /></Reveal>
          </div>
        </section>

        <section className="home-sec how" aria-labelledby="how-h">
          <div className="how-grid">
            <Reveal className="how-title">
              <p className="eyebrow">How a lesson works</p>
              <h2 id="how-h">Learn it, try it, prove it</h2>
            </Reveal>
            <div className="steps">
              <Reveal className="step"><span className="step-n">1</span><div><h3>Read</h3><p>Plain-language explanations with complete examples and line-by-line notes.</p></div></Reveal>
              <Reveal className="step" delay={140}><span className="step-n">2</span><div><h3>Practice</h3><p>Run code where a browser runner is available, or complete a clearly labeled task on your computer.</p></div></Reveal>
              <Reveal className="step" delay={280}><span className="step-n">3</span><div><h3>Test</h3><p>Take the quiz, read the explanations and retake it until it feels easy.</p></div></Reveal>
            </div>
          </div>
        </section>

        <section className="home-sec soft" aria-labelledby="maker-h">
          <Reveal className="maker">
            <div>
              <p className="eyebrow">Who built it</p>
              <h2 id="maker-h">Made by a student, for students</h2>
              <p>CodePath Academy was created and developed by <strong>Wahhab Abdulai Ali</strong>, a Computer Science student at Nanjing University of Information Science and Technology (NUIST), China. The mission is to make programming easier to understand through structured learning and practical application.</p>
              <Link to="/about" className="btn">About the project</Link>
            </div>
            <div className="maker-card" aria-hidden="true"><span className="avatar-lg">W</span><b>Wahhab Abdulai Ali</b><span>Computer Science Student</span><span>NUIST, China</span></div>
          </Reveal>
        </section>

        <section className="home-sec" aria-labelledby="cert-h">
          <div className="split">
            <Reveal className="split-copy">
              <p className="eyebrow">Certificates</p>
              <h2 id="cert-h">Show what you have learned</h2>
              <p className="sec-sub">Finish every lesson in a course, pass each quiz with at least 70% and complete a project to earn a certificate with its own ID that anyone can verify online.</p>
            </Reveal>
            <Reveal delay={120}><CertShowcase /></Reveal>
          </div>
        </section>

        <section className="home-sec soft" aria-labelledby="faq-h">
          <Reveal><p className="eyebrow">Questions</p><h2 id="faq-h">Frequently asked questions</h2></Reveal>
          <Reveal delay={100}><Faq /></Reveal>
        </section>

        <section className="home-cta" aria-labelledby="cta-h">
          <span className="cta-bg a" aria-hidden="true">CODE</span>
          <span className="cta-bg b" aria-hidden="true">LEARN</span>
          <Reveal>
            <h2 id="cta-h">Learn to code with CodePath Academy</h2>
            <p>Ready to write your first Java program? It takes about ten minutes, and it is free.</p>
            <div className="cta center">
              <Link to="/auth" className="btn dark big">Get started</Link>
              <Link to="/lesson/l1-t1" className="btn outline big">Start Lesson 1</Link>
              <Link to="/dashboard" className="btn outline big">Open the dashboard</Link>
            </div>
          </Reveal>
          <CtaArt />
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
