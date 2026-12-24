import { useCallback, useEffect, useState } from 'react';
import { themeStorage } from '@/lib/storage';

export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => themeStorage.get());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    themeStorage.set(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, setTheme, toggleTheme };
}
