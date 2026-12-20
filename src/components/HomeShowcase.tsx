import '../showcase.css';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { TOPICS } from '../content';
import { LOGOS } from '../lib/langLogos';
import { LineIcon } from './LineIcon';


/* ---------- Animated learning path (browser + phone) ---------- */
const HEX = '36,2 68,20 68,56 36,74 4,56 4,20';
const NODE_W = 76, NODE_H = 92, PITCH = 98, W = 260;
const XS = [0, 46, 0, -46, 0, 46];
const N = XS.length;
const cx = (i: number) => W / 2 + XS[i];
const cy = (i: number) => NODE_H / 2 + 30 + i * PITCH;
const H = cy(N - 1) + NODE_H / 2 + 24;

function Hex({ state, i }: { state: 'done' | 'current' | 'locked'; i: number }) {
  return (
    <span className={`hx ${state}`} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
      <svg viewBox="0 0 72 88" width="100%" height="100%">
        {[12, 9, 6, 3].map((y) => <polygon key={y} points={HEX} transform={`translate(0 ${y})`} className="hx-side" />)}
        <polygon points={HEX} className="hx-top" />
      </svg>
      <span className="hx-ico">
        {state === 'done'
          ? <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path className="hx-check" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          : <LineIcon name={state === 'locked' ? 'lock' : 'rocket'} size={28} stroke={2.2} />}
      </span>
      {state === 'current' && <span className="hx-pulse" />}
    </span>
  );
}

