# UI/UX Design System — FinanceAI
> Written as the product's design constitution. Every page, every component, every pixel
> traces back to a rule in this file. If a design decision isn't covered here, the answer
> is: match the nearest precedent in this file, don't invent a new pattern.

> **Pending theme overhaul (2026-08-18, scoped down to Landing/Login/Register for
> now):** the blue 3D-glass palette from `Updated Design.md` has been applied to
> `/`, `/login`, and `/register` only, via a self-contained scoped stylesheet — see
> `client/src/styles/authTheme.css` and `checkpoint.md`. §2.1's color table below
> still governs every OTHER page; it has not been replaced yet. This file's layout,
> motion, component, and accessibility rules (§3 onward) are unaffected either way.

---

## 0. How to use this file

This is not inspiration — it's a spec. When the Frontend Agent builds any page or
component, it reads:
1. `02_pages_and_features.md` — what the page needs to do
2. **This file** — how it should look, feel, and animate
3. The nearest already-built component as the pattern to follow

If this file and `02_pages_and_features.md` conflict on layout, this file wins on visual
treatment; that file wins on functional requirements. Never both — pick the file that
governs the specific question.

Design tokens described here live in exactly two places once implemented:
`client/src/styles/tokens.css` (CSS custom properties) and `client/tailwind.config.js`
(which references those properties). No component ever hardcodes a color, spacing value,
radius, or duration — it uses a token. This is the single biggest lever for "consistent
everywhere" (requirement #5) and for being able to re-theme the entire app by editing one
file six months from now.

---

## 1. Design Philosophy — Five Pillars

**Clarity.** This is a finance app — the numbers are the product. Chrome, decoration, and
cleverness are only acceptable when they make numbers easier to read and trust faster.
When in doubt, remove the element and see if anything is lost.

**Deference.** The UI's job is to disappear and let net worth, P&L, and cash flow numbers
be the loudest thing on screen. Glass surfaces separate content, they don't compete with it.

**Depth with restraint.** Liquid Glass gives the interface a sense of physical layering —
foreground controls float above content, content floats above the base. Depth communicates
hierarchy (what's actionable vs. what's informational), not decoration for its own sake.

**Motion with purpose.** Every animation either (a) explains a state change that would
otherwise be jarring, (b) confirms an action happened, or (c) draws attention to something
that just became true (a number went up, a signal fired). If an animation doesn't do one
of those three things, cut it.

**Performance is a design feature, not an engineering afterthought.** A beautiful screen
that jitters at 45fps or takes 3 seconds to paint fails as design, full stop. Every
visual decision in this file has been chosen to be cheap to render. See §8.

---

## 2. Design Tokens

### 2.1 Color System

Two palettes — Light and Dark — expressed as semantic tokens, never raw hex in
components. Naming pattern: `--color-{role}-{variant}`.

**Base / Surface tokens**

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--color-bg-base` | `#F5F5F7` | `#000000` | Page background, the "floor" |
| `--color-bg-elevated` | `#FFFFFF` | `#1C1C1E` | Solid fallback surface (non-glass), used behind glass or when transparency is disabled |
| `--color-text-primary` | `#1D1D1F` | `#F5F5F7` | Headlines, key figures |
| `--color-text-secondary` | `#6E6E73` | `#98989D` | Labels, captions, helper text |
| `--color-text-tertiary` | `#AEAEB2` | `#636366` | Disabled, placeholder |
| `--color-border-subtle` | `rgba(0,0,0,0.08)` | `rgba(255,255,255,0.10)` | Hairline dividers, card edges |
| `--color-border-strong` | `rgba(0,0,0,0.16)` | `rgba(255,255,255,0.20)` | Focus rings, active input borders |

**Accent** (interactive elements — links, primary buttons, active nav, chart lines)

| Token | Light | Dark |
|---|---|---|
| `--color-accent` | `#0A6CFF` | `#3B9DFF` |
| `--color-accent-pressed` | `#0857D6` | `#5EAEFF` |
| `--color-accent-subtle-bg` | `rgba(10,108,255,0.10)` | `rgba(59,157,255,0.16)` |

**Financial semantic colors** — used for P&L, budgets, signals. These carry meaning, so
they're the one place saturation is allowed to be higher than the rest of the palette.

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `--color-positive` | `#1AA362` | `#30D374` | Gains, income, BUY signal |
| `--color-negative` | `#E5484D` | `#FF6369` | Losses, expenses, SELL signal |
| `--color-warning` | `#C77400` | `#FFAA33` | Budget 70–90%, HOLD signal |
| `--color-positive-bg` | `rgba(26,163,98,0.10)` | `rgba(48,211,116,0.14)` | Badge/chip backgrounds |
| `--color-negative-bg` | `rgba(229,72,77,0.10)` | `rgba(255,99,105,0.14)` | Badge/chip backgrounds |
| `--color-warning-bg` | `rgba(199,116,0,0.10)` | `rgba(255,170,51,0.14)` | Badge/chip backgrounds |

