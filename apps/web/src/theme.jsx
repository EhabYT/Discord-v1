import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const THEME_STORAGE_KEY = 'eb.theme';
export const VALID_THEMES = new Set(['light', 'dark', 'system']);

function getLocalStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSystemPrefersDark() {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return true;
  }
}

export function resolveEffectiveTheme(theme = 'dark', systemDark = getSystemPrefersDark()) {
  if (theme === 'light' || theme === 'dark') return theme;
  return systemDark ? 'dark' : 'light';
}

export function readStoredTheme() {
  const storage = getLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.has(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function applyDocumentTheme(theme = 'dark', systemDark = getSystemPrefersDark()) {
  const effective = resolveEffectiveTheme(theme, systemDark);
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    root.dataset.theme = effective;
    root.classList.toggle('dark', effective === 'dark');
    root.classList.toggle('light', effective === 'light');
    root.style.colorScheme = effective;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', effective === 'dark' ? '#05070B' : '#F4F7FB');
    }
  }
  return effective;
}

const initialThemePreference = readStoredTheme() || 'dark';
applyDocumentTheme(initialThemePreference);

const ThemeContext = createContext({
  theme: 'dark',
  resolvedTheme: 'dark',
  isDark: true,
  setTheme: () => {},
  toggleTheme: () => {},
  hydrateAccountTheme: () => {},
});

export function ThemeProvider({ children, defaultTheme = 'dark' }) {
  const [theme, setThemeState] = useState(() => readStoredTheme() || (VALID_THEMES.has(defaultTheme) ? defaultTheme : 'dark'));
  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);

  const resolvedTheme = resolveEffectiveTheme(theme, systemDark);

  useEffect(() => {
    applyDocumentTheme(theme, systemDark);
  }, [theme, systemDark]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event) => setSystemDark(Boolean(event.matches));
    setSystemDark(Boolean(media.matches));
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorage = (event) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      if (VALID_THEMES.has(event.newValue)) {
        setThemeState(event.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((nextTheme) => {
    if (!VALID_THEMES.has(nextTheme)) return;
    setThemeState(nextTheme);
    const storage = getLocalStorage();
    if (storage) {
      try {
        storage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch {
        /* ignore storage quota errors */
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  // Apply account preference on initial login if user has no explicit local override yet.
  const hydrateAccountTheme = useCallback((accountTheme) => {
    if (!VALID_THEMES.has(accountTheme)) return;
    if (readStoredTheme()) return;
    setThemeState(accountTheme);
  }, []);

  const value = useMemo(() => ({
    theme,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    setTheme,
    toggleTheme,
    hydrateAccountTheme,
  }), [theme, resolvedTheme, setTheme, toggleTheme, hydrateAccountTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export default ThemeProvider;