function PathScene({ cur, scale, onPick, burst }: { cur: number; scale: number; onPick: (i: number) => void; burst: number }) {
  const segs = Array.from({ length: N - 1 }, (_, i) => {
    const dx = cx(i + 1) - cx(i), dy = cy(i + 1) - cy(i);
    return { x: cx(i), y: cy(i), len: Math.hypot(dx, dy), ang: (Math.atan2(dy, dx) * 180) / Math.PI };
  });
  return (
    <div className="pw" style={{ height: H * scale, '--k': scale } as CSSProperties}>
      <div className="pw-in" style={{ width: W, height: H, transform: `translateX(-50%) scale(${scale})` }}>
        {segs.map((sg, i) => (
          <span key={i} className="pw-seg" style={{ left: sg.x, top: sg.y - 7, width: sg.len, transform: `rotate(${sg.ang}deg)`, '--i': i } as CSSProperties}>
            <b style={{ transform: `scaleX(${i < cur ? 1 : 0})` }} />
          </span>
        ))}
        {Array.from({ length: N }, (_, i) => {
          const st = i < cur ? 'done' : i === cur ? 'current' : 'locked';
          return (
            <button key={i} type="button" className={`pw-node ${st}`} tabIndex={-1} onClick={() => onPick(i)}
              style={{ left: cx(i) - NODE_W / 2, top: cy(i) - NODE_H / 2 + 6, width: NODE_W, height: NODE_H } as CSSProperties}>
              {st === 'current' && <span className="pc-bubble">Continue</span>}
              <Hex key={st} state={st} i={i} />
              {i === cur - 1 && <span key={burst} className="pw-xp">+10 XP</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PathShowcase() {
  const [cur, setCur] = useState(3);
  const [burst, setBurst] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const hold = useRef<number>(0);
  const xp = 230 + cur * 20;

  useEffect(() => {
    const el = root.current; if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!seen || paused || reduce) return;
    const t = window.setTimeout(() => {
      setCur((c) => { if (c >= N - 1) return 1; return c + 1; });
      setBurst((b) => b + 1);
    }, cur >= N - 1 ? 2600 : 2200);
    return () => clearTimeout(t);
  }, [cur, seen, paused]);

  const pick = (i: number) => {
    setCur(i); setBurst((b) => b + 1); setPaused(true);
    window.clearTimeout(hold.current); hold.current = window.setTimeout(() => setPaused(false), 6000);
  };
  const title = TOPICS[Math.min(cur, TOPICS.length - 1)]?.title ?? 'Variables';

  const Stats = ({ size }: { size: number }) => (
    <div className="ps-stats"><img src={LOGOS.java} alt="" width={size} height={size} /><b>8<small> day streak</small></b><b className="y">{xp}<small> XP</small></b><b className="s">5<small> quizzes</small></b></div>
  );
  const Rule = () => <div className="ps-rule"><span key={title} className="ps-rule-t">{title}</span></div>;
  const nav = ['home', 'book', 'trophy', 'laptop'];

  return (
    <div ref={root} className={`ps${seen ? ' on' : ''}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="ps-browser">
        <div className="ps-bar"><i /><i /><i /><span className="ps-tab"><img src={LOGOS.java} alt="" width="16" height="16" /> CodePath Academy</span></div>
        <div className="ps-url"><span>codepath.academy/learn</span></div>
        <div className="ps-body">
          <div className="ps-side" aria-hidden="true">{nav.map((n, k) => <span key={n} className={k === 0 ? 'on' : ''}><LineIcon name={n} size={22} /></span>)}</div>
          <div className="ps-main"><Stats size={26} /><Rule /><PathScene cur={cur} scale={1} onPick={pick} burst={burst} /></div>
        </div>
      </div>
      <div className="ps-phone" role="img" aria-label="The learning path on a phone">
        <span className="ps-island" />
        <div className="ps-time">9:41</div>
        <Stats size={22} /><Rule />
        <PathScene cur={cur} scale={0.8} onPick={pick} burst={burst} />
        <div className="ps-nav" aria-hidden="true">{nav.map((n, k) => <span key={n} className={k === 0 ? 'on' : ''}><LineIcon name={n} size={22} /></span>)}</div>
        <span className="ps-home" />
      </div>
    </div>
  );
}

/* ---------- Editor with checks ---------- */
const CODE: [string, string][] = [
  ['word = input()', ''],
  ['count = 0', ''],
  ['for letter in word:', ''],
  ['    if letter.lower() in "aeiou":', 'hit'],
  ['        count += 1', ''],
  ['print(count)', ''],
];
const CHECKS: [string, string][] = [['apple', '2'], ['Apple', '2'], ['sky', '0']];

function Tok({ line }: { line: string }) {
  const parts = line.split(/(\bfor\b|\bin\b|\bif\b|"[^"]*"|\b\d+\b|\.lower\(\)|\binput\b|\bprint\b)/g);
  return <>{parts.map((p, i) => {
    if (/^(for|in|if)$/.test(p)) return <span key={i} className="k">{p}</span>;
    if (/^"/.test(p)) return <span key={i} className="s">{p}</span>;
    if (/^\d+$/.test(p)) return <span key={i} className="n">{p}</span>;
    if (/^(\.lower\(\)|input|print)$/.test(p)) return <span key={i} className="f">{p}</span>;
    return p;
  })}</>;
}

export function EditorShowcase() {
  return (
    <div className="es">
      <div className="es-head"><span className="es-file"><i />main.py</span><span className="es-lang"><img src={LOGOS.python} alt="" width="18" height="18" /> Python</span></div>
      <pre className="es-code" aria-label="Example Python program that counts vowels">
        {CODE.map(([l, c], k) => (
          <span key={k} className={`es-line ${c}`}>
            <em>{k + 1}</em><code><Tok line={l} /></code>
            {c === 'hit' && <span className="es-bubble">Why <b>.lower()</b>? So that “A” counts as a vowel too.</span>}
          </span>
        ))}
      </pre>
      <div className="es-run"><span className="es-btn"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg> Run</span></div>
      <div className="es-tests">
        <p>Checks</p>
        {CHECKS.map(([i, o], k) => (
          <div key={i} className="es-test" style={{ '--i': k } as CSSProperties}>
            <span className="es-ok"><LineIcon name="check" size={16} stroke={3.2} /></span><code>{i}</code><span aria-hidden="true">→</span><code className="o">{o}</code>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Certificates ---------- */
function Cert({ cls }: { cls: string }) {
  return (
    <div className={`cert ${cls}`} aria-hidden={cls !== 'c0'}>
      <p className="cert-t">Certificate of Completion</p>
      <p className="cert-s">This is to certify that</p>
      <p className="cert-n">Your name</p>
      <p className="cert-s">has completed the course</p>
      <p className="cert-c">Java</p>
      <div className="cert-row">
        <div><span className="sig">Wahhab Abdulai Ali</span><small>Creator, CodePath Academy</small></div>
        <span className="seal">CP</span>
        <div><span className="dt">Date</span><small>Issued on completion</small></div>
      </div>
      <small className="cert-id">Certificate ID: CPA-XXXX-JAV</small>
    </div>
  );
}
export function CertShowcase() {
  return (
    <div className="cs">
      <div className="cs-stack"><Cert cls="c2" /><Cert cls="c1" /><Cert cls="c0" /></div>
      <Link to="/certificates" className="btn yellow">See your certificates</Link>
    </div>
  );
}

/* ---------- FAQ ---------- */
const FAQS: [string, string][] = [
  ['Is CodePath Academy free?', 'Yes. The lessons, quizzes, glossary and practice editor are free to use.'],
  ['Which language should I learn first?', 'Every course starts from zero, so choose the one that matches what you want to build. Python is a gentle first language, Java teaches strong fundamentals, JavaScript runs the web, and MySQL is for working with data.'],
  ['Do I need to install anything?', 'Not where a browser runner is available: you write and run the code on the page. Courses without a browser runner use clearly labeled practice tasks that you run on your own computer.'],
  ['How long does a lesson take?', 'Each lesson shows its own time estimate, so you can fit it into your day. Lessons are split into short steps, and you can stop and continue later.'],
  ['Is it only for beginners?', 'You can start at the beginning, but every course is organised into levels that build up to practice projects, so there is room to keep growing.'],
  ['Can I get a certificate?', 'Yes. Finish every lesson in a course, pass each quiz with at least 70% and complete a project to earn a certificate that others can verify online.'],
  ['Who made CodePath Academy?', 'It was created and developed by Wahhab Abdulai Ali, a Computer Science student at NUIST, China. You can read more on the About page.'],
];
export function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="faq">
      {FAQS.map(([q, a], k) => (
        <div key={q} className={`faq-i${open === k ? ' open' : ''}`}>
          <h3><button type="button" aria-expanded={open === k} aria-controls={`faq-a${k}`} id={`faq-q${k}`} onClick={() => setOpen(open === k ? null : k)}>
            <span>{q}</span>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button></h3>
          <div id={`faq-a${k}`} role="region" aria-labelledby={`faq-q${k}`} className="faq-a"><div><p>{a}{k === 6 && <> <Link to="/about">About the project</Link></>}</p></div></div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Closing art ---------- */
export function CtaArt() {
  const order: (keyof typeof LOGOS)[] = ['java', 'python', 'javascript', 'cpp', 'mysql', 'csharp', 'kotlin', 'go'];
  return (
    <div className="cta-art" aria-hidden="true">
      <svg viewBox="0 0 1440 200" preserveAspectRatio="none"><path d="M0 40 C 200 0 340 90 520 150 C 640 190 800 190 920 150 C 1100 90 1240 0 1440 40 L1440 200 L0 200 Z" fill="#171e19" /></svg>
      <div className="cta-logos">{order.map((k, i) => <span key={k} style={{ '--i': i } as CSSProperties}><img src={LOGOS[k]} alt="" width="40" height="40" /></span>)}</div>
    </div>
  );
}
