# FinanceAI — JARVIS 3D AI Assistant — Master Implementation Plan

**Status: PLANNED, NOT STARTED.** This is a specification document only, per
explicit instruction ("for now only make the md file for this"). No code has
been written for anything in this file. Requires an explicit go-ahead before
any implementation begins, per this project's established pattern.

## Why this exists / supersedes

This plan **replaces the visual and interaction layer** of the floating
chat widget built in Phase 1 of `20_ui_overhaul_and_voice_chatbot_plan.md`
(`client/src/components/chat/{ChatWidget,ChatPanel,HudOrb}.jsx` — the
"glowing blue circle" bottom-right assistant, currently live). The user's
own framing: *"this is the chatbot I told you to build over."* The
underlying AI infrastructure that widget already wired up — the `POST
/ai/chat` endpoint, the 5-action AI Actions propose/confirm/undo system,
the anonymized-context security boundary — is **not** being replaced; this
plan reuses it. What's being replaced is everything about *how the
assistant looks and is interacted with*: a CSS/SVG orb becomes a real-time
WebGL 3D presence with voice as a first-class input/output channel, a
formal state machine, and a full-screen immersive mode.

Before any implementation session starts, that session must first complete
the audit described in §1 below and confirm which exact files from Phase 1
are being replaced vs. extended — not duplicated.

---

## 0. Non-negotiable product requirement

The assistant must feel like an actual AI system living inside FinanceAI.

**Must NOT feel like:** a chatbot button, a normal chat popup, a CSS
animated circle, a GIF placed inside a circle, a static 3D model, a loading
animation, a generic futuristic UI template.

**Must feel like:** a persistent AI intelligence layer, a real-time 3D
visualization, a reactive system, a voice-controlled assistant, a
state-driven interface, an interactive financial copilot, a JARVIS-like
presence inside FinanceAI.

The reference video is the **primary visual inspiration**. The current
FinanceAI assistant (the Phase 1 blue circular widget) is the **current
implementation being replaced**, not merely polished.

---

## 1. Before writing code — audit the existing system

Do **not** immediately start coding. First inspect the existing project.

Read:
- `/CLAUDE.md`
- `/finance-dashboard/checkpoint.md`
- The existing AI integration spec (`server/services/ai.service.js`,
  `finance-dashboard/compressed/ai-integration.md`)
- The existing AI assistant/chat implementation (Phase 1's
  `client/src/components/chat/` module — `ChatWidget.jsx`, `ChatPanel.jsx`,
  `HudOrb.jsx`, `useSpeechRecognition.js`, `useVoiceLevel.js`,
  `useSpeechSynthesis.js`, `chatSound.js`)
- Existing frontend component structure (`client/src/components/`)
- Existing routing (`client/src/App.jsx`, `constants/routes.js`)
- Existing authentication/context system (`AuthContext.jsx`, `useAuth.js`)
- Existing API client (`client/src/api/client.js`)
- Existing React Query architecture (`queryKeys.js`, existing hooks)
- Existing design system (`16_ui_ux_design_system.md`,
  `20_ui_overhaul_and_voice_chatbot_plan.md`)
- Existing theme tokens (`client/src/styles/tokens.css`,
  `chatWidget.css`, `authTheme.css`)
- Existing FinanceAI AI service (`server/services/ai.service.js`)
- Existing AI action-agent implementation (`server/services/
  action.service.js`, `server/models/AuditLog.model.js`,
  `ACTION_TYPES` in `server/config/constants.js`)
- Existing notification/toast system, if any
- Existing settings/preferences related to AI (`User.aiProvider`,
  `User.aiAutoConfirm`, `SettingsAI.jsx`)
- Existing microphone/voice functionality (Phase 1's `useSpeechRecognition.js`
  / `useVoiceLevel.js` / `useSpeechSynthesis.js` — already built, real
  starting points, not to be duplicated)

