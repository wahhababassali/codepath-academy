import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { titleOf } from '../lib/achievements';
import { InviteBanner } from './InviteBanner';
import { ColorModeToggle } from './ColorMode';

const NAV = [
  { to: '/', label: 'Home', end: true, icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z' },
  { to: '/dashboard', label: 'Dashboard', end: true, icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { to: '/courses', label: 'Languages', end: false, icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9' },
  { to: '/learn', label: 'Learning paths', end: false, icon: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z' },
  { to: '/editor', label: 'Java editor', end: false, icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  { to: '/challenge', label: 'Challenges', end: false, icon: 'M6 4h12v4a6 6 0 0 1-12 0zM12 14v4M8 21h8M6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3' },
  { to: '/glossary', label: 'Glossary', end: false, icon: 'M5 6h14M5 12h14M5 18h9' },
  { to: '/class', label: 'Class resources', end: false, icon: 'M4 5h16v14H4zM4 9h16M9 5v14' },
  { to: '/projects', label: 'Projects', end: false, icon: 'M4 7h16v12H4zM9 7V4h6v3' },
  { to: '/progress', label: 'Progress', end: false, icon: 'M5 20V10M12 20V4M19 20v-7' },
  { to: '/feedback', label: 'Feedback', end: false, icon: 'M12 3l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.9l6.6-.9z' },
  { to: '/about', label: 'About', end: false, icon: 'M12 8h.01M11 12h1v5h1M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z' },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Layout() {
  const app = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(loc.pathname === '/search' ? params.get('q') ?? '' : '');

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) nav(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <div className={`app${open ? ' menu-open' : ''}`}>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); document.getElementById('content')?.focus(); }}>Skip to content</a>
      <aside id="primary-navigation" className="sidebar" aria-label="Main navigation" aria-hidden={!open} inert={!open}>
        <Link to="/dashboard" className="brand"><span className="logo-mark" aria-hidden="true">{'{ }'}</span><span>CodePath <b>Academy</b></span></Link>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}>
              <Icon d={n.icon} />{n.label}
            </NavLink>
          ))}
        </nav>
        <p className="side-note">Free coding lessons. Java is live; more languages are coming soon.</p>
      </aside>
      <button type="button" className="scrim" aria-label="Close menu" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button type="button" className="iconbtn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpen((o) => !o)}>
            <span className="menu-icon" aria-hidden="true"><span /><span /><span /></span>
          </button>
          <form className="search" role="search" onSubmit={submit}>
            <label className="sr" htmlFor="global-search">Search lessons, glossary and projects</label>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input id="global-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons, glossary, projects" autoComplete="off" />
          </form>
          <ColorModeToggle />
          {app.user ? (
            <Link to="/account" className="userchip" aria-label={`Account: ${app.user.name}`}>
              <span className="avatar" aria-hidden="true">{app.user.name.charAt(0).toUpperCase()}</span>
              <span className="uname">{app.user.name}</span>
            </Link>
          ) : (
            <Link to="/auth" className="btn small">Sign in</Link>
          )}
        </header>

        {app.saveError && (
          <div className="banner error" role="alert">
            <strong>Your progress could not be synced.</strong> {app.saveError}
          </div>
        )}
        <InviteBanner />
        {app.justEarned.length > 0 && (
          <div className="banner good" role="status">
            <span><strong>Achievement unlocked:</strong> {app.justEarned.map(titleOf).join(', ')}.</span>
            <button type="button" className="linkish" onClick={app.dismissEarned}>Dismiss</button>
          </div>
        )}

        <main id="content" tabIndex={-1} className="content">
          {app.status === 'loading' ? <p className="loading" role="status">Loading your progress…</p> : <div key={loc.pathname} className="page-fade"><Outlet /></div>}
        </main>
      </div>
    </div>
  );
}
