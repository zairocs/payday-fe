import { createContext, useContext } from 'react';
import { ThemeMode } from '@/domain';

export interface ThemeContextValue {
  theme: ThemeMode;
  /** Whether dark is showing now, including when following the device. */
  isDark: boolean;
  setTheme: (theme: ThemeMode) => void;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