Determine:
1. What component currently renders the assistant?
2. Where is its state stored?
3. How does it communicate with the AI backend?
4. How are messages sent?
5. Does voice input already exist?
6. Does text-to-speech already exist?
7. Does AI action/function calling already exist?
8. What FinanceAI actions are already available?
9. What can be reused?
10. What needs to be replaced?
11. What needs to be refactored rather than duplicated?

**Do not create a second competing AI assistant architecture.** Extend or
replace the existing assistant architecture cleanly.

---

## 2. Absolute visual target

Recreate the visual language of the supplied JARVIS/HUD reference extremely
closely. Do **not** simply place the reference GIF/video inside the
application, and do **not** use the video/GIF as the actual UI — the
visual must be generated in real time.

The target visual language contains:
- a central luminous AI core
- multiple concentric rings
- layered radial structures
- rotating orbital elements
- technical HUD markings
- radial indicators
- glowing cyan energy
- secondary orange/amber energy
- luminous particles
- depth
- volumetric-looking glow
- concentric mechanical/electronic geometry
- small technical data elements
- energy pulses
- animated scanning elements
- depth separation
- multiple independently animated layers
- subtle irregularity
- high-tech cinematic HUD appearance

The final result should look like an actual 3D computational core rather
than a flat illustration.

---

## 3. Real 3D is mandatory

Use actual WebGL/3D rendering.

**Preferred implementation direction:**
- Three.js
- React Three Fiber, if appropriate for the existing React architecture
- Drei where useful
- WebGL shaders
- Postprocessing/bloom where appropriate
- GPU-friendly particles
- Procedural geometry
- Custom shader materials where they materially improve the result

**Do not fake the 3D effect with:** CSS circles, SVG-only rings, static
PNGs, GIFs, video backgrounds, or dozens of DOM elements pretending to be
3D.

CSS can be used for surrounding HUD text and overlays, but the primary AI
core must be genuinely rendered in 3D/WebGL.

**The system must remain performant.** Use instancing where appropriate,
GPU particles where appropriate, efficient geometries, limited draw calls,
`requestAnimationFrame` through the rendering engine, transform/opacity-
based UI animation, device pixel ratio limits, and graceful degradation on
weaker devices. Do not sacrifice the rest of FinanceAI's performance for
the visual effect.

---

## 4. Two modes of existence

### Mode A — Floating assistant

Permanently available throughout authenticated FinanceAI. Appears as a
compact floating 3D AI core in the bottom-right area.

**This must not look like the existing blue ball.** It should be a
miniature version of the actual 3D JARVIS core, with:
- depth
- concentric 3D geometry
- glow
- subtle rotation
- particles
- energy
- state-reactive animation

It must remain visually integrated with the FinanceAI interface and must
not block important UI. It must respond to mouse movement, subtly react to
proximity/cursor, respond to state, respond to microphone input, respond
to speech amplitude, respond to AI processing, respond to tool execution,
respond to success/error, and have an obvious interactive affordance.

Clicking it opens the full JARVIS interface.

### Mode B — Full-screen JARVIS

Clicking the floating assistant opens a full-screen immersive AI interface
— not a normal chat modal. It should feel like entering the JARVIS control
interface. Use a full-viewport WebGL scene, a central 3D AI core, large
concentric orbital structures, technical HUD overlays, contextual financial
information, voice interaction, text interaction, microphone state, AI
response state, and action state.

The FinanceAI application remains conceptually underneath it. The user
must be able to exit via a close button, the Escape key, or an appropriate
gesture/touch interaction on mobile. Opening and closing must be smooth.

---

## 5. State machine — mandatory

The assistant must have an explicit, centralized state model — not
arbitrary booleans scattered across components.

**Required states:** `IDLE`, `AWAKENING`, `LISTENING`, `THINKING`,
`RESPONDING`, `ACTION`, `SUCCESS`, `ERROR`. Optional internal transitional
states are allowed. State transitions must be deterministic.

