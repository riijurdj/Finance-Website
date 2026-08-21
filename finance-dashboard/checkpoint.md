# FinanceAI — Session Checkpoint

## Last Updated: 2026-08-19 (IST)

## Completed Today

**0. Post-rollout bug fixes on the 4-page 3D theme (found via real user testing,
fixed same session)**: the user reported three issues after trying the shipped
Dashboard/Portfolio/Expenses/Settings rollout: (1) Sidebar nav links stopped
navigating entirely after a few in-app page switches, (2) the Sidebar/menu itself
never picked up the new theme, (3) several cards (Coming Up, Recent Activity,
Market Pulse) looked completely flat/undecorated next to the glowing hero cards,
and card "lighting/animation" was missing.

Root cause of (1): each of the 4 pages mounted its own `<LandingScene>` (its own
WebGL `<Canvas>`), so navigating between them tore down one WebGL context and
spun up another on every single click. Browsers cap concurrent WebGL contexts per
tab; repeated navigation exhausted it, logged `THREE.WebGLRenderer: Context Lost`,
and left the React tree broken enough that Sidebar clicks silently stopped doing
anything (reproduced live: `Portfolio` link click, URL/content stayed on
Dashboard). Fixed by hoisting the theme scope + a single `<LandingScene>` up to
`AppLayout.jsx` (lazy-loaded, so untouched pages still pay zero bundle cost) —
it now mounts once on entering the themed zone (Dashboard/Portfolio/Expenses/
Settings+subtabs) and unmounts once on leaving it, never on in-zone navigation.
Verified live: clicked through the full Dashboard → Portfolio → Expenses →
Settings → Goals → Dashboard cycle with no navigation failures.

This same move fixed (2) for free: the Sidebar now sits inside the
`.theme-blue-glass` scope (previously each page's OWN wrapper div, which excluded
the Sidebar) and re-themes via the same CSS-custom-property cascade every other
component already relies on — confirmed live in both light and dark mode.

