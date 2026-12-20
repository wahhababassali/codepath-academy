import blueLight from '../assets/logo-blue-light.png';
import blueDark from '../assets/logo-blue-dark.png';
import tilePlain from '../assets/logo-tile-plain.png';

/**
 * The CodePath Academy logo, by theme:
 *  - light theme: the blue logo with its wordmark (dark letters on white)
 *  - dark green theme: the green and gold mark, without the outline
 * `on="dark"` always shows the blue logo for its own dark backgrounds (sign-in page).
 */
export function BrandLogo({ on, className = '' }: { on?: 'dark'; className?: string }) {
  if (on === 'dark') return <img className={`brand-logo-blue ${className}`.trim()} src={blueDark} alt="CodePath Academy" width="116" height="64" />;
  return (
    <span className={`brand-logo ${className}`.trim()}>
      <img className="bl-light" src={blueLight} alt="CodePath Academy" width="116" height="64" />
      <img className="bl-dark" src={tilePlain} alt="CodePath Academy" width="54" height="50" />
    </span>
  );
}
