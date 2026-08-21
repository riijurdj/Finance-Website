# Agent Workflow — FinanceAI
> How goals become working, tested, secure code through autonomous agents.

---

## Master Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          USER STATES A GOAL                                 │
│              "Build the expense tracker" / "Fix the login bug"              │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SESSION INIT (always)                               │
│                                                                             │
│    READ: CLAUDE.md              READ: checkpoint.md                         │
│    (stack, rules, patterns)     (current state, what's done, what's next)   │
│                                                                             │
│    Cost: ~200 tokens total — done before any agent runs                     │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │    Is this a bug fix     │
                    │    or scoped direct      │
                    │    task? (< 10 lines)    │
                    └────────────┬────────────┘
                          YES ───┤─── NO
                          │      │
                          ▼      ▼
                   DIRECT     PLANNER
                   EXECUTE    AGENT ──────────────────────────────────────────┐
                   (skip      (mandatory)                                     │
                   pipeline)                                                  │
                                                                              │
                                                                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          1. PLANNER AGENT                                   │
│                                                                             │
│  INPUT:  Goal statement from user                                           │
│  READS:  requirements (01) + pages spec (02) + checkpoint.md                │
│                                                                             │
│  ACTIONS:                                                                   │
│    → Map goal to FR codes in requirements doc                               │
│    → Identify what already exists vs what needs building                    │
│    → Find gaps: unclear specs, missing decisions, ambiguous UI              │
│    → Ask ONLY blocking questions (with "my default if you skip" for each)  │
│    → Receive answers → output confirmed plan                                │
│                                                                             │
│  OUTPUT: Confirmed plan { scope, dependencies, sequence, session count }   │
│  SKILL:  None (reads specs directly — too context-specific for a skill)    │
│  BLOCKS: Nothing starts until plan is confirmed                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼ Plan confirmed
┌─────────────────────────────────────────────────────────────────────────────┐
│                       2. ARCHITECT CHECK                                    │
│                                                                             │
│  INPUT:  Confirmed plan from Planner                                        │
│  READS:  HLD (10) if new component/layer | LLD (11) for pattern selection  │
│          architect_decisions (15) for any of the 12 decided questions       │
│                                                                             │
│  CHECKS:                                                                    │
│    → Does plan violate any layer rule from CLAUDE.md?                       │
│    → Does plan create a new pattern or follow existing ones?                │
│    → Does it add complexity that conflicts with simplicity principle?        │
│    → Does it align with "addition not modification" rule?                   │
│                                                                             │
│  OUTPUT: Green light OR revised plan with architectural correction          │
│  COST:   ~0 tokens if plan is clean, ~100 tokens if correction needed       │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼ Architecture approved
┌─────────────────────────────────────────────────────────────────────────────┐
│                    3. DEPENDENCY CHECK                                      │
│                                                                             │
│  Verify all required pieces exist before building:                          │
│    → BaseRepository.js exists?                                              │
│    → Required model(s) exist?                                               │
│    → Required services exist (e.g., geminiService for AI features)?         │
│    → Required adapters exist (e.g., zerodha.adapter for broker features)?  │
│    → EventBus registered for events this feature will emit?                 │
│                                                                             │
│  If missing dependency: build it first (mini-pipeline for the dep)         │
│  If dep is complex: flag it, create stub, continue with current feature    │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                      ┌──────────┴──────────┐
                      ▼                     ▼
          ┌───────────────────┐  ┌───────────────────────┐
          │  4. BACKEND AGENT │  │  (Run after backend    │
          │                   │  │   is complete)         │
          └────────┬──────────┘  └───────────────────────┘
                   │
