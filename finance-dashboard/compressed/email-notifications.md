# compressed/email-notifications.md
No new routes — fires on existing `transaction.created` event via server/events/handlers/onTransactionCreated.js (registered in events/index.js)
Files: server/adapters/resend.adapter.js, server/services/email.service.js, server/utils/indianFormat.js (server-side formatINR)
Trigger: BUDGET_ALERT_THRESHOLDS=[70,90] (constants.js) — same breakpoints as BudgetCard.jsx's green/amber/red bar. Fires once per threshold per category per month via Budget.model.js's alertsSent:[Number] field
Env: RESEND_API_KEY, RESEND_FROM_EMAIL (onboarding@resend.dev) — MUST also be in server/__tests__/setup/env.js, Resend SDK throws at construction if missing (unlike GoogleGenAI's lazy check)
Gotcha: free-tier Resend without a verified domain only delivers to the account's own signup email — see CREDENTIALS.md. Failures always caught (NFR-REL-02), never block transaction creation.
Security: user.name HTML-escaped before interpolating into email body (free-text field, unlike category which is enum-constrained)