**Rule — never rely on color alone.** Every positive/negative/warning indicator pairs
color with a redundant signal: an up/down arrow glyph, a `+`/`−` prefix on the number, or
text ("BUY"). This isn't optional — it's the difference between a colorblind user
correctly reading their portfolio and not. ~4-8% of men have some form of color vision
deficiency; a finance app that fails them is a finance app that loses their money-reading
trust.

### 2.2 Typography

**Font stack:**
```css
--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display",
             "Inter", "Segoe UI", Roboto, sans-serif;
--font-mono-nums: "SF Pro Text", "Inter", sans-serif; /* used with tabular-nums, not a literal mono font */
```
`-apple-system` gives real SF Pro on every Apple device for free. `Inter` is the fallback
everywhere else — same x-height family, same neutral geometric warmth, so the app doesn't
visually shift between platforms. Do not use Google Fonts' default weight loading (400
only) — load 400/500/600/700 or the UI will look thin and un-Apple-like on headings.

**Exception — `/`, `/login`, `/register`:** these three pages use `Exo 2` (self-hosted
via `@fontsource/exo-2`) per `Updated Design.md`, scoped through
`client/src/styles/authTheme.css`. Every other page stays on the system-font stack
above until/unless a full-site typography migration is separately decided.

**Critical rule for a finance app: `font-variant-numeric: tabular-nums` on every numeric
value, everywhere, no exceptions.** Holdings tables, KPI cards, budget amounts — every
digit must occupy the same width so numbers don't jitter horizontally when they update
(and they will update — live prices, running totals) and so columns of numbers align
vertically. This single CSS property is one of the highest-leverage details in the whole
app and it is free.

**Type scale** (a restrained scale — six sizes, not twelve):

| Token | Size / Line-height | Weight | Usage |
|---|---|---|---|
| `--text-display` | 34px / 40px | 700 | Net worth on Dashboard, hero KPI |
| `--text-title-1` | 24px / 30px | 700 | Page titles |
| `--text-title-2` | 18px / 24px | 600 | Card/section headers |
| `--text-body` | 15px / 22px | 400 | Default UI text |
| `--text-body-medium` | 15px / 22px | 500 | Emphasized body text, table headers |
| `--text-caption` | 13px / 18px | 400 | Labels, timestamps, helper text |
| `--text-micro` | 11px / 14px | 500 | Badges, chip text (uppercase, +0.02em tracking) |

### 2.3 Spacing & Layout Grid

8pt base unit — the same discipline Apple design uses, because it makes every spacing
decision a lookup instead of a debate.

```
--space-1: 4px    --space-4: 16px   --space-7: 32px
--space-2: 8px    --space-5: 20px   --space-8: 40px
--space-3: 12px   --space-6: 24px   --space-9: 56px
```

- Card internal padding: `--space-5` (20px) mobile, `--space-6` (24px) desktop.
- Gap between cards in a grid: `--space-4` (16px).
- Page margin: `--space-4` mobile, `--space-7` desktop.
- Never hand-write a pixel value for spacing in a component. If none of these fit, that's
  a signal the layout is wrong, not that a new value is needed.

**Grid**: 4-column on mobile (< 768px), 8-column on tablet, 12-column on desktop
(≥ 1280px). Sidebar is a fixed 224px rail on desktop, collapses to a bottom tab bar or
slide-over on mobile (see §12 per-page specs).

### 2.4 Radius Scale

Apple's continuous "squircle" corner isn't achievable with plain `border-radius` (that's
a true circular arc, squircles are a superellipse), and reaching for SVG clip-paths on
every card is not a performance-justified trade for a 10-day personal project. Use large
`border-radius` values instead — visually reads as "Apple-soft" at normal viewing
distance without the rendering cost.

```
--radius-sm: 8px    /* chips, badges, small buttons */
--radius-md: 14px   /* inputs, small cards */
--radius-lg: 20px   /* standard cards, modals */
--radius-xl: 28px   /* hero cards, bottom sheets */
--radius-full: 999px /* pills, avatar, FAB */
```

### 2.5 Motion Tokens

```
--duration-instant: 100ms   /* hover states, button press */
--duration-fast: 180ms      /* toggles, small state changes */
--duration-standard: 250ms  /* card enter, modal open, page element transitions */
--duration-slow: 400ms      /* page-level transitions, large sheet/modal */

--ease-standard: cubic-bezier(0.4, 0.0, 0.2, 1);   /* default — Material/Apple-like ease-out-ish */
--ease-decelerate: cubic-bezier(0.0, 0.0, 0.2, 1);  /* entering elements */
--ease-accelerate: cubic-bezier(0.4, 0.0, 1, 1);    /* exiting elements */
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);   /* playful confirmation — use sparingly */
```
Full catalog of when to use which in §6.

### 2.6 Iconography

