import { useSelector } from 'react-redux';
import { useLayoutEffect, useState } from 'react';

function readColors(el) {
  const style = getComputedStyle(el);
  const read = (name) => `rgb(${style.getPropertyValue(name).trim()})`;
  // Some tokens (border-subtle etc.) store RGB channels and alpha as two
  // separate custom properties (see tokens.css) — read() alone would drop
  // the alpha and render fully opaque, so this combines both explicitly.
  const readWithAlpha = (name, alphaName) =>
    `rgb(${style.getPropertyValue(name).trim()} / ${style.getPropertyValue(alphaName).trim()})`;
  return {
    accent: read('--color-accent'),
    positive: read('--color-positive'),
    negative: read('--color-negative'),
    textSecondary: read('--color-text-secondary'),
    neutral: read('--color-text-tertiary'), // solid, moderate-contrast — for reference/ghost bars, not hairlines
    borderSubtle: readWithAlpha('--color-border-subtle', '--color-border-subtle-a'),
    categorical: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => read(`--chart-cat-${n}`)),
  };
}

// Recharts needs real color strings, not Tailwind classes — reads the resolved
// CSS custom properties so chart colors stay in sync with the active theme
// without duplicating the palette in JS. Defaults to <html> (correct for
// every page on the site-wide token system); pages that opt into a scoped
// theme (e.g. `.theme-blue-glass`, tokens.css) pass a ref to that scope's
// wrapper element instead, since a nested CSS custom property override isn't
// visible to `getComputedStyle(document.documentElement)`.
export function useChartColors(scopeRef) {
  // Re-derive whenever the theme changes (ThemeSync updates the <html> class
  // in the same tick Redux state changes, so this read is safe here).
  const theme = useSelector((state) => state.ui.theme);
  const [colors, setColors] = useState(() => readColors(document.documentElement));

  // useLayoutEffect (not useMemo) because `scopeRef.current` is only
  // guaranteed attached after commit — reading it during render would see
  // `null` on first paint for any scoped caller.
  useLayoutEffect(() => {
    setColors(readColors(scopeRef?.current || document.documentElement));
  }, [theme, scopeRef]);

  return colors;
}
