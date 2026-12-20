import { Link } from 'react-router-dom';
import { LANGUAGES } from '../content/languages';
import { LOGOS } from '../lib/langLogos';
import '../courses.css';

export function LanguageCards({ featured }: { featured?: string }) {
  const list = featured ? [...LANGUAGES].sort((x, y) => Number(y.id === featured) - Number(x.id === featured)) : LANGUAGES;
  return (
    <ul className={`lang-grid${featured ? ' has-featured' : ''}`}>
      {list.map((l) => {
        const logo = LOGOS[l.id];
        const body = (
          <>
            <span className="lang-logo" aria-hidden="true">
              {logo ? <img src={logo} alt="" width="56" height="56" loading="lazy" /> : <span className="lang-mark" style={{ background: l.hue }}>{l.mark}</span>}
            </span>
            <span className="lang-body">
              <strong>{l.name}</strong>
              <span className="lang-blurb">{l.blurb}</span>
            </span>
            <span className={`lang-tag ${l.status}`}>{l.status === 'available' ? 'Available now' : 'Coming soon'}</span>
          </>
        );
        return (
          <li key={l.id} className={l.id === featured ? 'feat-li' : undefined}>
            {l.status === 'available' ? (
              <Link to={l.path ?? '/learn'} className={`lang-card on${l.id === featured ? ' feat-card' : ''}`} aria-label={`${l.name}: available now. Open the learning paths.`}>{body}</Link>
            ) : (
              <div className="lang-card soon" aria-label={`${l.name}: coming soon`}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
