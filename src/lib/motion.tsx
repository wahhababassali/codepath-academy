/**
 * Shared scroll-animation toolkit.
 *
 * Patterns follow the MotionSites library (Introvue "FadeIn" variants with a once-only viewport
 * trigger, Mossline's eased count-up and top progress bar), tuned to be subtle: 0.5 to 0.8 s,
 * ease-out, small distances. Everything respects prefers-reduced-motion.
 *
 * Use on a new section:
 *   <Reveal>…</Reveal>                          fade and slide up
 *   <Reveal scale>…</Reveal>                    fade, slide and scale in (images, cards)
 *   <Stagger><StaggerItem>…</StaggerItem></Stagger>   children appear one after another
 *   <Parallax speed={0.15}>…</Parallax>         slow drift while scrolling
 *   <CountUp to={815} />                        number that counts up when visible
 * Plain markup inside the main content is also revealed automatically by <ScrollEffects />
 * (see AutoReveal below); add data-no-reveal to an element to opt out.
 */
import { createElement, useEffect, useRef, type ElementType, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { animate, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from 'framer-motion';
import '../motion.css';

export const EASE_OUT = [0.22, 0.61, 0.36, 1] as const;
export const DURATION = 0.65;
const VIEWPORT = { once: true, margin: '0px 0px -8% 0px' } as const;

interface RevealProps {
  children?: ReactNode;
  /** seconds */
  delay?: number;
  /** slide distance in px */
  y?: number;
  /** also scale in from 0.96 */
  scale?: boolean;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li' | 'ul' | 'span' | 'p' | 'figure';
}

export function Reveal({ children, delay = 0, y = 24, scale = false, className, as = 'div' }: RevealProps) {
  const calm = useReducedMotion();
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag
      className={className}
      data-motion=""
      initial={calm ? false : { opacity: 0, y, scale: scale ? 0.96 : 1 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ duration: DURATION, delay, ease: EASE_OUT }}
    >
      {children}
    </Tag>
  );
}

const containerVariants = (gap: number): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: 0.05 } },
});
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: EASE_OUT } },
};

/** A group whose StaggerItem children appear one after another. */
export function Stagger({ children, gap = 0.08, className, as = 'div' }: { children?: ReactNode; gap?: number; className?: string; as?: 'div' | 'ul' | 'ol' | 'section' }) {
  const calm = useReducedMotion();
  const Tag = motion[as] as typeof motion.div;
  return (
    <Tag className={className} data-motion="" variants={containerVariants(gap)} initial={calm ? 'show' : 'hidden'} whileInView="show" viewport={VIEWPORT}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className, as = 'div' }: { children?: ReactNode; className?: string; as?: 'div' | 'li' | 'article' }) {
  const Tag = motion[as] as typeof motion.div;
  return <Tag className={className} variants={itemVariants}>{children}</Tag>;
}

/** Slow vertical drift as the element crosses the screen. speed 0.1 means about 10% of the scroll distance. */
export function Parallax({ children, speed = 0.12, className }: { children?: ReactNode; speed?: number; className?: string }) {
  const calm = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [speed * 160, -speed * 160]);
  return <motion.div ref={ref} className={className} style={calm ? undefined : { y }}>{children}</motion.div>;
}

/** Number that counts up the first time it is visible. */
export function CountUp({ to, decimals = 0, duration = 1.6 }: { to: number; decimals?: number; duration?: number }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true });
  const calm = useReducedMotion();
  const fmt = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!seen || calm) { el.textContent = fmt(to); return; }
    const c = animate(0, to, { duration, ease: [0.65, 0, 0.35, 1], onUpdate: (v) => { el.textContent = fmt(v); } });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, to, calm, decimals, duration]);
  return <b ref={ref}>{fmt(to)}</b>;
}

/** Thin bar at the very top of the page that fills as you scroll. */
export function ScrollProgress() {
  const calm = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  return <motion.div className="scroll-progress" aria-hidden="true" style={{ scaleX: calm ? scrollYProgress : smooth }} />;
}

/* ------------------------------------------------------------------ */
/* Automatic reveal for plain markup (headings, text, cards, images, list items)                 */
/* ------------------------------------------------------------------ */

const TARGETS = 'h1, h2, h3, h4, p, img, figure, .card, .mini, ul > li, ol > li, table, blockquote';
const SKIP = '[data-motion], [data-rv], [data-no-reveal], .reveal, .hero-banner, .ab-cine, .globe-frame, .lm, nav, header, footer, button, a.btn, pre, code, textarea, input, select, label, summary, .editor, .runnable, .cm-editor, [role="dialog"], [aria-live], .cbot';
const SCALE_ME = 'img, figure, .card, .mini';

function mark(root: HTMLElement, io: IntersectionObserver) {
  const vh = window.innerHeight || 800;
  const fresh: HTMLElement[] = [];
  root.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
    if (el.closest(SKIP)) return;
    if (el.dataset.rvDone) return;
    const top = el.getBoundingClientRect().top;
    el.dataset.rvDone = '1';
    // Anything already on screen stays as it is: no flash of hidden content.
    if (top < vh * 0.96) return;
    fresh.push(el);
  });
  // Stagger siblings that arrive together (grids, lists, card rows).
  const perParent = new Map<Element, number>();
  for (const el of fresh) {
    const p = el.parentElement as Element;
    const i = perParent.get(p) ?? 0;
    perParent.set(p, i + 1);
    el.style.setProperty('--rv-d', `${Math.min(i, 7) * 70}ms`);
    el.dataset.rv = el.matches(SCALE_ME) ? 'scale' : 'up';
    io.observe(el);
  }
}

function AutoReveal() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const root = document.getElementById('content');
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        el.dataset.rvIn = '';
        // Once the transition is over, hand control back to the element's own styles (hover effects etc.).
        window.setTimeout(() => { delete el.dataset.rv; delete el.dataset.rvIn; el.style.removeProperty('--rv-d'); }, 1400);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    let raf = 0;
    const scan = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => mark(root, io)); };
    scan();
    const mo = new MutationObserver(() => { window.setTimeout(scan, 80); });
    mo.observe(root, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(raf); mo.disconnect(); io.disconnect(); root.querySelectorAll<HTMLElement>('[data-rv]').forEach((el) => { delete el.dataset.rv; delete el.dataset.rvIn; }); };
  }, [pathname]);
  return null;
}

/** Marks the page as scrolled so the navbar can gain a background and shadow. */
function useScrolledFlag() {
  useEffect(() => {
    let ticking = false;
    const apply = () => {
      ticking = false;
      document.documentElement.dataset.scrolled = window.scrollY > 12 ? '1' : '0';
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(apply); } };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}

/** Mount once, inside the router: progress bar, navbar state and automatic reveals. */
export function ScrollEffects() {
  useScrolledFlag();
  return (
    <>
      <ScrollProgress />
      <AutoReveal />
    </>
  );
}

/** Tag helper for reusing the same fade/slide on any element type: <FadeIn as="section"> */
export function FadeIn<T extends ElementType = 'div'>({ as, ...rest }: { as?: T } & RevealProps) {
  return createElement(Reveal, { ...rest, as: (as ?? 'div') as RevealProps['as'] });
}