**Conversational flow:**
```
IDLE → (user activates) → AWAKENING → LISTENING → (user speaks) →
THINKING → (AI responds) → RESPONDING → (finished) → IDLE
```

**Action flow:**
```
LISTENING → THINKING → ACTION → SUCCESS → RESPONDING → IDLE
```

**Failure flow:**
```
THINKING → ERROR → RESPONDING → IDLE
```

---

## 6. Visual behavior for every state

Every state must have a distinct visual signature.

**IDLE** — slow breathing/pulsing, subtle rotation, low energy, small
particle movement, quiet cyan illumination, occasional subtle scanning, no
aggressive movement. The system should feel alive but dormant.

**AWAKENING** — central core rapidly brightens, rings synchronize, orbital
elements accelerate, energy travels through radial structures, particles
converge toward the core, HUD elements appear progressively. A transition
from dormant to active — JARVIS waking up.

**LISTENING** — reacts to microphone input in real time: central core
pulses with voice amplitude, rings expand/contract according to amplitude,
a waveform/radial visualization reacts to sound, particles react to audio
energy, energy intensity follows microphone input, a subtle rotating
scanner. Not merely a microphone icon — the entire 3D system communicates
"I am listening."

**THINKING** — one of the most important states; must visually communicate
computation, not a loading spinner. Use accelerated orbital motion,
rotating rings at different speeds, scanning arcs, particles traveling
around the core, data-like radial elements, a pulsing core, occasional
cyan/orange energy transfer, subtle HUD information, changing geometric
patterns. **Never use a conventional spinner as the primary thinking
animation.**

**RESPONDING** — the AI is speaking; the 3D core reacts to TTS audio
amplitude: core expands/contracts with speech, rings react to speech
intensity, energy pulses travel outward, particles respond subtly, HUD
becomes slightly more active, visual rhythm follows voice. The user should
be able to tell JARVIS is speaking without looking at the text.

**ACTION** — JARVIS is executing a FinanceAI action (change budget, create
goal, categorize transaction, analyze portfolio, manage watchlist, create a
plan, import/reconcile data, or another existing FinanceAI tool call).
Visual: high computational activity, focused central core, directional
energy movement, HUD data streams, action progress, tool name/status. No
fake progress percentage unless the operation actually provides progress.
Example HUD text:
```
JARVIS
EXECUTING

Update Food Budget
₹8,000 → ₹7,000
```

**SUCCESS** — after successful tool execution: energy resolves outward,
core stabilizes, a brief positive visual confirmation, rings synchronize.
Obvious but not childish. Returns to `RESPONDING` or `IDLE`.

**ERROR** — visual destabilization, a red/error accent used sparingly, a
brief glitch/scan interruption, a clear error state, no excessive
flashing, the failure explained through text/voice. Returns safely to
`IDLE` or `RESPONDING`.

---

## 7. Cyan + orange visual language

The reference uses a strong cyan/blue and orange/amber visual
relationship — preserve it.

- **Primary:** cyan / electric blue
- **Secondary:** orange / amber energy, used **strategically**, never
  turning the entire interface orange, never generic neon rainbow colors

The visual identity stays **dark + cyan + controlled orange**, and must
remain compatible with the existing FinanceAI design system.

---

## 8. 3D core architecture

Build the visual from independent layers — not one giant component.

```
JarvisScene
│
├── Core
│   ├── InnerCore
│   ├── EnergyCore
│   └── CoreGlow
│
├── OrbitalSystem
│   ├── InnerRing
│   ├── MiddleRing
│   ├── OuterRing
│   ├── OrbitalParticles
│   └── ScannerArcs
│
├── HUDGeometry
│   ├── RadialTicks
│   ├── DataMarkers
│   ├── DirectionIndicators
│   └── TechnicalElements
│
├── ParticleSystem
│
├── EnergySystem
│
└── PostProcessing
    ├── Bloom
    ├── Glow
    └── subtle effects
```

