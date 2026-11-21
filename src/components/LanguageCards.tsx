import { Link } from 'react-router-dom';
import { LANGUAGES } from '../content/languages';
import '../courses.css';

export function LanguageCards() {
  return (
    <ul className="lang-grid">
      {LANGUAGES.map((l) => {
        const body = (
          <>
            <span className="lang-mark" style={{ background: l.hue }} aria-hidden="true">{l.mark}</span>
            <span className="lang-body">
              <strong>{l.name}</strong>
              <span className="lang-blurb">{l.blurb}</span>
            </span>
            <span className={`lang-tag ${l.status}`}>{l.status === 'available' ? 'Available now' : 'Coming soon'}</span>
          </>
        );
        return (
          <li key={l.id}>
            {l.status === 'available' ? (
              <Link to="/learn" className="lang-card on" aria-label={`${l.name}: available now. Open the learning paths.`}>{body}</Link>
            ) : (
              <div className="lang-card soon" aria-label={`${l.name}: coming soon`}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
