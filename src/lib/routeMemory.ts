// When a page is shown where the address bar cannot hold a route (an in-memory router), a refresh would
// start over at the home page. Keeping the current route in sessionStorage lets a refresh come back to it.
const KEY = 'cpa.route';
type Box = Pick<Storage, 'getItem' | 'setItem'>;

const store = (): Box | null => { try { return window.sessionStorage; } catch { return null; } };

export function readRoute(box: Box | null = store()): string {
  try {
    const v = box?.getItem(KEY);
    return v && v.startsWith('/') && !v.startsWith('//') ? v : '/';
  } catch { return '/'; }
}

export function writeRoute(route: string, box: Box | null = store()): void {
  try { box?.setItem(KEY, route); } catch { /* storage unavailable: the refresh simply starts at home */ }
}

/** A plain address like /dashboard (no #) belongs to the hash router as /#/dashboard. */
export function hashFromPath(pathname: string, search: string, hash: string): string | null {
  if (hash || pathname === '/' || pathname === '' || /\/index\.html$/.test(pathname) || /\.[a-z0-9]+$/i.test(pathname)) return null;
  return `/#${pathname}${search}`;
}