---

## 9. Camera and depth

The full-screen experience must have actual spatial depth: a perspective
camera, subtle camera movement, parallax, depth-separated layers,
carefully controlled rotation, and a subtle mouse-based camera influence.
Mouse movement should create a small parallax effect — not make the entire
interface spin aggressively based on the cursor. The effect should feel
sophisticated.

---

## 10. Mouse / pointer reactivity

The visual must react to pointer movement: subtle camera parallax, core
orientation response, nearby particles shifting, orbital elements subtly
reacting, hover increasing energy, pointer proximity slightly increasing
activity. Avoid gimmicky cursor-following behavior — the assistant should
feel **aware of** the user's presence, not attached to the mouse.

---

## 11. Voice input

Voice interaction is mandatory. Architecture should separate:

```
VoiceInput → SpeechToText → AssistantOrchestrator → AI → Response
→ TextToSpeech → VisualAudioReactiveEngine
```

The microphone must have permission handling, a denied state, an
unavailable state, a listening state, stop/cancel, and error handling. The
assistant must not assume microphone access exists.

---

## 12. Voice output

JARVIS must speak responses aloud.

**Critical voice requirement:** the user supplied a reference video
containing the desired JARVIS voice and wants the assistant's voice
profile to match it as closely as technically possible. Do **not**
substitute a generic male/female voice, and do **not** claim a voice is an
exact match unless it has actually been evaluated against the reference
audio.

**If the reference video's audio is not available to the implementing
session**, that session must stop and explicitly report:

> "Voice reference audio is unavailable to me. Please provide the original
> video/audio file or an extracted voice sample before I implement the
> final voice profile."

Do not invent a voice profile. (Note: this same limitation was already hit
once this session — the Phase 1 chatbot's reference video's audio track
could not be read by any available tool, only a single visual frame was
inspectable. The same constraint likely applies here unless the
implementing session has a different toolset available.)

The implementation must isolate TTS behind a provider adapter so the voice
provider can be replaced later without rewriting JARVIS:

```
voice/
├── speechInput
├── speechOutput
├── voiceProvider
├── audioAnalyzer
└── voiceProfile
```

The visual engine must receive real-time audio amplitude/frequency
information from the TTS output where technically possible — this audio
data drives the `RESPONDING` animation.

---

## 13. Do not fake voice synchronization

Do not simply animate the core continuously while JARVIS speaks — the
animation should respond to actual speech audio, where possible:

```
TTS audio → AudioContext → AnalyserNode → frequency/amplitude data
→ JARVIS visual parameters
```

Visual parameters can include core intensity, ring scale, particle energy,
bloom intensity, radial pulse, and orbital velocity. The result should
look synchronized with the voice.

---

## 14. Chat / text interaction

Voice is primary, but text input must remain available. Full-screen JARVIS
should support microphone input, text input, conversation history,
suggested prompts, cancel generation, stop speaking, and retry response.

The visual remains the primary interface — do not turn the full-screen
experience into a conventional ChatGPT clone. The conversation UI should
stay visually subordinate to the 3D JARVIS core.

---

## 15. FinanceAI context

JARVIS must be deeply integrated with FinanceAI and understand the current
page/context. Examples:
- Dashboard: *"Why did my savings decrease?"*
- Portfolio: *"Why is my portfolio underperforming NIFTY?"*
- Expenses: *"Where am I overspending?"*
- Goals: *"Am I on track for my car goal?"*
- Trading: *"Explain this signal."*

Use the existing FinanceAI context architecture. **Respect the existing
security requirement: never send raw financial data to an external AI
model when the existing architecture prohibits it.** Use structured/
anonymized financial summaries exactly as already specified elsewhere in
this codebase (`server/services/ai.service.js`'s anonymization pattern,
`compressed/ai-integration.md`).

