# UI Overhaul + Global Voice/Text AI Chatbot — Plan

**Status: Phase 1 COMPLETE (2026-08-18, browser-verified except real mic
input). Phase 2 scoped down to Landing/Login/Register only (2026-08-18),
per an explicit mid-session correction — every other page still uses the
original palette.** See `CLAUDE.md`'s "AI Auto-Confirm Toggle + Global
Voice/Text Chatbot" and "UI Overhaul Phase 2" entries, and
`checkpoint.md`'s Decisions section, for the full story. Extending the new
theme to more pages requires an explicit go-ahead — don't assume it
continues on its own.

> **Superseded (2026-08-18):** §1.2's floating chat widget — the CSS/SVG
> `HudOrb` visual and its interaction shell — is being replaced by a
> real-time WebGL 3D assistant. See
> `21_jarvis_3d_ai_assistant_plan.md`, also PLANNED/NOT STARTED. The
> AI-Actions/confirm/chat-endpoint infrastructure §1.1–1.2 wired up is
> unaffected and is exactly what the new plan reuses — only the visual and
> interaction layer changes.

## Why this exists
User request (verbatim, condensed): (1) a per-user toggle for whether AI Actions
require explicit confirmation or execute immediately; (2) a persistent, voice-and-text
AI chatbot layer reachable from anywhere in the app, with a glowing HUD-style presence
(reference: `AI_chatbot_glowing_HUD_interface_...gif` in the project root) that reacts
visually to the user's voice while listening; (3) a full UI overhaul to the
"Futuristic Glassmorphism" blue 3D-glass aesthetic specified in `Updated Design.md`
(project root), covering **both** light and dark mode, not dark-only as that source
doc specifies — "symmetry and consistency should remain intact... beautiful as hell."

## Feasibility verdict: $0 cost, confirmed
Every part of this is free:
- The chatbot reuses the **existing** `chatWithAdvisor` backend, the existing 5-item
  AI Actions allowlist, the existing 30/day quota, and the existing Gemini↔Groq
  fallback (Sprint 5/7) — **no new AI backend cost**.
- Voice input/output uses the browser's native **Web Speech API**
  (`SpeechRecognition` for speech-to-text, `speechSynthesis` for text-to-speech) —
  no server-side speech vendor, no cost. Caveat: on Chrome, `SpeechRecognition`
  sends audio to Google's servers for processing (free, but not offline/private);
  browser support is inconsistent outside Chrome (Safari has partial support,
  Firefox historically weak) — this needs a graceful typed-only fallback, not a
  hard requirement.
- The voice-reactive visual (the glow/waveform that pulses with the user's actual
  voice while listening) uses the browser's native **Web Audio API**
  (`AudioContext` + `AnalyserNode` reading the mic stream) — client-side only, no
  cost. This is new technical territory for this codebase (Web Audio API isn't used
  anywhere yet) but is well-established browser tech, not experimental.
- The theme overhaul is CSS/Tailwind-only. The app already has a 4-tier
  `backdrop-filter` glass system (`glass-ultrathin/thin/regular/thick` in
  `tokens.css`) and Recharts colors that read from CSS variables at runtime
  specifically so a theme swap doesn't require touching chart code — this is a
  real head start, not a from-scratch rebuild.

## Decisions locked in this conversation
1. Chatbot supports **both typed and voice input**, plus a live visual that reacts
   to the user's voice while actively listening (not just a static "listening..."
   state — the animation should visibly respond to mic input level/waveform).
2. The chatbot's action-taking stays scoped to the **5 existing AI Action types**
   (`add_transaction`, `adjust_budget_limit`, `create_goal`, `update_goal`,
   `delete_duplicate_transaction`) — no new action types this phase.
3. **Both light and dark mode** get the new theme treatment, not dark-only as
   `Updated Design.md` specifies — light mode rules are derived to match the same
   design DNA (see §3 below), not just inverted colors.

## Open assumption flagged for confirmation before Phase 1 starts
- **Spoken replies (text-to-speech) are proposed as included but off by default** —
  the user asked for "speech features" which could mean voice input only, or
  voice input + the assistant speaking back. Defaulting to silent-but-available
  (a mute/unmute toggle on the widget) avoids surprising anyone with unexpected
  audio, while still delivering the feature. Flag if this should default on instead,
  or be voice-input-only.
- **Whether the floating widget replaces the existing `/ai-advisor` page or
  supplements it** — proposed: the floating widget becomes the primary way to talk
  to the assistant from anywhere, and the existing `AIAdvisor.jsx` page becomes a
  full-screen view of the *same* conversation (shared state), rather than two
  separate, unsynced chat histories. Needs confirmation before Phase 1 build starts.

---

## Phase 1 — AI Confirm Toggle + Global Voice/Text Chatbot

### 1.1 Confirm-vs-auto-execute toggle
- `User.aiAutoConfirm` (boolean, default `false` — fail-safe: confirmation required
  unless the user explicitly opts out) — new field alongside the existing
  `aiProvider`/`selectedPeriod` preferences.
- `PUT /settings/profile` already accepts arbitrary known profile fields
  (`updateProfile`) — this is a one-line addition to that whitelist + validator,
  not new infrastructure.
- Frontend: a toggle on the existing Settings → AI tab (`SettingsAI.jsx`, built
  this session for provider selection — natural home for this setting too).
- Behavior change: when `aiAutoConfirm` is true, the chat flow calls
  `actionService.confirm()` immediately after `propose()` succeeds, instead of
  rendering `ActionConfirmCard`'s Confirm/Cancel buttons and waiting. The
  propose→confirm→undo audit trail (Sprint 7) is unchanged either way — undo
  still works within its 60s window even for auto-confirmed actions, so a
  mistaken auto-execute is still reversible.

