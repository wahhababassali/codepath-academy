/** Clean line icons (24x24, stroke) used for lesson pictures. One style, one stroke width. */
export const ICONS: Record<string, string> = {
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  loop: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  branch: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  braces: 'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1',
  array: 'M3 7h18v10H3zM9 7v10M15 7v10',
  text: 'M4 7V5h16v2M12 5v14M9 19h6',
  doc: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  puzzle: 'M10 3a2 2 0 0 1 4 0v2h4a1 1 0 0 1 1 1v4h-2a2 2 0 0 0 0 4h2v4a1 1 0 0 1-1 1h-4v-2a2 2 0 0 0-4 0v2H6a1 1 0 0 1-1-1v-4H3a2 2 0 0 1 0-4h2V6a1 1 0 0 1 1-1h4z',
  tree: 'M10 3h4v5h-4zM3 16h4v5H3zM17 16h4v5h-4zM12 8v4M5 16v-4h14v4',
  bug: 'M8 2l1.9 1.9M14.1 3.9L16 2M9 7.1V6a3 3 0 0 1 6 0v1.1M12 20a6 6 0 0 1-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3a6 6 0 0 1-6 6zM12 20v-9M6.5 13H2M17.5 13H22M3 21c0-2.1 1.7-3.9 3.8-4M20.9 21c0-2.1-1.7-3.9-3.8-4',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  db: 'M12 8c4.4 0 8-1.1 8-2.5S16.4 3 12 3 4 4.1 4 5.5 7.6 8 12 8zM4 5.5v13C4 19.9 7.6 21 12 21s8-1.1 8-2.5v-13M4 12c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  calc: 'M4 7h6M7 4v6M14 7h6M4 17h6M14 15l6 6M20 15l-6 6',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  key: 'M21 2l-2 2M11.4 11.6a5 5 0 1 0-7 7 5 5 0 0 0 7-7zM11.4 11.6L15.5 7.5M15.5 7.5l3 3L22 7l-3-3',
  folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  calendar: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3M7.5 15h9',
  rocket: 'M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9-.8-.7-2.1-.8-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2zM9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5',
  laptop: 'M4 5h16v11H4zM2 19h20',
  pencil: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14 7l3 3',
  warn: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  trophy: 'M6 4h12v4a6 6 0 0 1-12 0zM12 14v4M8 21h8M6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.5-4.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  book: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  toolbox: 'M3 8h18v12H3zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 13h18',
  cpu: 'M6 6h12v12H6zM9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  wifi: 'M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  paw: 'M12 17c-3 0-5 2-5 3.5S9 22 12 22s5-.5 5-1.5S15 17 12 17zM6 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM14 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM18 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  shield: 'M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6z',
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  cup: 'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M7 3c0 1.5 1.5 1.5 1.5 3M11 3c0 1.5 1.5 1.5 1.5 3',
  sprout: 'M12 21v-9M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M10 10v4M16 16v4',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
};

/** The picture-story icons in the lesson data are named after emoji; this maps each to a line icon. */
export const EMOJI_TO_ICON: Record<string, string> = {
  abacus: 'calc', 'alarm-clock': 'clock', bank: 'db', books: 'book', brick: 'layers', broom: 'sparkle', bug: 'bug', calendar: 'calendar',
  'card-index-dividers': 'array', 'cat-face': 'paw', 'chart-increasing': 'chart', 'check-mark-button': 'check', clipboard: 'clipboard',
  'cow-face': 'paw', 'cross-mark': 'x', 'deciduous-tree': 'tree', 'desktop-computer': 'laptop', 'dog-face': 'paw', factory: 'sliders',
  'file-cabinet': 'db', 'file-folder': 'folder', gear: 'sliders', 'globe-showing-asia-australia': 'globe', 'hammer-and-wrench': 'toolbox',
  handshake: 'link', herb: 'sprout', 'hot-beverage': 'cup', 'hourglass-not-done': 'clock', house: 'home', 'input-latin-uppercase': 'text',
  key: 'key', keyboard: 'keyboard', laptop: 'laptop', 'light-bulb': 'bulb', locked: 'lock', 'magnifying-glass-tilted-left': 'search',
  'man-technologist': 'user', memo: 'doc', notebook: 'doc', package: 'box', pencil: 'pencil', 'puzzle-piece': 'puzzle',
  'repeat-button': 'loop', robot: 'cpu', rocket: 'rocket', 'satellite-antenna': 'wifi', scroll: 'doc', shield: 'shield', sparkles: 'sparkle',
  star: 'star', stopwatch: 'clock', 'test-tube': 'flask', 'thinking-face': 'branch', toolbox: 'toolbox', trophy: 'trophy', warning: 'warn',
  'woman-technologist': 'user', 'wrapped-gift': 'gift',
};

export function LineIcon({ name, size = 24, stroke = 1.9, className }: { name: string; size?: number; stroke?: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ICONS[name] ?? ICONS.sparkle} />
    </svg>
  );
}
