---
name: checkpoint-update
description: Use at the end of every FinanceAI session that touched code (not for pure Q&A sessions). Writes a structured checkpoint.md entry so the next session has full context without re-reading the whole codebase.
---

# checkpoint-update

Overwrite `finance-dashboard/checkpoint.md` with a structured summary of this session,
following the exact section order below (see the file's current content for the format
this session should match).

## Sections, in order

1. `## Last Updated: [date IST]`
2. `## Completed Today` — one bullet per meaningful file/module, what it does in one
   line. Group backend/frontend/tests if the session touched multiple layers.
3. `## Current System State` — three sub-lists: Working (fully functional), Partial
   (started, incomplete), Not started (from the sprint plan, untouched).
4. `## Next Session Task` — specific enough that a fresh session can start immediately
   without re-reading the full spec. Reference the exact sprint-plan day/section.
5. `## Open Issues / Blockers` — anything left dangling: a deferred feature, a manual
   step the user still needs to do, a known limitation. If none, omit the section rather
   than writing "none."
6. `## Decisions Made This Session` — any place a spec was ambiguous, contradictory
   across docs, or a judgment call was made (e.g. substituting a package, deferring a
   feature). State what was decided and why — this is what saves the next session from
   re-deriving the same reasoning.
7. `## Compressed Specs Created` — per `07_token_optimization_strategy.md`: if a new
   module was completed this session, create `finance-dashboard/compressed/[module].md`
   (max ~80 tokens: routes, model file, pattern reference, auth scope, AI usage if any,
   events emitted) so future sessions can reference the module without reading its full
   implementation.

## Also update, if this session added a genuinely new pattern or feature

Append a short entry to the bottom of `CLAUDE.md` under a `## [Feature] — Added [date]`
heading (files touched, feature flag name if gated, which existing module it patterns
after) — per `13_best_practices.md` §14. Skip this for bug fixes or work that extends an
already-documented feature.

## Rules

- Never put real secret values in `checkpoint.md` or `CLAUDE.md` — reference `.env`
  variable names only, and log actual values in `CREDENTIALS.md` instead (gitignored).
- This is an overwrite of `checkpoint.md`, not an append — the file reflects current
  state, not a running log.
