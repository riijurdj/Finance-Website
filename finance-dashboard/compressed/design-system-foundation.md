# compressed/design-system-foundation.md
Tokens: client/src/styles/tokens.css (light/dark vars, glass tiers .glass-{ultrathin,thin,regular,thick}, categorical chart palette)
Tailwind: darkMode:'class', colors as PLAIN STRINGS not opacity-callbacks (callback pattern is broken — always renders opaque)
Theme: ui.slice.js theme field + ThemeSync.jsx (resolves to <html class="dark">) + ThemeToggle.jsx, persisted to localStorage
Primitives: components/common/{Skeleton,EmptyState,ErrorState,Card,KPICard,Modal,FAB}.jsx — reuse these, don't rebuild
Charts: hooks/useChartColors.js reads CSS vars at runtime (Recharts needs real color strings, not Tailwind classes)
