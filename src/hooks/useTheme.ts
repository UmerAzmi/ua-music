import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../types/music';

const THEME_STORAGE = 'ua_theme';

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.dataset.theme = 'light';
    } else {
      delete root.dataset.theme;
    }
    try {
      localStorage.setItem(THEME_STORAGE, theme);
    } catch {
      // Ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#f9f6f2' : '#07070a');
    }
  }, [theme]);

  const toggleTheme = useCallback(
    (next: ThemeMode, coords: { x: number; y: number }) => {
      const root = document.documentElement;
      const maxX = Math.max(coords.x, window.innerWidth - coords.x);
      const maxY = Math.max(coords.y, window.innerHeight - coords.y);
      const radius = Math.hypot(maxX, maxY);

      root.style.setProperty('--theme-x', `${coords.x}px`);
      root.style.setProperty('--theme-y', `${coords.y}px`);
      root.style.setProperty('--theme-r', `${radius}px`);

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const startVT = (
        document as Document & {
          startViewTransition?: (cb: () => void) => void;
        }
      ).startViewTransition;

      if (!reduced && typeof startVT === 'function') {
        startVT.call(document, () => {
          setTheme(next);
        });
      } else {
        setTheme(next);
      }
    },
    []
  );

  return { theme, toggleTheme };
}
