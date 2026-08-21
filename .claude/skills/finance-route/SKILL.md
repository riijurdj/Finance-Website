---
name: finance-route
description: Use when creating any new Express route module for FinanceAI (a new feature's routes/controller/service/repository/validator set). Enforces the strict layering, auth, validation, and response-shape rules from CLAUDE.md so every route module is structurally identical.
---

# finance-route

Build a complete backend route module — model (if new) → repository → service →
validator → controller → route — following the exact pattern already established by
`server/routes/auth.routes.js` and its supporting files. That module is the canonical
reference; read it before writing anything new.

## Before writing anything

1. Read `CLAUDE.md`'s Architecture Layers and Non-Negotiable Security Rules sections.
2. Read `finance-dashboard/03_tech_architecture.md` for this feature's schema + API
   contract (exact routes, request/response shapes).
3. Read the reference implementation, in this order:
   - `server/repositories/base.repository.js` — every repository extends this;
     signature is `findAll(userId, filters, options)`, `findById(userId, id)`,
     `create(userId, data)`, `updateById(userId, id, data)`, `deleteById(userId, id)`.
   - `server/repositories/user.repository.js` — how to extend BaseRepository with
     domain-specific queries.
   - `server/services/auth.service.js` — **services take dependencies via constructor
     injection** (`constructor(repo = defaultRepo, ...)`), never hardcoded top-level
     requires used directly. Export both the singleton (`module.exports = new
     XService()`) and the class (`module.exports.XService = XService`) so tests can
     construct with mocks. This is required by `13_best_practices.md` §4, not optional.
   - `server/controllers/auth.controller.js` — three lines per handler: extract from
     `req`, call service, send response or `next(err)`.
   - `server/validators/auth.validator.js` + `server/middleware/validate.middleware.js`
     — express-validator rules, then `validate` middleware, before the controller runs.
   - `server/routes/auth.routes.js` — route registration order:
     `[validators], [rateLimiter if applicable], validate, [auth if protected],
     controller.handler`. JSDoc comment above every route.
4. Mount the new router in `server/routes/v1/index.js`.

## Rules (non-negotiable)

- Every repository query scoped to `userId` — no exceptions.
- `.lean()` on every Mongoose read.
- Typed errors only (`ValidationError`, `AuthError`, `NotFoundError`, `ForbiddenError`
  from `server/utils/errors.js`) — never a raw `Error`.
- Every async function wrapped in try/catch, errors passed to `next(err)`.
- Response envelope is fixed — `{ success, data, meta? }` or
  `{ success: false, error: { code, message, field?, statusCode } }`. Never deviate.
- All routes under `/api/v1/` (already handled by mounting under `routes/v1/index.js`).
- Auth-protected routes use the `auth` middleware from `server/middleware/auth.middleware.js`
  — justify explicitly in a comment if a route is intentionally public.
- No `console.log` — use `server/utils/logger.js`.
- No magic strings — add to `server/config/constants.js` if a value is reused.

## After building

Run the `security-check` skill against every new/modified file before considering the
module done.