---

## 16. Level 3 AI action agent

Implement up to Level 3 only. JARVIS reasons over FinanceAI data and
executes FinanceAI actions — it is **not** a general computer-use agent.

**Must not:** control the user's operating system, control arbitrary
websites, execute arbitrary shell commands, access arbitrary files,
control unrelated applications, or perform unrestricted browser
automation.

Scope is strictly FinanceAI. Valid JARVIS actions: analyze portfolio,
analyze expenses, create financial goal, update budget, categorize
transaction, explain transaction, manage watchlist, create a financial
plan, summarize financial health, generate a savings plan, navigate to
FinanceAI pages, trigger existing FinanceAI workflows — i.e., the existing
`ACTION_TYPES` allow-list in `server/config/constants.js` plus read-only
analysis calls, not a new unbounded tool surface.

---

## 17. Action confirmation

Follow the existing FinanceAI AI Action Agent security model (Sprint 7,
`action.service.js`'s propose → confirm → undo cycle). JARVIS must
distinguish **read actions** (can generally execute immediately) from
**write/destructive actions** (require explicit confirmation) — exactly the
distinction the existing `aiAutoConfirm` toggle from Phase 1 already
governs; JARVIS is a new front-end onto that same decision, not a new
policy.

Example:
> **User:** "Set my food budget to ₹7,000."
> **JARVIS:** "I can change your Food budget from ₹8,000 to ₹7,000.
> Confirm?" **[Cancel] [Confirm]**

Only after confirmation: `ACTION` state → execute → `SUCCESS`. Never
silently modify financial data.

---

## 18. JARVIS response style

JARVIS should sound concise, intelligent, calm, analytical, confident,
professional. Avoid excessive enthusiasm, emojis, marketing language,
generic AI clichés, or unnecessarily long responses.

Example:
> **User:** "How am I doing financially?"
> **JARVIS:** "Your financial health score is 78. Your savings rate is
> strong at 42%, and your emergency fund covers 5.1 months. The main
> weakness is portfolio concentration — financial services represent 37%
> of your equity exposure. I recommend reviewing that concentration before
> increasing your equity allocation."

---

## 19. Full-screen HUD information

The full-screen interface can display contextual information around the
core — purposeful only, never overcrowded, never fake technical numbers
added merely to look futuristic. Example layout:

- **Top:** `JARVIS` / `FINANCEAI INTELLIGENCE SYSTEM` / `ONLINE`
- **Side HUD:** `CURRENT CONTEXT` (e.g. Dashboard) / `FINANCIAL STATE` —
  Net Worth ₹12.84L, Portfolio ₹8.21L, Savings Rate 42.3%
- **Bottom:** current state label (`LISTENING` / `THINKING` /
  `RESPONDING`)

---

## 20. Floating mode details

The floating version must be a **simplified version of the same actual 3D
scene** — not a separate fake orb. Same visual engine, with reduced
geometry, reduced particle count, a smaller render target, simplified HUD,
the same state machine, the same voice reactivity, the same core identity.

Floating JARVIS per state: `IDLE` → subtle animation; `LISTENING` →
brighter + audio reactive; `THINKING` → increased orbital activity;
`RESPONDING` → audio reactive; `ACTION` → focused/high-energy state;
`SUCCESS` → brief confirmation; `ERROR` → controlled error state.

---

## 21. Responsive design

Desktop is the primary experience, but it must work at 1440px+, 1280px,
1024px, 768px, 390px, and 375px. On mobile: reduce geometry, reduce
particle count, reduce bloom, reduce HUD text, maintain the core visual
identity, preserve voice interaction, preserve fullscreen mode. No
horizontal overflow.

---

## 22. Performance requirements

This is a finance application — the JARVIS engine must not destroy
application performance.

- Pause/reduce rendering when not visible (`IntersectionObserver` or
  equivalent where appropriate)
- Reduce quality on low-power devices
- Cap pixel ratio
- Avoid unnecessary React re-renders
- Keep WebGL scene state outside normal React rendering where appropriate
- Avoid creating/destroying geometries every frame
- Dispose resources correctly — no memory leaks, no runaway animation
  loops, no unnecessary DOM animation, no layout thrashing

Consider a performance mode: `HIGH` / `MEDIUM` / `LOW`. The user should
never lose access to FinanceAI functionality because the visual engine is
expensive.

---

## 23. Accessibility

The 3D interface is decorative/interactive, not the only way to use the
assistant. Provide keyboard activation, keyboard close, accessible
controls, visible focus states, reduced-motion support, a text alternative
for assistant state, a text chat fallback, a microphone fallback, and never
convey information only through color.

Respect `prefers-reduced-motion`: reduce rotation, reduce particles,
reduce camera movement, reduce bloom pulses, while maintaining
functionality.

---

## 24. Design system compatibility

Read and follow `finance-dashboard/16_ui_ux_design_system.md` and
`Updated Design.md` (repo root). The JARVIS visual should coexist with
FinanceAI's dark glass design.

- **Primary:** `#020814`, `#FFFFFF`, `#00F0FF`
- **Secondary:** controlled orange/amber energy

Use the existing design tokens where applicable — including the scoped
theme pattern already established by `authTheme.css` (Phase 2) and
`chatWidget.css` (Phase 1), which this plan should follow rather than
inventing a fourth parallel token scheme. Do not make the JARVIS UI
visually disconnected from FinanceAI.

---

## 25. Do not use these shortcuts

Forbidden as the primary implementation: GIF, MP4/video as background,
static PNG as assistant, a single SVG pretending to be 3D, CSS-only fake
3D, a static 3D screenshot, a looping animation unrelated to assistant
state, a generic chatbot modal, a generic microphone animation, a stock
"AI orb" component, random particles without state connection.

The reference media is a **design reference**, not an implementation
asset.

---

## 26. Do not modify unrelated FinanceAI features

Must not break: authentication, dashboard, portfolio, stock detail,
expenses, budgets, trading, watchlist, settings, PWA, the existing API
architecture, the existing AI security boundary, or existing tests. Before
modifying shared code, understand its existing dependencies.

---

## 27. Architecture

Illustrative structure (adapt filenames to this project's established
conventions rather than following these literally):

```
client/src/
  components/jarvis/
    JarvisAssistant.jsx
    JarvisFloating.jsx
    JarvisFullscreen.jsx
    JarvisScene.jsx
    JarvisCore.jsx
    JarvisOrbitalSystem.jsx
    JarvisParticles.jsx
    JarvisHUD.jsx
    JarvisStateIndicator.jsx
    JarvisControls.jsx

  hooks/
    useJarvisState.js
    useJarvisVoice.js
    useJarvisAudioReactive.js
    useJarvisInteraction.js

  services/jarvis/
    jarvisOrchestrator.js
    jarvisVoice.service.js
    jarvisAudio.service.js
    jarvisAction.service.js

  api/
    jarvis.api.js
```

The important requirement is separation of concerns: Visual / State /
Voice / Audio analysis / AI orchestration / FinanceAI actions / UI.

---

## 28. Testing

Test every state at minimum: `IDLE`, `AWAKENING`, `LISTENING`, `THINKING`,
`RESPONDING`, `ACTION`, `SUCCESS`, `ERROR`.

Also test: opening the floating assistant, entering fullscreen, closing
fullscreen, microphone permission granted, microphone denied, microphone
unavailable, voice transcription, AI response, TTS response, audio
visualization, action confirmation, action execution, action failure,
returning to idle, the Escape key, mobile behavior, reduced motion, and
low-performance mode.

**No state should leave the assistant permanently stuck.**

---

## 29. Development process

1. Audit the current implementation (§1).
2. Identify reusable code.
3. Identify code that must be removed.
4. Identify dependencies.
5. Create an implementation plan.
6. Identify any genuinely blocking questions.
7. Confirm architecture.
8. Then implement.

Do not rewrite the entire FinanceAI application. Do not create duplicate AI
services, duplicate API clients, a second authentication mechanism, or a
second AI action system when one already exists.

---

## 30. Visual iteration process

After the first implementation: run the application, inspect floating
mode, inspect fullscreen mode, test every state, compare visually against
the supplied reference, identify the largest visual discrepancies, fix
them, repeat. **Do not declare success merely because the code compiles.**
The final result must visually communicate "JARVIS," not "animated
chatbot."

---

## 31. Success criteria

- [ ] Real WebGL/3D rendering
- [ ] Floating JARVIS exists globally in FinanceAI
- [ ] Floating JARVIS is not a static orb
- [ ] Clicking it opens fullscreen JARVIS
- [ ] Fullscreen mode has a real 3D central core
- [ ] Multiple concentric orbital layers
- [ ] Cyan + controlled orange energy
- [ ] Technical HUD elements
- [ ] Particles
- [ ] Depth/parallax
- [ ] Mouse reactivity
- [ ] Voice input
- [ ] Voice output
- [ ] Audio-reactive listening state
- [ ] Audio-reactive speaking state
- [ ] Explicit state machine (IDLE / AWAKENING / LISTENING / THINKING /
      RESPONDING / ACTION / SUCCESS / ERROR)
- [ ] FinanceAI context awareness
- [ ] FinanceAI-only action tools
- [ ] Confirmation before write/destructive actions
- [ ] Existing AI security boundaries preserved
- [ ] Mobile fallback
- [ ] Reduced-motion support
- [ ] Performance safeguards
- [ ] No GIF/video used as the implementation
- [ ] No static fake 3D
- [ ] No generic chatbot modal
- [ ] Existing FinanceAI functionality remains intact

---

## 32. Voice reference — important blocker

The user specifically wants the voice profile from the supplied JARVIS
reference video. Do not substitute a generic voice.

If the reference video's audio is available to the implementing session,
inspect/analyze it and document: apparent voice characteristics, gender
presentation, approximate age character, pitch, resonance, speaking rate,
articulation, accent, tone, emotional neutrality, cadence, vocal
processing, reverb, compression, EQ characteristics — then determine the
technically feasible way to reproduce that voice.

**If the actual audio track is not available, do not pretend it can be
reproduced.** Report the exact missing input:

> "Reference voice audio is unavailable. Please provide the original
> video/audio file or a clean voice sample."

The voice implementation must use an adapter so the voice provider can be
replaced later — do not hard-code the voice provider into the application.

---

## 33. Final development report (required at implementation completion)

1. What existing assistant code was replaced.
2. What was reused.
3. New components.
4. New services.
5. New dependencies.
6. 3D rendering architecture.
7. State machine architecture.
8. Voice architecture.
9. Audio-reactivity architecture.
10. FinanceAI integration.
11. Action-agent integration.
12. Security considerations.
13. Performance optimizations.
14. Tests executed.
15. Known limitations.
16. Exact remaining work for voice cloning if reference audio was
    unavailable.

**Do not claim "exact voice match" unless it was actually validated.**

---

## Final instruction

The current blue orb is **not** the target. The target is a persistent,
real-time, three-dimensional JARVIS intelligence interface embedded into
FinanceAI:

**REAL-TIME 3D AI CORE + HUD + VOICE + AUDIO REACTIVITY + STATE MACHINE +
FINANCEAI CONTEXT + FINANCEAI ACTIONS**

not: **CHATBOT + BLUE CIRCLE.**

An implementation session must start by auditing the existing
implementation (§1) and producing the architecture/implementation plan
before beginning the visual implementation.
