---
name: feature-spec
description: Use when the user wants to plan a new feature before building it — "write a spec for X", "plan out X before we build it". Produces a structured spec document so the Planner phase has something concrete to review, instead of building straight from a one-line request.
---

# feature-spec

Write a planning document for a new feature, in the same style as the existing
`finance-dashboard/` numbered docs — this is for genuinely new capabilities not already
covered by `01_requirements_analysis.md` / `02_pages_and_features.md` /
`03_tech_architecture.md`. If the feature is already specced in those files, point to
the existing section instead of writing a new doc.

## Before writing

Read `finance-dashboard/01_requirements_analysis.md`, `02_pages_and_features.md`, and
`03_tech_architecture.md` for format and depth reference, plus `checkpoint.md` for
current system state (don't spec something that conflicts with what's already built).

## Output sections

1. **Functional requirements** — numbered (`FR-[FEATURE]-01` style, matching the
   existing `FR-AUTH-01` convention), one requirement per line.
2. **Data model changes** — new Mongoose schema(s) or fields added to existing ones,
   with indexes.
3. **API routes needed** — method + path + request/response shape, matching the format
   in `03_tech_architecture.md`'s API Contract section.
4. **Component list** — pages and components needed on the frontend, referencing
   `16_ui_ux_design_system.md` for which existing patterns to reuse.
5. **Security considerations** — anything feature-specific beyond CLAUDE.md's standing
   rules (e.g. a new external API needs an adapter + encrypted token storage).
6. **Open questions** — genuinely blocking ambiguities only, in the Planner Agent's
   `Q[n]` / `Why it matters` / `My default if you skip` format from `agent_flow.md`.

## Save to

`finance-dashboard/specs/[feature-name].md`
