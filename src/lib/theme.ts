// One colour and one icon per level, so the six levels are easy to tell apart everywhere.
export interface LevelTheme { from: string; to: string; icon: string }

export const LEVEL_THEME: Record<number, LevelTheme> = {
  1: { from: '#171e19', to: '#3a463e', icon: 'M5 3v18M5 4h12l-3 4 3 4H5' },
  2: { from: '#272727', to: '#4a4a4a', icon: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7' },
  3: { from: '#2b3a33', to: '#5c7068', icon: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5' },
  4: { from: '#5e4a00', to: '#8a6d00', icon: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  5: { from: '#1f2a24', to: '#6b7f78', icon: 'M4 7h16v12H4zM9 7V4h6v3M4 13h16' },
  6: { from: '#171e19', to: '#6b5300', icon: 'M6 4h12v4a6 6 0 0 1-12 0zM12 14v4M8 21h8M6 6H3v1a3 3 0 0 0 3 3M18 6h3v1a3 3 0 0 1-3 3' },
};

export const levelTheme = (level: number): LevelTheme => LEVEL_THEME[level] ?? LEVEL_THEME[1];
export const themeVars = (level: number) => ({ '--lv-from': levelTheme(level).from, '--lv-to': levelTheme(level).to }) as React.CSSProperties;
