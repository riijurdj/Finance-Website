import { Sun, Moon } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { setTheme } from '../../store/slices/ui.slice';

// Cycles system -> light -> dark -> system. Resolved theme (for the icon) is
// read straight off <html>'s class, kept in sync by ThemeSync.
export default function ThemeToggle() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const handleClick = () => {
    const next = theme === 'system' ? (isDark ? 'light' : 'dark') : theme === 'light' ? 'dark' : 'system';
    dispatch(setTheme(next));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Theme: ${theme}. Click to change.`}
      title={`Theme: ${theme}`}
      className="rounded-md p-2 text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
    >
      {isDark ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}
