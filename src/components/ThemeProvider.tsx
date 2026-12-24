import React, { useEffect, useState } from 'react';
import { ThemeMode } from '@/domain';
import { ThemeContext } from '@/components/useTheme';

const STORAGE_KEY = 'payday_buckets_theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    return saved ?? ThemeMode.SYSTEM;
  });

  const [deviceDark, setDeviceDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const isDark = theme === ThemeMode.SYSTEM ? deviceDark : theme === ThemeMode.DARK;

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const update = () => setDeviceDark(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.classList.toggle('light', !isDark);
  }, [isDark]);

  useEffect(() => localStorage.setItem(STORAGE_KEY, theme), [theme]);

  return (
    <ThemeContext.Provider value={{ theme, isDark, setTheme }}>{children}</ThemeContext.Provider>
  );
}
