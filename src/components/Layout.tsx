import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrandLogo } from './Brand';
import { SkPage, SkeletonRegion } from './Skeleton';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { titleOf } from '../lib/achievements';
import { InviteBanner } from './InviteBanner';
import { ColorModeToggle } from './ColorMode';
import { ChatbotWidget } from '../chatbot/ChatbotWidget';
import { Avatar } from './Avatar';
import { GraduationCap, House, LayoutGrid, LogOut, User, Users } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Home', end: true, icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z' },
  { to: '/dashboard', label: 'Dashboard', end: true, icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { to: '/community', label: 'Community', end: false, icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { to: '/courses', label: 'Courses', end: false, icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9' },
  { to: '/learn', label: 'Learning Paths', end: false, icon: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z' },
  { to: '/editor', label: 'Code Editor', end: false, icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  { to: '/challenge', label: 'Challenges', end: false, icon: 'M6 4h12v4a6 6 0 0 1-12 0zM12 14v4M8 21h8M6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3' },
  { to: '/glossary', label: 'Glossary', end: false, icon: 'M5 6h14M5 12h14M5 18h9' },
  { to: '/class', label: 'Resources', end: false, icon: 'M4 5h16v14H4zM4 9h16M9 5v14' },
  { to: '/projects', label: 'Projects', end: false, icon: 'M4 7h16v12H4zM9 7V4h6v3' },
  { to: '/progress', label: 'Progress', end: false, icon: 'M5 20V10M12 20V4M19 20v-7' },
  { to: '/feedback', label: 'Feedback', end: false, icon: 'M12 3l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.9l6.6-.9z' },
  { to: '/about', label: 'About', end: false, icon: 'M12 8h.01M11 12h1v5h1M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z' },
];

const MOBILE_LEFT = [
  { to: '/', label: 'Home', end: true, Icon: House },
  { to: '/courses', label: 'Courses', end: false, Icon: LayoutGrid },
];
const MOBILE_RIGHT = [
  { to: '/community', label: 'Community', end: false, Icon: Users },
  { to: '/account', label: 'Profile', end: false, Icon: User },
];

// Drawer groups: indexes into NAV, in the order shown.
const GROUPS: { title: string; items: string[] }[] = [
  { title: 'Main', items: ['/', '/dashboard', '/community'] },
  { title: 'Learn', items: ['/courses', '/learn', '/editor', '/challenge', '/projects', '/glossary', '/class'] },
  { title: 'Track', items: ['/progress'] },
];
const FOOT = ['/feedback', '/about'];

function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="5" /><path d="M9.5 4v16" />
    </svg>
  );
}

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
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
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
                {GROUPS.map((g) => (
          <nav key={g.title} className="side-group" aria-label={g.title}>
            <p className="side-title">{g.title}</p>
            {NAV.filter((n) => g.items.includes(n.to)).map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}>
                <Icon d={n.icon} />{n.label}
              </NavLink>
            ))}
          </nav>
        ))}
        <nav className="side-foot" aria-label="More">
          {NAV.filter((n) => FOOT.includes(n.to)).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}>
              <Icon d={n.icon} />{n.label}
            </NavLink>
          ))}
          {app.user && <NavLink to="/account" className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}><User size={20} aria-hidden="true" />Profile and settings</NavLink>}
          {app.user && (
            <button type="button" className="navlink side-logout" onClick={() => void app.signOut().then(() => nav('/'))}><LogOut size={20} aria-hidden="true" />Sign out</button>
          )}
        </nav>
        {!app.user && <Link to="/auth" className="btn side-signin">Sign in</Link>}
      </aside>
      <button type="button" className="scrim" aria-label="Close menu" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <Link to="/dashboard" className="top-logo" aria-label="CodePath Academy"><BrandLogo /></Link>
          <form className={`search${searchOpen ? ' open' : ''}`} role="search" onSubmit={(e) => { setSearchOpen(false); submit(e); }}>
            <label className="sr" htmlFor="global-search">Search lessons, glossary and projects</label>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input id="global-search" ref={searchRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons, glossary, projects" autoComplete="off" />
          </form>
          <div className="top-actions">
            <div className="top-group" role="group" aria-label="Display and search">
              <button type="button" className="iconbtn search-btn" aria-label="Search" aria-expanded={searchOpen} aria-controls="global-search" onClick={() => { setSearchOpen((o) => !o); window.setTimeout(() => searchRef.current?.focus(), 0); }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              </button>
              <ColorModeToggle />
            </div>
            <span className="top-sep" aria-hidden="true" />
            <div className="top-group" role="group" aria-label="Account and menu">
              {app.user ? (
                <Link to="/account" className="userchip" aria-label={`Account: ${app.user.name}`}>
                  <Avatar name={app.user.name} picture={app.user.profilePictureDataUrl} />
                  <span className="uname">{app.user.name}</span>
                </Link>
              ) : (
                <Link to="/auth" className="btn small top-signin">Sign in</Link>
              )}
              <button type="button" className="iconbtn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpen((o) => !o)}>
                <PanelIcon />
              </button>
            </div>
          </div>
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
          {app.status === 'loading' ? <SkeletonRegion label="Loading your progress"><SkPage /></SkeletonRegion> : <div key={loc.pathname} className="page-fade"><Outlet /></div>}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Primary mobile navigation">
        <span className="mobile-nav-bar" aria-hidden="true" />
        {MOBILE_LEFT.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}>
            <span className="mobile-nav-mark" aria-hidden="true"><n.Icon size={20} /></span>
            <span>{n.label}</span>
          </NavLink>
        ))}
        <NavLink to="/learn" className={({ isActive }) => `mobile-nav-cta${isActive ? ' active' : ''}`} aria-label="Learn">
          <span className="mobile-nav-circle" aria-hidden="true"><GraduationCap size={28} /></span>
          <span className="mobile-nav-ctalabel">Learn</span>
        </NavLink>
        {MOBILE_RIGHT.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}>
            <span className="mobile-nav-mark" aria-hidden="true"><n.Icon size={20} /></span>
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <ChatbotWidget />
    </div>
  );
}