```

---

## 4. Backend Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          BACKEND AGENT                                      │
│                                                                             │
│  READS:  architecture doc (03) for schema + API contract                   │
│          LLD (11) for repository/service/adapter patterns                   │
│          coding_rules (12) for non-negotiable rules                         │
│          compressed spec if available: finance-dashboard/compressed/[f].md  │
│                                                                             │
│  BUILD SEQUENCE (strict order):                                             │
│                                                                             │
│    ┌─ STEP 1: Model ──────────────────────────────────────────────────┐     │
│    │  File: /server/models/[Feature].model.js                         │     │
│    │  Rules: Schema + indexes ONLY. No methods. No middleware.        │     │
│    │  Must have: userId index, timestamps, all enums as Object.freeze │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 2: Repository ─────────────────────────────────────────────┐     │
│    │  File: /server/repositories/[feature].repository.js             │     │
│    │  Extends: BaseRepository                                         │     │
│    │  Rules: .lean() on all reads. userId in every query.            │     │
│    │  Exports: singleton (new FeatureRepository())                   │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 3: Service ────────────────────────────────────────────────┐     │
│    │  File: /server/services/[feature].service.js                    │     │
│    │  Rules: No req/res. No direct DB calls. Guard clauses.          │     │
│    │  Emits: events via eventBus for side effects                    │     │
│    │  Skill: none — too feature-specific                             │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 4: Validator ──────────────────────────────────────────────┐     │
│    │  File: /server/validators/[feature].validator.js                │     │
│    │  Rules: express-validator. Typed errors. Whitelist, not blacklist│     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 5: Controller ─────────────────────────────────────────────┐     │
│    │  File: /server/controllers/[feature].controller.js              │     │
│    │  Rules: 3 lines max per handler. next(err) for all errors.      │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 6: Route ──────────────────────────────────────────────────┐     │
│    │  File: /server/routes/v1/[feature].routes.js                    │     │
│    │  Pattern: [validators], auth, validate, controller               │     │
│    │  Add to: /server/routes/v1/index.js                             │     │
│    │  Skill: USE finance-route skill                                  │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│  OUTPUT: 6 files, all wired up, all following CLAUDE.md conventions        │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
```

---

## 5. Security Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          SECURITY AGENT                                     │
│                                                                             │
│  TRIGGER: Runs after EVERY backend build. No exceptions.                   │
│  READS:   security_practices.md (14) — VAPT checklist                      │
│  SKILL:   security-check                                                    │
│                                                                             │
│  CHECKLIST EXECUTION:                                                       │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ HIGH SEVERITY (block — fix before moving on)                        │   │
│  │                                                                      │   │
│  │  □ Every route has auth middleware?                                  │   │
│  │  □ Every repository query has userId filter?                         │   │
│  │  □ Raw financial data going to Gemini? (must be anonymized)          │   │
│  │  □ Any broker/Gmail token stored without encryption?                 │   │
│  │  □ Any secret hardcoded?                                             │   │
│  │  □ Any POST/PUT missing input validation?                            │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ MEDIUM SEVERITY (fix before next agent)                             │   │
│  │                                                                      │   │
│  │  □ Async functions missing try/catch?                                │   │
│  │  □ console.log present?                                              │   │
│  │  □ Magic strings instead of constants?                               │   │
│  │  □ Error responses leaking stack traces?                             │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  OUTPUT FORMAT:                                                             │
│  File | Line | Issue | Severity | Fix (one line)                           │
│                                                                             │
│  DECISION: Fix all HIGH now. Fix MEDIUM now. Note LOW in checkpoint.        │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼ Security cleared
```

---

## 6. Frontend Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND AGENT                                      │
│                                                                             │
│  READS:  pages spec (02) for the target page/component                     │
│          LLD (11) for React Query patterns, Redux usage                     │
│          architect_decisions (15) for error UX taxonomy                     │
│          existing components as pattern reference                            │
│                                                                             │
│  BUILD SEQUENCE:                                                            │
│                                                                             │
│    ┌─ STEP 1: API Module ─────────────────────────────────────────────┐     │
│    │  File: /client/src/api/[feature].api.js                         │     │
│    │  Rules: use axios client from client.js. Return data.data.       │     │
│    │  All function names match backend route semantics                 │     │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 2: Custom Hook ───────────────────────────────────────────┐      │
│    │  File: /client/src/hooks/use[Feature].js                        │      │
│    │  Rules: React Query for server state. Correct staleTime.        │      │
│    │  Market-hours polling: use isMarketOpen() for refetchInterval   │      │
│    │  Error handling → onError → correct treatment from error taxonomy│      │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 3: Components ────────────────────────────────────────────┐      │
│    │  Skill: USE finance-component for each component                 │      │
│    │  Each component: loading skeleton + error state + empty state   │      │
│    │  formatINR() for all ₹ values — ZERO exceptions                 │      │
│    │  formatIST() for all date display — ZERO exceptions             │      │
│    │  Tailwind only. No inline styles.                                │      │
│    └──────────────────────────────────────────────────────────────────┘     │
│           ↓                                                                 │
│    ┌─ STEP 4: Page ──────────────────────────────────────────────────┐      │
│    │  File: /client/src/pages/[Feature]/index.jsx                    │      │
│    │  Rules: lazy loaded. Wrapped in ErrorBoundary.                  │      │
│    │  Layout only — child components own their data fetching         │      │
│    │  Register in router if new route                                 │      │
│    └──────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│  FRONTEND SELF-CHECK before handing off to Review Agent:                   │
│    □ formatINR() used everywhere money is displayed?                        │
│    □ formatIST() used everywhere date is displayed?                         │
│    □ ROUTES.X constants used (no hardcoded '/expenses')?                   │
│    □ QUERY_KEYS.X used in useQuery (no hardcoded strings)?                 │
│    □ Polling stops after market hours for stock data?                       │
│    □ Mobile layout works at 375px?                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
```

