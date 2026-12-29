'use client';

import { useEffect, useLayoutEffect } from 'react';
import { applyTheme, readTheme } from '../lib/theme';

/**
 * Switching between /ru and /en replaces <html>, and the theme class set by the inline script goes
 * with it. The class is put back before the browser paints, so nothing flashes.
 */
export function ThemeKeeper({ lang }: { lang: string }) {
  useLayoutEffect(() => {
    applyTheme(readTheme());
  }, [lang]);

  // The theme was changed in another browser tab
  useEffect(() => {
    const onStorage = () => applyTheme(readTheme());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return null;
}