### 1.2 Global floating voice/text chatbot
New `client/src/components/chat/` module (exact file breakdown to be finalized at
build time, not committed here since no code is being written yet):
- A persistent floating trigger (glowing HUD-style bubble, per the reference gif),
  mounted once in `AppLayout.jsx` so it survives page navigation — visible on every
  authenticated page, not just `/ai-advisor`.
- Expands into a chat panel reusing the **same** `POST /ai/chat` request shape and
  `ActionConfirmCard` component already built — no new backend endpoint needed for
  text input.
- **Voice input**: `SpeechRecognition` transcribes speech to text, which is then
  submitted through the exact same `POST /ai/chat` path as typed input — the
  backend never knows or cares whether a message originated from voice or
  keyboard. Falls back to typed-only when the browser doesn't support
  `SpeechRecognition` (feature-detected, not user-agent-sniffed).
- **Voice-reactive listening indicator**: while actively listening, a live
  `AnalyserNode` reading drives a glow/waveform animation that visibly pulses with
  the user's actual voice — not a generic "listening" spinner.
- **Voice output** (see the open assumption above): optional spoken reply via
  `speechSynthesis`, toggleable, default off.
- Styled fresh against the new dark-glass-HUD aesthetic from the start (no
  migration needed — this is brand-new UI) — see §3 for the token set both this
  widget and Phase 2 will share.

### 1.3 What does NOT change in Phase 1
- No new AI Action types.
- No change to the 30/day quota or the multi-provider fallback logic.
- No new backend routes beyond the one-field settings addition.
- No migration of the ~30 existing pages to the new theme — Phase 2's job.

---

## Phase 2 — Full Site Theme Migration (Blue 3D-Glass, Light + Dark)

### 2.1 Token proposal (starting point — refined once real screens are prototyped)
`Updated Design.md` only specifies a dark palette. The table below extends it to a
symmetric light palette carrying the same design DNA (edge-lit glass, blue glow,
floating depth) rather than a literal color inversion — a glow that reads as
luminous bloom on near-black reads as a garish highlighter on white, so light mode
translates "glow" into a crisper accent border + soft blue drop-shadow instead of a
blur-halo, while keeping the same hue family and the same glass/blur mechanism the
app already has.

| Token | Dark (from source spec) | Light (proposed, symmetric) |
|---|---|---|
| `--color-bg-base` | `#020814` (deep navy-black) | `#F4F8FF` (soft ice-blue white — not pure white, matches existing "no pure black/white" rule) |
| `--color-accent` | `#00F0FF` (full neon cyan — reads well on near-black) | `#0077B6`-ish deep electric blue (full-saturation cyan is too low-contrast/blinding on a light bg) |
| `--color-border-glow` (new token) | `rgba(0,240,255,0.5)` blur-halo | crisp `rgba(0,119,182,0.35)` border + soft `0 0 12px rgba(0,119,182,0.18)` shadow, not a blur-bloom |
| Glass fill | existing dark-mode glass tiers, tinted toward the new accent | existing light-mode glass tiers, same tint direction |
| Typography | Exo 2 (display + body + UI labels, per source spec) — proposed site-wide, both modes | same |
| Corner radius scale | 16/32/48px (source spec) | same, both modes |
| Motion | Spring physics (stiffness 120, damping 20), transform/opacity only | same, both modes |

This table is a proposal to seed the actual build, not a final locked spec — expect
adjustment once it's tested against real dashboard screens (dense tables, forms),
not just the landing-page-style surfaces the source theme was designed for.

### 2.2 Design intensity calibration (keeps it consistent AND readable)
Same design language everywhere (dark glass base, blue glow accents, Exo 2 type,
16px rounding, spring motion) — but the *intensity* is modulated by screen type,
not applied uniformly:
- **Full treatment** (glow borders, layered depth, entrance animation): Landing
  page, the new chatbot widget, empty states, modals, hero/summary cards (Net
  Worth, Health Score).
- **Toned down** (same tokens, lower glow opacity, no decorative motion): dense
  data surfaces — Expenses transaction table, Settings forms, Admin panel tables —
  where glow-everywhere would fight against scanability. This mirrors the existing
  design system's own Pillar 1 ("Clarity... chrome and decoration only acceptable
  when they make numbers easier to read and trust faster") — not a new principle,
  just applied to the new visual language.

### 2.3 Scope
Every page/component currently listed across this session's `CLAUDE.md` feature
log — roughly 30 pages, 100+ components — migrated from the current Apple-style
Liquid Glass tokens to the new blue-glow tokens. `16_ui_ux_design_system.md` §2.1's
color table gets rewritten as this phase's actual deliverable (the living spec, not
just this plan doc). Chart colors need no code change (already read from CSS vars
at runtime via `useChartColors()`) — only the CSS variable values change.

---

## Not yet decided (surface at the start of the actual build session)
- Final TTS-default-on/off call (see open assumption above).
- Whether `/ai-advisor` stays a separate full-screen page or is replaced entirely
  by the floating widget (see open assumption above).
- Exact glow-intensity values for the "toned down" dense-screen tier in §2.2 —
  proposed as a principle here, not as pixel-exact numbers yet.
- Whether Exo 2 replaces the current body/UI font everywhere, or only display/
  heading text — proposed as "everywhere" in §2.1 for consistency, worth a second
  look once it's actually tested at small sizes in a dense table.
