import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';

type ColorMode = 'dark' | 'light';

const STORAGE_KEY = 'cpa.color-mode';
const ColorModeContext = createContext<{ mode: ColorMode; toggle: () => void } | null>(null);

function initialMode(): ColorMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ColorMode>(initialMode);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // The selected mode still applies for this session when storage is unavailable.
    }
  }, [mode]);

  return (
    <ColorModeContext.Provider value={{ mode, toggle: () => setMode((current) => current === 'dark' ? 'light' : 'dark') }}>
      {children}
    </ColorModeContext.Provider>
  );
}

export function ColorModeToggle({ className = '' }: { className?: string }) {
  const context = useContext(ColorModeContext);
  if (!context) throw new Error('ColorModeToggle must be used inside ColorModeProvider');
  const { mode, toggle } = context;
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      className={`iconbtn theme-toggle ${className}`}
      onClick={toggle}
      aria-label={`Switch to ${nextMode} mode`}
      aria-pressed={mode === 'light'}
      title={`Switch to ${nextMode} mode`}
    >
      {mode === 'dark' ? (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z" />
        </svg>
      )}
    </button>
  );
}