Fixed (3) two ways: added `--color-border-subtle`/`-a` overrides inside
`.theme-blue-glass` (tinted toward the accent/glow color at a slightly higher
alpha) so every non-hero card gets a visible on-brand hairline border instead of
the nearly-invisible plain black/white-at-8-10% it was inheriting from `:root`
against this scope's own near-black dark bg. And wired `usePointerTilt()` (the
±4° pointer-tilt + moving-highlight effect already built for Landing's hero card)
directly into `Card.jsx` for `tier="hero"` — this is `Updated Design.md`'s own
"3D Glass Card Behavior"/"Dynamic Lighting" spec (pointer-responsive glass
highlight), which had only ever been wired to Landing's single hero card, not
the many hero-tier cards this rollout added across 4 pages. New `.glass-tilt-card`
utility in `tokens.css` (generic version of `authTheme.css`'s `.auth-tilt-card`).
`npm run build`: clean, 0 errors; `LandingScene` confirmed back to its own
separate lazy chunk (876KB/236KB gzipped) via the build output, not pulled into
the main app bundle.



**1. Admin menu confirmation + throwaway admin credentials**: confirmed the
admin-only Sidebar nav item already existed (gated on `user?.role === 'admin'`)
— no code change needed. Created a throwaway `admin-test@financeai.local`
account (promoted via direct DB update, since a real admin already existed)
and logged it in `CREDENTIALS.md` for manual testing.

**2. Stock/IPO email notification bug — found and fixed**: `stockAlert.job.js`
and `ipoReminder.job.js` were calling `markAlertSent`/`markReminderSent`
**unconditionally** after attempting an email send, regardless of whether the
send actually succeeded — a permanent Resend delivery failure (free-tier
sandbox only delivers to the account's own signup address) silently and
irrecoverably consumed the one-shot notification. Fixed both jobs to only
mark sent on a confirmed successful send; added regression tests.

**3. UI Overhaul Phase 1 — AI auto-confirm toggle + global voice/text chatbot
(built and shipped)**: `User.aiAutoConfirm` (default `false`), decided inside
`action.service.js`'s `propose()` itself so every current/future `propose()`
caller gets the same behavior — when true, it immediately calls its own
`confirm()` (same audit trail, same 60s undo window); a failed auto-confirm
falls back to `'proposed'` and is logged, never silently swallowed or
falsely reported as executed. New toggle on `SettingsAI.jsx`. New global
floating HUD-style chat widget (`client/src/components/chat/`: `ChatWidget`,
`ChatPanel`, `HudOrb`), mounted once in `AppLayout.jsx`, visible on every
authenticated page — reuses the exact same `POST /ai/chat` request shape and
`ActionConfirmCard` already built for `/ai-advisor`, as its own independent
conversation thread (that page is untouched). Voice input
(`useSpeechRecognition.js`, Web Speech API, typed fallback), a real-time
voice-reactive glow (`useVoiceLevel.js`, separate `getUserMedia` +
`AnalyserNode` tap), optional spoken replies (`useSpeechSynthesis.js`,
default OFF), and synthesized HUD chirps (`chatSound.js`, Web Audio
oscillators, no assets) — all feature-detected with graceful fallback.
Self-contained `chatWidget.css` token set, scoped to `.chat-widget`, not
merged into the site-wide `tokens.css`.
Backend: `security-check` skill run — one real finding (silent error
swallowing on auto-confirm failure) found and fixed, everything else clean.
**Browser-verified live**: typed chat → real Gemini reply → `add_transaction`
proposed → Confirm → transaction created, Dashboard updated live via query
invalidation. Toggled `aiAutoConfirm` on → a budget-change prompt executed
immediately with no Confirm step. Verified light/dark/mobile. **Not
verified**: real microphone input (no mic available in the
browser-automation environment) — code paths reviewed, not live-tested.

**4. UI Overhaul Phase 2 — scoped to Landing/Login/Register only (built and
shipped)**: originally attempted as a full ~30-page site-wide token
migration, but the user explicitly narrowed scope mid-session twice — first
to stop leaning on the OLD design-system doc's competing rules (its "no
custom web fonts" performance rule, its narrower radius/color scale) when
they conflicted with `Updated Design.md`, then to **scope the actual visual
change to just Landing (`/`), Login, and Register "for now"**. All
site-wide token/component edits (tokens.css, tailwind.config.js, Card/Modal/
KPICard/EmptyState/FAB/Sidebar/MobileTopBar, the design system doc's §2.1/
§2.2) were built, then **fully reverted** once the scope correction landed —
every other page (Dashboard, Portfolio, Settings, Admin, etc.) is
byte-for-byte unchanged from before this session.

What actually shipped: a new self-contained `client/src/styles/authTheme.css`
(same scoping pattern as the Phase 1 chat widget's `chatWidget.css`) —
dark values copied directly from `Updated Design.md` (bg `#020814`, accent
cyan `#00F0FF`, glow border `rgba(0,240,255,0.5)`), light values a symmetric
derivation (crisp border + soft shadow instead of a blur-halo — a glow that
reads as luminous bloom on near-black reads as a garish highlighter on
white), Exo 2 typeface (self-hosted via `@fontsource/exo-2`, weights
400/500/700 per the spec's own Body/UI-label/Hero weights), 16/32px radius
values matching the spec's literal scale, and a 540ms fade+translateY(16px)
entrance animation matching the spec's own motion numbers. `Landing.jsx`,
`Login.jsx`, and `Register.jsx` were rewritten to wrap in an `.auth-theme`
class and use these scoped tokens (inline `style` + Tailwind arbitrary
values, since no new global Tailwind color/radius keys were added — kept
the blast radius to exactly these 3 files' own CSS). The `@fontsource`
import lives inside `authTheme.css`, which is only imported by these 3
already-lazy-loaded route chunks — the font payload only downloads for
visitors who actually see these pages, confirmed in the production build
(Landing/Login/Register are separate ~2.5-6kB chunks).
**Browser-verified live**: both light and dark mode on all 3 pages (glow
CTA buttons, glass card, dual-tone cyan/amber gradient mesh on Landing,
"Moderate" risk-appetite pill glow on Register), mobile (375px, no overflow),
and confirmed the Dashboard (logged in as the throwaway admin) still renders
on the original, completely unchanged palette.

**Tests**: **Full backend suite: 824/824 passing** (unaffected — this
session's frontend-only work touched no backend files beyond items 1-3
above, which already had their own dedicated test coverage). **Frontend
`npm run build`: clean, 0 errors.**

**5. Genuine WebGL 3D system on Landing only (built and shipped)**: the
user supplied a detailed "3D Visual System" spec (real perspective camera,
depth-separated layers, ambient 3D geometry, GPU particles, dynamic
cyan+amber lighting, restrained pointer parallax, a ±4° glass-card tilt,
reduced-motion + performance safeguards) and asked for it added to
`Updated Design.md` (new section, inserted after "Elevation & Depth")
**and then applied to the Landing page only** — explicitly not Login/
Register or any other page this round, pending review.

Installed `three` + `@react-three/fiber` + `@react-three/drei` (all free,
MIT-licensed). New `client/src/components/three/{LandingScene,
AmbientGeometry,CameraRig}.jsx`: a real `<Canvas>` with a perspective
camera, two point lights (cyan primary + amber secondary), a midground
group of rotating torus rings + a wireframe icosahedron core, two
depth-separated `drei` `<Sparkles>` particle layers (cyan foreground,
amber background), and a `CameraRig` that lerps the camera position toward
the pointer (r3f's built-in normalized `state.pointer`, no extra listeners)
— clamped to a small offset so it reads as ambient presence, not
cursor-chasing. New `client/src/hooks/usePointerTilt.js` gives the hero's
glass card its own restrained ±4° X/Y tilt + a pointer-tracking specular
highlight, via direct ref/DOM mutation (no per-frame React state) and a
plain CSS transition for the spring-back — this is the spec's own
explicitly-allowed "supporting effect" layered on top of the genuine WebGL
scene behind it, not a substitute for it. New `client/src/hooks/
useReducedMotion.js` (shared, matchMedia-based) freezes all rotation/
particle motion and the camera parallax when `prefers-reduced-motion` is
set, without unmounting the scene. Performance: capped `dpr` at `[1, 1.5]`,
render loop paused via `document.visibilitychange` when the tab isn't
visible, all animation done via `useFrame` ref-mutation (r3f's standard
no-re-render pattern) rather than React state.

**Browser-verified live**: rings/particles/parallax all visible and
responsive to pointer movement in both light and dark mode, card tilt +
highlight tracking pointer position, mobile (375px, no overflow, canvas
resizes correctly), no WebGL/console errors (only the pre-existing
unauthenticated `/auth/me` 401 noise, unrelated). **Frontend build: clean,
0 errors** — but the `Landing` chunk grew from ~2.5kB to **878.97kB
(237.12kB gzipped)**, entirely from Three.js. This is the real, inherent
cost of genuine WebGL rendering (the spec explicitly forbids faking it with
CSS/SVG), not a mistake — and it's still isolated to Landing's own
lazy-loaded route chunk, so no other page (including every authenticated
page, and Login/Register) pays any part of that cost.

**6. UI Overhaul Phase 2 continued — 3D glass theme replicated to Dashboard,
Portfolio, Expenses, and Settings (built and shipped)**: after approving the
3D Landing page, the user asked to "replicate same design" across more
pages; asked to clarify which pages and how much of the Landing treatment,
the answer was **Dashboard, Portfolio, Expenses, Settings (+ all 6 of its
sub-tabs), "Landing style (full 3D)"**.

Built one shared, reusable infrastructure layer rather than bespoke
per-page work: a new `.theme-blue-glass` scoped class in `tokens.css`
that redefines the same CSS custom property names every existing
component already reads (`--color-bg-base`, `--color-accent`,
`--glass-bg`, plus new `--glow-*`/`--glass-hero-a` tokens and 3
`--chart-cat-*` overrides), light + dark variants; a new `hero` glass
tier (`.glass-hero` utility — translucent + glow-bordered) added to
`Card.jsx`'s existing tier map; `LandingScene.jsx` made reusable via
`mode` (`'absolute'` for Landing's hero viewport vs `'fixed'` for
in-app pages, covering the full scrollable viewport) and `density`
(`'full'` vs `'reduced'`, trimming particle/light count for pages the
user's session runs on for a long time, not a brief hero visit).

Each of the 4 pages' own content div (never `AppLayout.jsx`'s shared
Sidebar/topbar/chatwidget shell) gets wrapped in `.theme-blue-glass` +
a `mode="fixed" density="reduced"` `<LandingScene>`; per the session's
established intensity-calibration principle, summary/hero cards (KPI
rows, Net Worth, Health Score, Financial Brief, Cash Flow chart,
Portfolio Health, Benchmark Comparison, allocation pie charts, Budget
vs Actual chart, Month's Income) got `tier="hero"`, while dense/utility
surfaces (Holdings table, transaction list, Import CSV, AI suggestion
panels, every Settings form card) stayed on the default tier — forms and
tables read better without a glow competing with their own content.

Found and fixed one real bug proactively before it could manifest:
`useChartColors.js` originally read `getComputedStyle(document.
documentElement)` directly inside a `useMemo` — that bypasses normal CSS
cascade and only ever sees `:root`-level values, so Recharts components
(CashFlowChart, AllocationPieChart, CategoryBreakdownChart) would have
silently kept rendering the OLD palette even on a page fully wrapped in
`.theme-blue-glass`. Fixed by adding an optional `scopeRef` parameter and
switching from `useMemo` to `useLayoutEffect` (a ref's `.current` is
`null` during React's render phase, only reliably attached after commit)
— every other page's existing no-argument `useChartColors()` call is
unaffected.

**Browser-verified live, both light and dark mode**: Dashboard (hero
glow on Net Worth/Health Score/Financial Brief/KPI row/Cash Flow,
plain on Coming Up/Recent Activity/Market Pulse), Portfolio (hero glow
on KPI row/Health/Benchmark/allocation charts, plain on Holdings
table/Import CSV/AI Analysis), Expenses (hero glow on Budget vs Actual
chart/Income KPI, plain on transaction list/AI Suggestions), and all 6
Settings pages (Profile/Security/Tags/Categories/AI/Data — all stayed
on the default tier, form-heavy surfaces). Confirmed the Sidebar/
top-bar/chat-widget shell (`AppLayout.jsx`) is completely untouched and
reads as a deliberate chrome-vs-content layering, not a bug — its
existing dark glass tone already harmonizes with the new navy palette.
Confirmed a page NOT in scope (Goals) renders on the byte-for-byte
original Apple-glass palette with zero leakage. **Frontend build: clean,
0 errors** across all 3 incremental builds (Portfolio, Expenses,
Settings) — the `LandingScene` Three.js chunk is a single shared chunk
across Landing + all 4 retrofitted pages (confirmed via the build
output), so the ~237kB gzipped WebGL cost is paid once per session, not
once per page.

## Current System State
- **Working (browser-verified)**: admin menu (pre-existing), stock/IPO email
  delivery-confirmation fix, AI auto-confirm toggle, global chat widget (text
  path), the Updated-Design.md theme on Login/Register (2D glass), a genuine
  WebGL 3D scene + tilting glass card on Landing, and now the same "Landing
  style (full 3D)" treatment on Dashboard, Portfolio, Expenses, and Settings
  (+ its 6 sub-tabs). All prior sprints and Phase 1 remain as previously
  verified, unchanged.
- **Partial**: chat widget's voice input/output (built, code-reviewed, not
  live-mic-tested). Phase 2 is intentionally incomplete by design right now —
  8 of ~30 pages use the new theme (Landing, Login, Register, Dashboard,
  Portfolio, Expenses, Settings + sub-tabs); every other page (Accounts,
  Goals, Financial Inbox, Trading/Watchlist, AI Advisor, Admin, Rules,
  Recurring, Subscriptions, IPO Tracker, Demo, StockDetail, Budgets) is
  still on the original Apple-glass palette pending a future decision to
  continue.
- **Not started**: the JARVIS 3D AI assistant (`21_jarvis_3d_ai_assistant_
  plan.md`, plan-only, not started — this session's 3D work is a separate,
  unrelated 3D system, not a step toward JARVIS). Extending the theme
  beyond the 8 current pages. Day 10 Part 2 (Deploy) remains the other
  long-standing open item.

## Next Session Task
1. **User review of the 4-page 3D rollout** (Dashboard/Portfolio/Expenses/
   Settings) — the natural next step is to ask whether to continue to more
   pages, and if so which ones and in what order, rather than assuming.
2. **Real-device mic check** for the chat widget's voice path.
3. **JARVIS 3D AI assistant** — per the user's own sequencing ("...and
   after that we can work on chatbot"), this comes after further pages are
   designed, not before. When it does start, `21_jarvis_3d_ai_assistant_
   plan.md`'s own §1 audit must run first, and the voice-reference-audio
   blocker (§12/§32 of that plan) will very likely recur — flag it
   immediately rather than guessing a voice profile.
4. Day 10 Part 2 (Deploy: Vercel + Render + MongoDB Atlas M0) — still not
   started.

## Open Issues / Blockers
- **Voice input/output is unverified with real audio** — the single biggest
  gap in Phase 1's otherwise-complete browser verification.
- **Phase 2's scope is deliberately narrow right now** — 8 of ~30 pages
  (Landing/Login/Register + Dashboard/Portfolio/Expenses/Settings). If
  anyone browser-tests an unlisted page expecting the new look, that's not
  a bug, it's the current, intentional state, explicitly not extended
  without being asked.
- **Landing's JS chunk is ~237kB gzipped** (Three.js) — a known, accepted
  trade-off for genuine WebGL per the user's own spec. Confirmed this is a
  single shared chunk across all 5 pages that mount `<LandingScene>`, not
  duplicated per page.
- Same long-standing gaps as prior checkpoints: illustrative Health Score
  weights, Zerodha-only/HDFC-only import formats, Edit Transaction/Account-
  Liability UI gaps, placeholder PWA icons, stateless-JWT ~15min staleness
  on role changes, `ipo_tracker_enabled` still needs an admin to enable it,
  Resend free-tier sandbox-only delivery persists.

## Decisions Made This Session
- **Auto-confirm logic lives in `action.service.js`'s `propose()`**, not in
  `ai.service.js`'s chat flow — covers every current and future `propose()`
  caller from one place.
- **The chat widget is a separate conversation thread from `/ai-advisor`**,
  not shared state — avoids a cross-page state-sync refactor outside Phase
  1's scope.
- **TTS defaults OFF**, toggleable via `localStorage`.
- **Phase 2 corrected mid-flight from a full site-wide migration down to
  Landing/Login/Register only**, per explicit user instruction given twice
  in quick succession. The site-wide token/component work was fully built,
  then fully reverted, rather than left half-applied — every other page is
  confirmed unchanged. This is the load-bearing decision for this session:
  don't assume Phase 2 continues to more pages without being asked again.
- **Exo 2 scoped to exactly the 3 redesigned pages**, self-hosted and
  imported only from within `authTheme.css` (which those 3 lazy-loaded
  routes alone import) — the rest of the app's bundle pays zero cost for a
  font it doesn't use.
- **Radius/color/motion values for the new theme are literal `Updated
  Design.md` values where the spec gives one** (bg, accent, weights, the
  16px/32px radius scale, the 540ms/16px entrance motion), **and a
  reasoned symmetric derivation only where the spec is silent** (light mode
  — the spec is dark-only) — not blended with the OLD design-system doc's
  competing rules, per the user's explicit correction.
- **3D work stopped at Landing only, per explicit instruction** ("then only
  design the landing page thats it, I will check and verify and then we
  will move on to further pages design") — Login/Register keep their
  existing 2D glass treatment from the prior round; they were not touched
  this round and should not be assumed to need the 3D treatment without
  being told.
- **JARVIS (`21_jarvis_3d_ai_assistant_plan.md`) is a separate, later
  initiative** — the user's own sequencing places it after "further pages
  design," and this session's Three.js/r3f installation is a general 3D
  capability now available to the codebase, not JARVIS-specific
  infrastructure being pre-built.
- **Which pages got the theme, and how much of it, was clarified via a
  direct question rather than assumed** — "replicate same design" was
  ambiguous on both page selection and treatment intensity; asked and
  got back Dashboard/Portfolio/Expenses/Settings + "Landing style (full
  3D)" (not the lighter Login/Register 2D-only treatment).
- **`.theme-blue-glass` reuses existing CSS custom property names rather
  than introducing new ones** — since every existing component (Card,
  KPICard, buttons) already reads color via a small consistent set of
  CSS vars, overriding just those within a scoped wrapper class re-themes
  an entire page with almost no per-component edits, reserving real
  file touches for the new `hero` tier, opting specific cards into it,
  the `useChartColors` scoping fix, and mounting the WebGL scene once.
- **`.theme-blue-glass` + `<LandingScene>` scoped to each page's own
  content div, never `AppLayout.jsx`'s shared shell** — since only 4 of
  ~26 authenticated pages are in scope this round, the Sidebar/topbar/
  chat-widget stay on the old palette; verified live that this reads as
  a deliberate layering rather than a bug (the Sidebar's existing dark
  glass tone already sits close to the new navy).
- **Hero tier reserved for summary/hero numbers and charts, dense
  tabular/form surfaces stay default** — same intensity-calibration
  principle established for Dashboard now applied consistently: Holdings
  table, transaction list, Import CSV, AI panels, and every Settings form
  card stayed off the glow treatment on purpose, so users reading many
  numbers or filling a form aren't fighting a glowing border for
  attention.

## Compressed Specs Created
- `compressed/phase1-ai-confirm-and-chat-widget.md`
- `compressed/phase2-auth-theme.md`
- `compressed/phase2-landing-3d.md`
- `compressed/phase2-4page-3d-rollout.md`
