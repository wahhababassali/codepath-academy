import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Small skeleton-loading kit.
 *  - <Sk> is one shimmering shape; the presets below combine it into page-shaped placeholders.
 *  - <SkeletonRegion> wraps a placeholder: it waits a moment before showing (fast loads never flash),
 *    announces itself once to screen readers, and after a long wait shows a message with a Retry button
 *    so a request that never answers cannot leave the page loading forever.
 */

export const SHOW_AFTER_MS = 150;
export const SLOW_AFTER_MS = 12000;

export function Sk({ w, h, round, className = '' }: { w?: number | string; h?: number | string; round?: boolean; className?: string }) {
  const style: CSSProperties = { width: w, height: h };
  return <span aria-hidden="true" className={`sk${round ? ' sk-round' : ''} ${className}`.trim()} style={style} />;
}

/** `n` text lines; the last one is shorter, like a real paragraph. */
export function SkLines({ n = 3 }: { n?: number }) {
  return (
    <div className="sk-lines" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <Sk key={i} h={12} w={i === n - 1 && n > 1 ? '62%' : '100%'} />)}
    </div>
  );
}

export function SkeletonRegion({
  label = 'Loading',
  children,
  onRetry,
  showAfter = SHOW_AFTER_MS,
  slowAfter = SLOW_AFTER_MS,
}: {
  label?: string;
  children: ReactNode;
  onRetry?: () => void;
  showAfter?: number;
  slowAfter?: number;
}) {
  const [visible, setVisible] = useState(showAfter <= 0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setVisible(true), showAfter);
    const b = window.setTimeout(() => setSlow(true), slowAfter);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [showAfter, slowAfter]);
  return (
    <div className={`sk-region${visible ? ' on' : ''}`} role="status" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}…</span>
      {visible && children}
      {slow && (
        <div className="sk-slow" role="alert">
          <p>This is taking longer than expected. Check your connection, then try again.</p>
          <button type="button" className="btn" onClick={onRetry ?? (() => window.location.reload())}>Retry</button>
        </div>
      )}
    </div>
  );
}

/** A failed request: says so plainly and offers a retry. Never shown while loading and never for an empty result. */
export function LoadError({ message = 'This could not be loaded.', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="card sk-error" role="alert">
      <p>{message}</p>
      {onRetry && <button type="button" className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/* ---------- page-shaped presets ---------- */

function Hero() {
  return <div className="sk-hero"><Sk h={14} w={110} /><Sk h={30} w="55%" /><Sk h={14} w="75%" /></div>;
}

/** Title block plus a grid of cards (courses, projects, glossary, resources). */
export function SkPage({ cards = 6 }: { cards?: number }) {
  return (
    <div className="sk-page" aria-hidden="true">
      <Hero />
      <div className="sk-grid">{Array.from({ length: cards }, (_, i) => <div className="card sk-card" key={i}><Sk h={36} w={36} round /><Sk h={16} w="60%" /><SkLines n={2} /></div>)}</div>
    </div>
  );
}

export function SkDashboard() {
  return (
    <div className="dash sk-page" aria-hidden="true">
      <div className="sk-hero sk-tall"><Sk h={14} w={120} /><Sk h={32} w="50%" /><Sk h={14} w="70%" /><Sk h={40} w={160} /></div>
      <div className="sk-stats">{Array.from({ length: 4 }, (_, i) => <div className="card sk-card" key={i}><Sk h={12} w="50%" /><Sk h={26} w="40%" /></div>)}</div>
      <div className="sk-two">
        <div className="card sk-card"><Sk h={16} w="40%" /><Sk h={140} /></div>
        <div className="card sk-card"><Sk h={16} w="40%" /><SkLines n={4} /></div>
      </div>
    </div>
  );
}

/** A vertical list of rows with an avatar (feed, comments, matches, conversations, leaderboards). */
export function SkFeed({ rows = 3 }: { rows?: number }) {
  return (
    <div className="sk-feed" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div className="sk-post" key={i}>
          <Sk h={40} w={40} round />
          <div className="sk-post-body"><Sk h={13} w="35%" /><SkLines n={3} /></div>
        </div>
      ))}
    </div>
  );
}

export function SkPost() {
  return (
    <div className="sk-page" aria-hidden="true">
      <div className="sk-post big"><Sk h={48} w={48} round /><div className="sk-post-body"><Sk h={14} w="40%" /><SkLines n={5} /></div></div>
      <SkFeed rows={2} />
    </div>
  );
}

export function SkProfile() {
  return (
    <div className="sk-page" aria-hidden="true">
      <div className="card sk-profile"><Sk h={84} w={84} round /><div className="sk-post-body"><Sk h={24} w="45%" /><Sk h={13} w="30%" /><SkLines n={2} /></div></div>
      <div className="sk-stats">{Array.from({ length: 4 }, (_, i) => <div className="card sk-card" key={i}><Sk h={12} w="50%" /><Sk h={24} w="35%" /></div>)}</div>
    </div>
  );
}

/** Table-like rows (owner sections, certificates, notifications). */
export function SkTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card sk-table" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => <div className="sk-row" key={i}><Sk h={14} w="22%" /><Sk h={14} w="34%" /><Sk h={14} w="16%" /></div>)}
    </div>
  );
}

export function SkCertificate() {
  return <div className="card sk-card" aria-hidden="true"><Sk h={22} w="45%" /><SkLines n={3} /><Sk h={36} w={140} /></div>;
}