Use **`lucide-react`** — MIT-licensed, tree-shakeable (only imported icons ship), 1.5-2px
stroke line icons that read as the closest honest web equivalent to SF Symbols' visual
weight, and it's actively maintained. Do not mix icon sets and do not use emoji as
functional UI icons (emoji render inconsistently across OS/browser and can't inherit
`currentColor`, breaking dark mode). One icon set, one stroke width (1.75px default,
2.25px only for the sidebar's active-state icons to add subtle emphasis), one size scale:
16px (inline/caption), 20px (default UI), 24px (nav/section headers).

---

## 3. The Liquid Glass Material System

This is requirement #4, and the one most likely to be done badly if under-specified — so
it gets the most detail.

### 3.1 What "Liquid Glass" means here

A translucent material that: sits above content and shows a soft, blurred hint of what's
behind it; has a subtle inner highlight along its top edge suggesting a light source; and
very slightly refracts/distorts on interaction rather than being a flat frosted rectangle.
It communicates **layering** (this is floating above that) — it is not a texture applied
for decoration.

### 3.2 Material tiers

Not every surface gets the same amount of glass. Four tiers, matching how Apple's own
`UIBlurEffect` materials scale intensity to context:

| Tier | Token | Backdrop blur | Background | Use for |
|---|---|---|---|---|
| Ultra-thin | `--glass-ultrathin` | 8px | 55% opacity of `--color-bg-elevated` | Tooltips, small popovers |
| Thin | `--glass-thin` | 16px | 65% opacity | Dropdown menus, secondary cards |
| Regular | `--glass-regular` | 24px | 72% opacity | **Default for cards, sidebar, modals** — this is the workhorse tier |
| Thick | `--glass-thick` | 36px | 82% opacity | Full-screen sheets/modals over rich content (charts, images) where legibility must win |

Implementation pattern (CSS, to be added as utility classes in `tokens.css` when frontend
polish begins):
```css
.glass-regular {
  background: color-mix(in srgb, var(--color-bg-elevated) 72%, transparent);
  backdrop-filter: blur(24px) saturate(140%);
  -webkit-backdrop-filter: blur(24px) saturate(140%);
  border: 1px solid var(--color-border-subtle);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.20),  /* top edge highlight — the "liquid" cue */
    0 8px 24px rgba(0,0,0,0.08);
}
```
The `saturate(140%)` is what makes it feel alive rather than just blurry — it slightly
boosts the color of whatever is showing through, which is exactly what real frosted glass
does to light.

### 3.3 The specular highlight (the "liquid" in Liquid Glass)

A 1px inset highlight along the top edge (`inset 0 1px 0 rgba(255,255,255,0.20)` above)
is the minimum viable version and is cheap. A step up, reserved for hero surfaces (the
Dashboard's top KPI card, modal headers): a very subtle radial gradient overlay that
shifts opacity on pointer move, suggesting the glass is catching light as you interact.
This is a `transform`/opacity-only effect (see §8) — never animate blur radius or
background-position on hover, both are expensive repaints.

### 3.4 Where glass applies — and where it explicitly does not

**Use glass for:** sidebar, top nav bar, modals/sheets, dropdown menus, the FAB, toast
notifications, tooltips, the AI Advisor chat panel background, card surfaces that sit on
top of a colored/charted background.

**Do not use glass for:** the base page background (it needs something solid or a
gradient behind it for glass to have anything to show through), body text containers
where dense paragraphs of text would fight the blur for legibility, or any surface that
will render more than ~3 layers deep of stacked glass-on-glass (compounds blur cost and
looks muddy, not elegant — see performance budget in §8.3).

### 3.5 Accessibility for translucency

Some users set their OS to "Reduce Transparency" (macOS/iOS) — respect the web
equivalent via the `prefers-reduced-transparency` media query where supported, and
provide a manual "Reduce transparency" toggle in Settings as a guaranteed fallback since
browser support for that media query is inconsistent as of 2026. When active, every
`.glass-*` class swaps to a solid `--color-bg-elevated` background with no
`backdrop-filter` and a slightly stronger border — same layout, zero transparency cost,
zero legibility risk.

Text placed on glass must independently pass WCAG AA contrast (4.5:1 for body text, 3:1
for large text ≥ 18px) **against the busiest realistic content that could show through**,
not against a blank background. In practice this means: primary text on glass always
uses `--color-text-primary` at full opacity (never a lightened/tinted variant), and any
card with light-weight text on glass gets a light scrim gradient at the bottom third if
it sits over a chart or image.

---

## 4. Theming Architecture (Light / Dark)

- Strategy: Tailwind's `darkMode: 'class'`, toggled by adding/removing `class="dark"` on
  `<html>`. All color tokens are CSS custom properties on `:root` and `:root.dark` — never
  duplicate a component's styling per theme, only the token values change.
- Detection order: (1) a value in `localStorage.theme` if the user has explicitly chosen
  one, (2) otherwise `prefers-color-scheme` from the OS, (3) default to light if neither
  resolves. This mirrors how every well-behaved native Apple app behaves — respect the
  system unless told otherwise.
- Theme state lives in the existing `ui.slice.js` Redux slice (add a `theme: 'light' |
  'dark' | 'system'` field) so any component can read it without prop drilling, and is
  persisted to `localStorage` on change. The `<html>` class is imperatively synced in a
  small effect at the app root, not derived in every component.
- Toggle control: a sun/moon icon button in the sidebar footer / Settings page. On
  toggle, crossfade the icon (200ms, `--ease-standard`) — don't just swap it instantly,
  that reads as a bug, not a feature.
- Every new component must be visually checked in **both** themes before it's considered
  done. This goes in the Design QA Checklist (§13) — it is not optional per-component
  polish, it's a merge gate.

---

## 5. Motion & Micro-interactions Catalog

Principles first: motion is **quick** (nothing exceeds `--duration-slow` / 400ms except a
route-level page transition), **interruptible** (a user can click through an in-progress
animation without it feeling broken), and **respects `prefers-reduced-motion`** — when
that's set, every transform/scale animation collapses to a simple opacity crossfade at
`--duration-instant`, no exceptions, no "just this one cool one stays."

| Interaction | Treatment |
|---|---|
| Button press | `scale(0.97)` on `:active`, `--duration-instant`, `--ease-standard` |
| Card hover (desktop only — never on touch) | Lift via `transform: translateY(-2px)` + shadow increase, `--duration-fast` |
| Modal / sheet open | Backdrop fades in (`--duration-fast`), sheet itself scales from 0.96→1 + translateY(8px)→0, `--duration-standard`, `--ease-decelerate` |
| Modal / sheet close | Reverse of open, but `--ease-accelerate`, and cut duration to `--duration-fast` — exits should feel snappier than entries |
| Toast notification | Slides in from top-right (desktop) / bottom (mobile) with `translateY` + opacity, `--duration-standard` `--ease-decelerate`; auto-dismiss exits with `--ease-accelerate` |
| Sidebar active-route indicator | The highlighted background pill slides between nav items (`transform`, `--duration-fast`) rather than instantly jumping — reinforces spatial continuity |
| Tab underline (Expenses/Income tabs etc.) | Same sliding-indicator treatment as sidebar |
| Number count-up (KPI cards, net worth) | On first mount or value change, animate from old value to new over `--duration-slow` using an eased interpolation — never on every re-render, only on genuine value change (guard with a ref comparing previous value) |
| Skeleton loading | Shimmer gradient sweep, 1.5s linear infinite loop, low-contrast so it doesn't visually shout — this is the *only* animation allowed to loop indefinitely |
| Chart draw-in (Recharts) | Line/area charts animate in on mount (Recharts' built-in `isAnimationActive`, 600ms) — but disable re-animation on data refetch, only animate the very first paint, otherwise a 5-minute price refresh will make the chart "redraw" every 5 minutes and feel glitchy |
| AI typing indicator (AI Advisor chat) | Three dots, staggered opacity pulse, `--ease-spring` for a touch of personality — this is one of the few places a "playful" easing curve is appropriate, since it's explicitly signaling "a mind is thinking," not a data change |
| Signal badge (BUY/SELL/HOLD) appearing | Scale-in from 0.9→1 with `--ease-spring`, once, on first render — reinforces "this is a live, meaningful call to attention" without being silly |
| Page-level route transition | Simple crossfade, `--duration-standard` — do not do sliding page transitions on desktop web, they read as slow rather than native; reserve any directional slide for mobile width only |

---

## 6. Component Guidelines

Every component below must ship with **loading, empty, and error states** per
`13_best_practices.md` — that rule doesn't change here, this section adds the *visual*
spec for those states on top of the functional requirement already in CLAUDE.md.

**Buttons** — Primary: solid `--color-accent` fill, white text, `--radius-md`. Secondary:
`--glass-thin` background, `--color-text-primary`, 1px `--color-border-subtle`.
Destructive: `--color-negative` fill, used only behind a confirm step, never as the sole
delete action. Min touch target 44×44px even if the visible label is smaller (padding,
not just hit-slop, per Apple HIG). Disabled state: 40% opacity, no hover/press
transforms — a disabled button that still visually reacts to hover is a common bug to
avoid.

**Cards** — `--glass-regular`, `--radius-lg`, `--space-5`/`--space-6` padding. One card =
one concern, matching the "modular frontend components" rule already in
`13_best_practices.md` §7. Cards never nest cards (no glass-on-glass-on-glass — see
§3.4 and §8.3).

**Inputs** — Solid `--color-bg-elevated` (not glass — inputs need maximum legibility and
users type into them, translucency adds nothing but risk here), `--radius-md`, 1px
`--color-border-subtle` default, `--color-accent` border + subtle `--color-accent-subtle-bg`
glow on focus (`--duration-instant`). Every input paired with a visible label (never
placeholder-as-label — that's a well-documented accessibility and usability failure mode).

**Modals / Sheets** — `--glass-thick` (rich content demands the legibility-first tier),
`--radius-xl`, max-width constrained and centered on desktop, full-width bottom sheet on
mobile (< 768px) rather than a centered modal — a centered modal on a 375px viewport
wastes edge space and fights the thumb-reach ergonomics a bottom sheet solves for free.

**Tables** (Holdings, Transactions) — Sticky header, `tabular-nums` on every numeric
column (§2.2), zebra-free (rely on `--color-border-subtle` row dividers, not background
banding — banding fights glass surfaces), row hover = subtle `--color-accent-subtle-bg`
tint, sortable column headers show a small chevron only on the active sort column, not
on all columns at once (visual noise). Virtualize any table that can exceed ~50 rows
(react-window or equivalent) — see §8.

**Charts (Recharts)** — Strip Recharts' default color palette entirely; wire every chart
to the semantic tokens in §2.1 (`--color-accent` for neutral series, `--color-positive`/
`--color-negative` for P&L-colored series). Tooltip renders as a `--glass-ultrathin` mini
card, not Recharts' default white box — an unstyled Recharts tooltip breaking dark mode
is one of the most common integration bugs in a project like this, check it explicitly.
Axis lines and gridlines use `--color-border-subtle` at reduced opacity, never
full-strength — gridlines should be barely there, felt more than seen.

**Sidebar / Nav** — `--glass-regular`, active item = sliding pill background (§5) in
`--color-accent-subtle-bg` with `--color-accent` text/icon. Collapses to a bottom tab bar
on mobile for the 5 primary sections (Dashboard/Portfolio/Expenses/Trading/AI Advisor) —
Settings moves into an avatar/menu affordance, matching how every well-designed mobile
finance app (and iOS itself) handles primary vs. secondary navigation.

**FAB (Quick Add)** — `--glass-thick`, `--radius-full`, fixed bottom-right (desktop) /
bottom-center above tab bar (mobile). Expands into a small radial/stack menu on tap
(Add Expense / Add Income / Add Holding) rather than jumping straight into one modal —
but only if usage data during the sprint shows people need more than one quick-add
target; if in doubt, ship the simple single-action version first (see §8's "measure
before optimizing" principle applied to features, not just performance).

**Toast** — `--glass-regular`, `--radius-md`, auto-dismiss 4s (success) / persists until
dismissed (error), max one visible at a time — queue, don't stack, stacked toasts are a
common source of visual clutter in dashboards that update frequently.

**Badges / Chips** (BUY/SELL/HOLD, budget category, AI-categorized flag) — `--text-micro`,
uppercase, `--radius-sm`, background = the relevant semantic `-bg` token, text = the
solid semantic token. Never glass — badges are small enough that blur reads as fuzziness,
not elegance, at that size.

**Progress / Budget bars** — Flat fill (not glass), rounded full ends, color transitions
green→amber→red exactly at the 70%/90% thresholds already defined in
`05_10day_sprint_plan.md` Day 7. Animate the fill width on mount/update
(`--duration-standard`, `--ease-standard`) — a budget bar that jump-cuts to its new
value on every page load feels broken; one that eases into place feels alive.

**Empty states** — Centered icon (24px, `--color-text-tertiary`) + one line of
`--text-body` copy + (where relevant) one primary action button. Never just blank space
with no explanation — an empty holdings table with zero context reads as a bug, not as
"you haven't added anything yet."

**Loading skeletons** — Match the exact shape of the content they're replacing (a KPI
card skeleton is card-shaped, not a generic spinner) so there's zero layout shift when
real content arrives. This is both a UX rule and a Core Web Vitals rule (CLS) — see §8.

---

## 7. Accessibility Standards

- Contrast: 4.5:1 minimum for body text, 3:1 for large text (≥18px/24px) and UI icons,
  checked against §3.5's rule for glass surfaces specifically.
- Every interactive element has a visible `:focus-visible` ring — `2px solid
  var(--color-accent)` with 2px offset — never `outline: none` without a replacement.
  Keyboard users are real users of a finance app (power users especially).
- Touch targets ≥ 44×44px (Apple HIG standard), including in dense contexts like table
  row actions — pad the hit area even when the icon itself is 16-20px.
- All icons that convey meaning on their own (not purely decorative) get an
  `aria-label` or adjacent visible text — an arrow-up icon on a P&L number needs
  `aria-label="increased"` or equivalent, not silence.
- Respect `prefers-reduced-motion` (§5) and provide the manual "Reduce transparency"
  toggle (§3.5) — both are one-line implementations with outsized impact for users who
  need them.
- Form errors are announced (`aria-live="polite"` region or `role="alert"` on the error
  message itself), not just color-shifted — a red border alone fails a screen-reader user
  submitting a transaction with a typo'd amount.

---

## 8. Performance Standards

Requirement #2 said "high performance" and "as per the coding standards" — this section
is where that becomes concrete numbers, tying back to `12_coding_rules.md` and
`13_best_practices.md`.

### 8.1 Budgets

- Lighthouse Performance ≥ 90, Accessibility ≥ 95, on every primary route (Dashboard,
  Portfolio, Expenses) before Day 10's polish pass — not as a one-time check, as a
  running target every session that touches those pages.
- Initial JS bundle (post route-based code-splitting, already required by CLAUDE.md's
  `React.lazy` pattern) — target < 180KB gzipped per route chunk. Recharts is the
  heaviest dependency in this stack; it's already isolated to routes that need charts via
  lazy loading, keep it that way.
- Animate only `transform` and `opacity`. Never animate `width`, `height`, `top/left`,
  `box-shadow` size, or `backdrop-filter` blur radius directly — all of those force
  layout recalculation or expensive repaints every frame. Every animation in §5 is
  written to comply with this.
- 60fps target for all interactive motion. If a card-hover lift or modal transition
  drops frames on mid-tier hardware, simplify the effect before shipping it — a
  stuttering "premium" animation reads as worse than no animation at all.

### 8.2 React-specific rules

- One component, one concern (already in `13_best_practices.md` §7) — this is also a
  performance rule, not just a readability one: smaller components mean smaller
  re-render surfaces.
- Memoize expensive derived calculations (portfolio P&L aggregation, chart data
  transforms) with `useMemo`, keyed correctly — but don't reach for `React.memo` /
  `useCallback` defensively on every component; profile first (React DevTools Profiler),
  optimize what's actually slow. Premature memoization adds complexity without proven
  benefit — same "measure before optimizing" principle already stated in
  `13_best_practices.md` line 588.
- Virtualize any list/table that can realistically exceed ~50 rows (Holdings once a user
  has a real portfolio, Transactions history). React Query's pagination already caps API
  payloads at 20/page per CLAUDE.md, but virtualize the rendered rows too once infinite
  scroll or "load more" accumulates them client-side.
- React Query `staleTime` settings from CLAUDE.md (60s stock prices, 300s expenses, 86400s
  AI insights) are also a performance decision, not just a data-freshness one — they cap
  how often expensive re-renders and network calls happen. Don't loosen them without a
  reason.

### 8.3 Glass-specific performance budget

`backdrop-filter: blur()` is GPU-compositing work — cheap once, expensive when stacked.
Hard rule: **no more than 2 stacked/overlapping glass layers visible at once** (e.g. a
glass modal over a glass sidebar is fine — 2 layers; a glass dropdown opened from inside
a glass modal that's over a glass sidebar is 3 and must be avoided — the dropdown should
render in a portal at the document root, not visually nested). On mobile viewports
(< 768px), reduce every blur token by ~30% (mobile GPUs are weaker and battery matters
more) — implement this as a media-query override on the token values, not a
component-level conditional, so it stays centralized.

### 8.4 Assets & fonts

- No custom web fonts beyond the `-apple-system`/Inter stack in §2.2 — every additional
  font family is a render-blocking network request and a FOUC risk for zero necessary
  gain here.
- Any raster image (avatars, illustrations) served via modern formats (WebP/AVIF) with
  explicit `width`/`height` attributes to prevent layout shift (CLS).
- Icons via `lucide-react` (§2.6) are SVG components, not an icon font — no extra network
  request, tree-shaken to only what's imported.

---

## 9. Financial Data UX Principles

This app's entire value proposition is "tell me the truth about my money clearly." A few
rules specific to that, beyond generic UI polish:

- **Number formatting is never ad-hoc.** `formatINR()` and `formatIST()` (already built
  in `client/src/utils/`) are the only way currency and dates ever render — this is
  already a CLAUDE.md rule, restated here because it's also a design-consistency rule,
  not just a code-style one. A screen where one card shows `₹1,00,000` and another shows
  `₹100000` looks broken even if both numbers are correct.
- **P&L, budget status, and signals always pair color with a non-color cue** (§2.1) —
  arrow glyph, `+`/`−` prefix, or explicit text label.
- **No dark patterns, ever.** No countdown timers on "upgrade" prompts, no pre-checked
  opt-ins, no disguised ads, no shame-based copy on declining a feature ("No thanks, I
  don't want to save money"). This is a trust product; the fastest way to destroy trust
  in a finance app is a single manipulative pattern.
- **AI-generated content is always visually distinguished** from the user's own data — a
  subtle "AI" micro-badge (§6 Badges) or a distinct panel treatment (e.g. the AI Insights
  panel uses `--glass-thin` with a small sparkle/AI icon in its header) so it's never
  ambiguous whether a number came from the user's actual transaction or from a model's
  suggestion.
- **Disclaimers are visible, not buried.** The Trading Signals page's disclaimer banner
  (already specified in `02_pages_and_features.md` Page 8) is permanently visible at the
  top of that page, not a one-time dismissible toast — algorithmic signals carry risk
  that needs to stay in view every time the page is used, not just the first time.
- **Data density scales with page purpose.** Dashboard = glanceable, 4 KPI cards max
  above the fold, generous whitespace. Portfolio/Expenses tables = information-dense by
  necessity, but still governed by the same spacing/type tokens — dense doesn't mean
  cramped, it means more rows of the same well-spaced pattern.

---

## 10. Responsive / Adaptive Design

Two breakpoints, matching CLAUDE.md's existing testing requirement (375px / 768px):

- **Mobile (< 768px)**: single column, bottom tab bar replaces sidebar (§6), FAB
  bottom-center, modals become full-width bottom sheets, tables either horizontally
  scroll within their own `overflow-x-auto` container or collapse to a card-per-row
  layout (prefer card-per-row for Transactions, horizontal scroll is acceptable for
  Holdings given how many columns it needs).
- **Tablet (768–1279px)**: sidebar present but can default to icon-only (collapsed)
  state, 2-column KPI grid instead of 4.
- **Desktop (≥ 1280px)**: full sidebar, 4-column KPI grid, side-by-side layouts (e.g.
  Dashboard's AI Insights panel sits beside the main content, not below it).
- Glass blur tokens reduce ~30% on mobile per §8.3. Nothing else about the material
  system changes per-breakpoint — consistency (requirement #5) means the *feel* stays
  identical across device sizes, only layout density adapts.

---

## 11. Page-by-Page UX Specifications

For every route already scaffolded in `client/src/pages/`. Each entry: purpose, layout,
glass tier usage, key states, and any page-specific motion beyond the general catalog
in §5.

### `/` — Landing
Purpose: convert a visitor into a registered user in one screen. Layout: centered hero,
`--text-display` product name, one-line value prop, two CTAs (primary "Get Started" /
secondary "Login"). No sidebar. Background: a subtle animated gradient mesh (very slow,
20s+ loop, `transform`-only, respects reduced-motion by freezing to a static gradient) —
this is the one page allowed a bit of "hero" flourish since it's not a data-dense working
screen. No glass needed here — nothing sits above content yet.

### `/login`, `/register`
Purpose: fast, frictionless auth. Layout: centered card, `--glass-regular`, `--radius-xl`,
max-width ~400px, generous internal padding (`--space-7`). Google OAuth button styled per
Google's brand guidelines (don't reskin Google's own button into the glass system — that's
a Google brand requirement, not a design choice). Register adds the risk-appetite
selector as a 3-option segmented control (Conservative/Moderate/Aggressive), each option
using a subtle icon, not just text, for faster scanning. Form validation errors appear
inline below each field (§7), never as a single generic banner at the top.

### `/dashboard` — the app's most-visited screen
Purpose: net worth truth at a glance. Layout: 4-KPI-card row (desktop) / 2×2 grid
(tablet) / stacked (mobile) using `--glass-regular`, each with a number-count-up on
mount (§5). Cash Flow chart in its own full-width card below. AI Insights panel:
`--glass-thin`, right column on desktop, collapses below the fold on mobile — 3 skeleton
cards while loading, each replaced individually as insights stream in (not one big
skeleton→content swap). Market Pulse widget: compact row of Nifty50/Sensex + top
movers, refreshes silently (no loading flash) since it's on a 60s `staleTime`. FAB
bottom-right, `--glass-thick`.

### `/portfolio`
Purpose: full investment picture with the ability to act (add/edit holdings). Layout:
summary bar (Invested/Current/P&L/XIRR) as 4 compact stat tiles at the top —
tabular-nums critical here since these update on every price refresh. Holdings table
below (§6 Tables spec). Allocation pie charts (sector, asset class) side-by-side on
desktop, stacked on mobile, using the semantic chart color rules (§6 Charts) with a
distinct qualitative palette per slice (not the P&L red/green scale — allocation slices
need their own categorical palette, generate one as an extension of `--color-accent`'s
hue family so it still feels part of the same system). "Add Holding" modal:
`--glass-thick`, stock autocomplete dropdown renders as a floating `--glass-thin` list
directly below the input.

### `/portfolio/:stockId`
Purpose: deep dive on one holding (stretch goal per sprint plan — but design it now so
it's not visually orphaned when built later). Layout: full-width price chart hero at
top, fundamentals as a KPI-card row below it (P/E, EPS, market cap, 52w high/low,
dividend yield), transaction history for that specific holding as a compact table at
the bottom.

### `/expenses`
Purpose: fast transaction logging + understanding where money goes. Layout: filter bar
(date range, category dropdown, search) as a sticky `--glass-thin` bar just below the
page header so filters stay reachable while scrolling a long transaction list.
Transaction list uses the card-per-row mobile pattern / table desktop pattern from §10.
Category breakdown chart (horizontal bar, budget-vs-actual) in its own card. Income tab
and Expense tab as a sliding-underline tab control (§5). Quick delete: trash icon
appears on row hover (desktop) / swipe-to-reveal (mobile, standard iOS pattern users
already know) — always behind a confirm step per §6 Buttons (destructive action rule).

### `/expenses/budgets`
Purpose: at-a-glance budget health. Layout: card grid, one card per category, each with
the progress bar spec from §6 (green/amber/red thresholds). Inline-edit: clicking the
budget amount swaps it for an input in place (no modal for something this small — modal
would be over-engineering a two-second edit). "Copy from last month" as a secondary
button in the page header, not per-card (it's a bulk action).

### `/trading`
Purpose: present algorithmic signals clearly, with appropriate caution. Layout:
disclaimer banner (§9) permanently pinned at top, not dismissible. Signal cards below,
`--glass-regular`, each showing ticker, the BUY/SELL/HOLD badge (§6 Badges, with the
scale-in entrance from §5), key indicator values as a compact stat row, and a short AI
commentary line. Indicator breakdown (RSI gauge, MACD sparkline) inside each card or in
an expandable detail — keep the default card compact, expand-on-click for the deeper
indicator visualizations to avoid overwhelming a grid of 5+ stocks at once.

### `/trading/watchlist`
Purpose: manage what's tracked + price alerts. Layout: similar list pattern to Holdings
but lighter-weight rows (ticker, price, change%, alert threshold, remove action). Add
stock via the same autocomplete component built for Portfolio's "Add Holding" (component
reuse — one autocomplete implementation, not two). In-app alert-triggered notification:
a badge on the sidebar's "Trading" nav item (small dot, `--color-accent`), not an
intrusive modal interrupt.

### `/ai-advisor`
Purpose: a trustworthy, fast chat experience. Layout: full-height chat panel,
`--glass-thin` background so message history has some depth without fighting
legibility of dense conversational text. User messages: right-aligned,
`--color-accent-subtle-bg` bubble. AI messages: left-aligned, `--glass-ultrathin` bubble
with the small AI badge (§9) in the corner. Suggested prompt chips above the input on
first load, replaced by the conversation once started. Typing indicator per §5. Input
bar: solid (not glass, per §6 Inputs rule), pinned to the bottom, generous 44px+ tap
target on the send button.

### `/settings`, `/settings/security`
Purpose: low-frequency but high-trust screens (this is where password changes, sessions,
data export live). Layout: simple stacked sections in `--glass-regular` cards, no
unnecessary visual flourish — these are utility screens, treat them with the same
restraint as a native OS settings app. Security page: active sessions list each with
device/location/last-active, "Sign out" action per session styled as a clearly secondary
(not destructive-red, unless it's "sign out everywhere") button.

---

## 12. Consistency System

- **Single source of truth**: `client/src/styles/tokens.css` (CSS variables) +
  `client/tailwind.config.js` (extends `theme.colors`/`spacing`/`borderRadius` to
  reference those variables via the `rgb(var(--x) / <alpha-value>)` pattern, which keeps
  Tailwind's opacity modifiers — e.g. `bg-accent/50` — working with CSS-variable-driven
  colors). No component defines its own color, spacing, or radius value inline.
- **Component reuse over duplication**: before building a new component, check
  `client/src/components/common/` and `client/src/components/charts/` for something
  close enough to extend. The `finance-component` skill (already defined in `prompt.md`)
  should read this file's §6 before generating any new component so its output matches
  these specs automatically rather than each session reinventing card/button treatments
  slightly differently.
- **One state pattern**: loading/empty/error states (§6) are built as small reusable
  primitives (`<Skeleton shape="card" />`, `<EmptyState icon={} message={} action={} />`,
  `<ErrorState onRetry={} />`) rather than hand-rolled per page — write these once during
  the first page that needs them (Dashboard, Day 6) and reuse everywhere after.

---

## 13. Design QA Checklist

Run this for every new page or component before it's considered done — this extends the
Review Agent's existing `12_coding_rules.md`/`13_best_practices.md` check with the visual
side of quality:

- [ ] Checked in both light and dark mode
- [ ] All numeric values use `tabular-nums` and `formatINR()`/`formatIST()`
- [ ] Loading, empty, and error states all implemented and visually match §6
- [ ] No hardcoded color/spacing/radius — tokens only
- [ ] Glass usage follows the tier table in §3.2, and doesn't exceed the 2-layer stack
      rule in §8.3
- [ ] Every color-coded status (P&L, budget, signal) has a redundant non-color cue
- [ ] Interactive elements have visible `:focus-visible` states and ≥44px touch targets
- [ ] Animations respect `prefers-reduced-motion` and use only `transform`/`opacity`
- [ ] Mobile (375px) and desktop (1280px+) both checked, per CLAUDE.md's existing rule
- [ ] Lighthouse Performance/Accessibility spot-checked on pages with new heavy content
      (charts, images, large lists)

---

## 14. Implementation Notes for Future Sessions

This file describes the target system; it does not implement it. When frontend polish
work begins (recommend folding this into Day 6, when Dashboard/Portfolio are first built,
rather than retrofitting it onto already-built placeholder pages later):

1. Create `client/src/styles/tokens.css` with the `:root` and `:root.dark` variable
   blocks from §2.1–2.5.
2. Extend `client/tailwind.config.js` to reference those tokens (`darkMode: 'class'`,
   `theme.extend.colors/spacing/borderRadius` mapped to the CSS variables).
3. Add `theme` to `client/src/store/slices/ui.slice.js` and the detection/persistence
   logic from §4.
4. Install `lucide-react` (§2.6) — the only new UI dependency this system requires;
   everything else (glass, motion, tokens) is achievable with Tailwind + plain CSS,
   deliberately, to keep the bundle lean (§8.1).
5. Build the three state primitives from §12 once, early, so every subsequent page reuses
   them instead of re-deriving loading/empty/error treatments.
6. Update `CLAUDE.md`'s Frontend Agent section to point here for visual spec, so it's not
   possible to build a page without reading this file first — same enforcement pattern
   already used for `02_pages_and_features.md`.
