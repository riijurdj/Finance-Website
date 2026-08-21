---
name: finance-component
description: Use when creating any new React component for FinanceAI (client/src/components/ or a page's supporting components). Ensures consistent Tailwind styling, loading/error/empty states, and design-system compliance instead of each component reinventing these ad hoc.
---

# finance-component

Build a new FinanceAI React component to spec, matching existing patterns exactly —
never invent a new visual or structural style.

## Before writing anything

1. Read `/finance-dashboard/16_ui_ux_design_system.md` — colors, spacing, motion,
   dark/light tokens, and (if this component belongs to a specific page) that page's
   spec in §11. This is not optional; every visual decision must trace back to a rule
   in that file.
2. Read the nearest existing component as the pattern to copy structurally:
   - Layout/shell components → `client/src/components/layout/AppLayout.jsx` or `Sidebar.jsx`
   - Form components → `client/src/pages/Login.jsx` or `Register.jsx` (controlled inputs,
     inline error pattern, label association)
   - Route-guarding components → `client/src/components/common/ProtectedRoute.jsx`
   - If none of the above are close enough, say so and ask which existing component to
     mirror rather than guessing.

## Rules (non-negotiable, from CLAUDE.md)

- TailwindCSS only — no inline `style={}`, no CSS modules.
- Every component that fetches or displays async data needs a loading skeleton, an
  error state, and an empty state. No exceptions.
- `formatINR()` (`client/src/utils/currency.js`) for every currency value.
- `formatIST()` (`client/src/utils/date.js`) for every date/time display.
- No hardcoded route strings — use `ROUTES` from `client/src/constants/routes.js`.
- No hardcoded React Query cache keys — use `QUERY_KEYS` from
  `client/src/constants/queryKeys.js`.
- One component, one concern. If it's fetching data AND rendering a complex table AND
  managing a modal, split it.
- Function/component bodies stay small and readable — extract sub-components rather than
  growing one file past ~150 lines.

## Output

- File at `client/src/components/[category]/[ComponentName].jsx` (or `client/src/pages/`
  for a page-level component) — `category` is one of `common/`, `charts/`, `ai/`, or a
  new feature-named folder if this is the first component for that feature.
- Default export, PascalCase filename matching the component name.
- If this is the second time a near-identical pattern is being built (e.g. a second
  stat-tile card), extract the shared piece into `components/common/` instead of
  duplicating — flag this explicitly rather than copy-pasting.
