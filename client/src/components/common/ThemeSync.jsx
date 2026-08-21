import { useEffect } from 'react';
import { useSelector } from 'react-redux';

// Mounted once near the app root. Resolves the 'light' | 'dark' | 'system' Redux
// state to an actual `dark` class on <html> — Tailwind's darkMode: 'class' reads
// that, and every token in tokens.css keys off :root.dark. Renders nothing.
export default function ThemeSync() {
  const theme = useSelector((state) => state.ui.theme);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      root.classList.toggle('dark', resolved === 'dark');
    };

    apply();
    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [theme]);

  return null;
}
