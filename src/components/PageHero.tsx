import type { ReactNode } from 'react';
import heroGif from '../assets/dash-hero.gif';
import heroPoster from '../assets/dash-hero-poster.jpg';

export type HeroArt = 'book' | 'code' | 'folder' | 'chart' | 'info' | 'search' | 'globe' | 'trophy';

const ART: Record<HeroArt, string> = {
  book: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  folder: 'M4 7h16v12H4zM9 7V4h6v3',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  info: 'M12 8h.01M11 12h1v5h1M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.5-4.5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  trophy: 'M6 4h12v4a6 6 0 0 1-12 0zM12 14v4M8 21h8M6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3',
};

/** The banner at the top of a page: a gradient, a big faint icon, the title and an optional row of facts. */
export function PageHero({ eyebrow, title, lede, art = 'book', children, from, to, gif }: {
  eyebrow?: string; title: ReactNode; lede?: ReactNode; art?: HeroArt; children?: ReactNode; from?: string; to?: string; gif?: boolean;
}) {
  const style = from && to ? ({ '--lv-from': from, '--lv-to': to } as React.CSSProperties) : undefined;
  return (
    <header className={`phero${gif ? ' has-gif' : ''}`} style={style}>
      {gif && <div className="phero-bg" aria-hidden="true"><img className="anim" src={heroGif} alt="" decoding="async" /><img className="still" src={heroPoster} alt="" decoding="async" /></div>}
      <svg className="phero-art" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"><path d={ART[art]} /></svg>
      <span className="phero-orb" aria-hidden="true" />
      <div className="phero-body">
        {eyebrow && <p className="phero-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {lede && <p className="phero-lede">{lede}</p>}
        {children && <div className="phero-extra">{children}</div>}
      </div>
    </header>
  );
}
