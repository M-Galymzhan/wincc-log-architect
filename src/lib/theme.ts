import type { Theme } from './types';

const STORAGE_KEY = 'wincc_theme';
const CHANGE_EVENT = 'wincc-theme-change';

/** Runs before the first paint, so the page never flashes in the wrong theme. Dark is the default. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');var d=t?t==='dark':true;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

/** Keeps the choice when the browser blocks localStorage. */
let chosen: Theme | null = null;

export function readTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return saved === 'dark' ? 'dark' : 'light';
  } catch {
    // Storage is blocked
  }
  return chosen ?? 'dark';
}

/** Puts the theme on <html> and tells the components that show it. */
export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function chooseTheme(theme: Theme) {
  chosen = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The theme still applies until the page is closed
  }
  applyTheme(theme);
}

export function subscribeTheme(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

export function getThemeSnapshot(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function getServerThemeSnapshot(): Theme {
  return 'dark';
}