---

## 7. Review Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           REVIEW AGENT                                      │
│                                                                             │
│  READS:  coding_rules.md (12), best_practices.md (13)                      │
│  CHECKS: All files created/modified in this session                         │
│                                                                             │
│  VIOLATION DETECTION:                                                       │
│                                                                             │
│  Layer violations (always fix):                                             │
│    → Service has req/res parameters              → move to controller       │
│    → Controller queries DB                       → must go via service      │
│    → Repository has if/else business logic       → move to service          │
│    → Route handler has more than 3 lines         → extract to controller    │
│                                                                             │
│  Code quality (fix if caught):                                              │
│    → Function > ~20 lines                        → break into smaller fns  │
│    → Nested if/else > 2 levels                   → use guard clauses        │
│    → Same 4+ lines repeated                      → extract to utility       │
│    → Abbreviation in variable name               → use full words           │
│    → Raw Error thrown                            → use typed AppError        │
│                                                                             │
│  Output: list of violations + applied fixes                                 │
│  Rule: Review agent FIXES issues, doesn't just report them                 │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
```

---

## 8. Test Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           TEST AGENT                                        │
│                                                                             │
│  WRITES: Tests in priority order (stop when time-boxed)                    │
│                                                                             │
│  Priority 1 — Service unit tests                                            │
│    File: /server/__tests__/[feature].service.test.js                        │
│    Pattern: describe → happy path → error cases → security cases            │
│    Mocks: inject via constructor, never jest.mock() at module level         │
│    Must cover:                                                               │
│      → Happy path (returns correct data)                                    │
│      → Missing required field (throws ValidationError)                      │
│      → Wrong userId (returns null or throws NotFoundError)                  │
│      → External API failure (graceful error, not crash)                     │
│      → Security case (e.g., AI receives only anonymized data)               │
│                                                                             │
│  Priority 2 — Route integration tests                                       │
│    File: /server/__tests__/[feature].routes.test.js                         │
│    Uses: supertest against real Express app                                 │
│    Must cover:                                                               │
│      → 401 without auth token                                               │
│      → 400 with invalid input                                               │
│      → 201/200 success with valid input                                     │
│      → 403 for another user's resource (IDOR test)                          │
│                                                                             │
│  Priority 3 — Utility tests (formatINR, isMarketOpen, etc.)               │
│    File: /server/__tests__/[util].test.js or /client/src/__tests__/        │
│                                                                             │
│  Coverage target: 70% lines on services, 60% on routes                     │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
```

---

## 9. Checkpoint Agent — Detailed Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CHECKPOINT AGENT                                     │
│                                                                             │
│  RUNS: At the end of every session — no exceptions                         │
│  SKILL: checkpoint-update                                                   │
│                                                                             │
│  WRITES: /finance-dashboard/checkpoint.md (overwrites)                     │
│  CREATES: /finance-dashboard/compressed/[feature].md if new module built   │
│                                                                             │
│  Compressed spec format (< 80 tokens):                                     │
│  ─────────────────────────────────────                                      │
│  # compressed/[feature].md                                                  │
│  Routes: [method+path list, 1 line]                                         │
│  Model: [model file]                                                        │
│  Pattern: [which existing file it mirrors]                                  │
│  Auth: [all/none/specific]                                                  │
│  AI: [Gemini used? what for?]                                               │
│  Events: [what events emitted]                                              │
│  ─────────────────────────────────────                                      │
│                                                                             │
│  UPDATES CLAUDE.md: Add new feature entry at bottom                        │
│  ## [Feature] — Added [Date IST]                                           │
│  Files: [list] | Flag: [name] | Pattern: [ref file]                        │
└─────────────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SESSION COMPLETE                                    │
│                                                                             │
│  Report to user:                                                            │
│    ✓ Files created: [count] | Modified: [count]                            │
│    ✓ Tests written: [count] | Coverage: [estimate]%                        │
│    ✓ Security issues found: [count] | Fixed: [count]                       │
│    ✓ Review violations fixed: [count]                                       │
│    → Next session: [exact task, one line]                                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Skills Reference Map

