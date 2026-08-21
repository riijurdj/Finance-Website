/** @type {import('tailwindcss').Config} */
// Plain CSS-var strings, not opacity-callback functions — these tokens always
// render at their one predefined semantic opacity (see tokens.css), they're
// never meant to support arbitrary Tailwind opacity modifiers like `/50`.
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'bg-base': 'rgb(var(--color-bg-base))',
        'bg-elevated': 'rgb(var(--color-bg-elevated))',
        'text-primary': 'rgb(var(--color-text-primary))',
        'text-secondary': 'rgb(var(--color-text-secondary))',
        'text-tertiary': 'rgb(var(--color-text-tertiary))',
        'border-subtle': 'rgb(var(--color-border-subtle) / var(--color-border-subtle-a))',
        'border-strong': 'rgb(var(--color-border-strong) / var(--color-border-strong-a))',
        accent: 'rgb(var(--color-accent))',
        'accent-pressed': 'rgb(var(--color-accent-pressed))',
        'accent-subtle': 'rgb(var(--color-accent-subtle-bg) / var(--color-accent-subtle-bg-a))',
        positive: 'rgb(var(--color-positive))',
        'positive-bg': 'rgb(var(--color-positive-bg) / var(--color-positive-bg-a))',
        negative: 'rgb(var(--color-negative))',
        'negative-bg': 'rgb(var(--color-negative-bg) / var(--color-negative-bg-a))',
        warning: 'rgb(var(--color-warning))',
        'warning-bg': 'rgb(var(--color-warning-bg) / var(--color-warning-bg-a))',
      },
      borderRadius: {
        sm: '8px',
        md: '14px',
        lg: '20px',
        xl: '28px',
      },
      transitionDuration: {
        instant: '100ms',
        fast: '180ms',
        standard: '250ms',
        slow: '400ms',
      },
      transitionTimingFunction: {
        standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
        decelerate: 'cubic-bezier(0, 0, 0.2, 1)',
        accelerate: 'cubic-bezier(0.4, 0, 1, 1)',
      },
    },
  },
  plugins: [],
};
