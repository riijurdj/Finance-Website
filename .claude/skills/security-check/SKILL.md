---
name: security-check
description: Use after building or modifying any backend feature (routes, controllers, services, repositories). Runs the FinanceAI VAPT checklist against the changed files and reports/fixes issues by severity. Should run before considering any backend work done.
---

# security-check

Audit the given files (or, if none specified, every file changed in this session)
against `finance-dashboard/14_security_practices.md` §13's VAPT checklist. This is a
targeted subset relevant to feature-level backend code — infra/deploy items in that
checklist (HTTPS, HSTS, MongoDB IP whitelist) don't apply here.

## Checklist

**HIGH severity — fix immediately, before any other work continues:**
- Route missing `auth` middleware (and not explicitly justified as public)
- Repository query missing `userId` scoping — check against the IDOR pattern in
  `server/repositories/base.repository.js` (`findById(userId, id)` order — a query that
  only filters by `_id` without `userId` is a cross-user data leak)
- Raw financial data, PII, or account balances passed to Gemini (only anonymized
  summaries are ever allowed — see `03_tech_architecture.md` → Security Implementation)
- Broker/Gmail token stored without AES-256-GCM encryption
  (`server/utils/encryption.js`)
- Any secret hardcoded instead of read from `process.env`
- POST/PUT route with no express-validator rules before the controller runs
- Refresh token stored anywhere as plaintext (must be bcrypt-hashed, per
  `auth.service.js`'s pattern)

**MEDIUM severity — fix before moving to the next agent phase:**
- Async function without try/catch (or without delegating to Express's automatic
  sync-throw handling correctly)
- `console.log`/`console.error` used directly instead of `server/utils/logger.js`
- Magic string that should be a constant in `server/config/constants.js`
- Error response in production mode leaking a raw error message or stack trace
- Mass-assignment risk — a service/controller spreading `req.body` directly into a
  DB write instead of destructuring an explicit field whitelist

**LOW severity — note in checkpoint.md, fix opportunistically:**
- Missing JSDoc on a route handler
- Function longer than ~20 lines doing more than one job

## Output format

```
File | Line | Issue | Severity | Fix
```

Fix all HIGH and MEDIUM findings immediately — this skill fixes issues, it doesn't just
report them. List LOW findings for the session's checkpoint.md entry instead of fixing
them inline unless it's a one-line change.