```
Skills are invoked BY agents. Each agent knows which skill to use.

AGENT                    SKILL USED              WHEN
─────────────────────────────────────────────────────────────────────────────
Backend Agent            finance-route           Creating any route module
Frontend Agent           finance-component       Creating any React component
Security Agent           security-check          After every backend build
Checkpoint Agent         checkpoint-update       End of every session
Any Agent                [new skill]             Second time same pattern appears
─────────────────────────────────────────────────────────────────────────────

Skills live in: .claude/skills/[skill-name]/SKILL.md (real Claude Code skills — see
`finance-code-review`, `full-feature-builder`, `performance-audit` in .claude/agents/
for the three "Level 5" autonomous agents from 04_claude_build_strategy.md).
Rule: reference project files (CLAUDE.md, finance-dashboard/*.md); never duplicate
their content inside a skill file — skills say WHERE to look and WHAT rules apply, not
a restatement of the spec.
```

---

## Planner Agent — Question Framework

```
The Planner asks questions in exactly this format:

Q[n]: [The question — specific, not vague]
Why it matters: [What breaks or becomes wrong if we assume incorrectly]
My default if you skip: [Exactly what the agent will do without an answer]

─────────────────────────────────────────────────────────────────────────────
GOOD QUESTIONS (blocking, specific, have clear implications):

Q1: The spec says "show portfolio P&L" — should this be simple P&L 
    (current - invested) or XIRR (time-adjusted return)?
    Why it matters: XIRR requires transaction dates and is complex to calculate
    My default if you skip: Simple P&L — add XIRR as stretch goal

Q2: Gmail auto-import runs every 30 min via n8n. If n8n is down, should 
    a cron backup run at the same interval or at a longer interval?
    Why it matters: duplicate transactions if both run simultaneously
    My default if you skip: Cron backup every 2 hours — long enough to avoid overlap

─────────────────────────────────────────────────────────────────────────────
BAD QUESTIONS (never ask these — decide yourself):

✗ "Should I use async/await?" → Always, per CLAUDE.md
✗ "Which file should the service go in?" → CLAUDE.md has the structure
✗ "Should I add error handling?" → Always, per coding rules
✗ "What naming convention?" → CLAUDE.md has conventions
✗ "Should I add indexes?" → Always, per LLD
─────────────────────────────────────────────────────────────────────────────
```

---

## Complete Pipeline — Timing Reference

```
For a FULL feature (e.g., "Build expense tracker — backend + frontend"):

AGENT              APPROX TIME     TOKEN COST    SESSIONS
─────────────────────────────────────────────────────────────────────────
Session Init       30 sec          200           —
Planner Agent      5 min           400-800       Part of Session 1
Architect Check    2 min           100-200       Part of Session 1
Dependency Check   2 min           50-100        Part of Session 1
Backend Agent      30-45 min       2000-4000     Session 1
Security Agent     5 min           500-800       Session 1
Frontend Agent     30-45 min       2000-4000     Session 2
Review Agent       5-10 min        500-1000      Session 2
Test Agent         15-20 min       1000-2000     Session 2
Checkpoint Agent   3 min           200-300       Session 2
─────────────────────────────────────────────────────────────────────────
TOTAL              ~2 hrs          ~8000-12000   2 sessions (1-2 hrs each)

Rule: Never mix backend + frontend in one session — context gets polluted.
Rule: Each session ends with Checkpoint Agent — never skip it.
```

---

## Blockers & Escalation

```
BLOCKER TYPE              AGENT HANDLES IT BY:
─────────────────────────────────────────────────────────────────────────
Missing spec detail       Planner Agent asks targeted question
Architectural conflict    Architect Check reads decisions doc (15)
Missing dependency        Dependency Check builds stub + notes in checkpoint
External API down         Backend Agent builds with mock + TODO comment
Ambiguous error case      Apply simplest secure default + ASSUMPTION: comment
Tests failing             Test Agent debugs — does NOT move to next feature
Security HIGH issue       Security Agent fixes before ANY other agent runs
─────────────────────────────────────────────────────────────────────────

Golden Rule: A blocker stops the current agent.
             It does NOT stop the session.
             Document → default → continue.
```

---

## Agent Invocation — What to Say to Start

```
To trigger the FULL autonomous pipeline for a feature:

  "Build [feature name]"
  OR
  "Build [feature name] — backend only"
  OR
  "Build [feature name] — frontend only, backend already done"

To trigger a DIRECT task (no planner, no pipeline):

  "Fix: [file path] line [N] — [exact error description]"
  "Add field [name] to [model file]"
  "Write tests for [service file]"
  "Run security-check on [file list]"

To resume after questions are answered:

  "Confirmed: [answers to questions]. Proceed."

To run a specific agent manually:

  "Run Security Agent on files created today"
  "Run Planner Agent for [goal]"
  "Run Checkpoint Agent"
```
