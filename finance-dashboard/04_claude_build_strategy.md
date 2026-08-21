# Claude Build Strategy — How to Use Claude Code, Skills & Agents

The goal: use Claude as an autonomous team member, not a code autocomplete.

---

## The Core Mental Shift

**Wrong approach (how 90% of devs use Claude):**
> "Write me a login function"
> "Now add error handling"
> "Now add Google OAuth"
> (one small task at a time, you're the project manager)

**Right approach (top 1%):**
> "Here is my entire auth module spec. Build it. The User model is in `/server/models/User.js`, the routes should follow the pattern in `/server/routes/portfolio.js`, security requirements are in `03_tech_architecture.md`. Tests go in `/server/__tests__/auth.test.js`. Go."
> (Claude is the developer, you're the tech lead)

The difference: you give **context + spec + constraints + examples** in one shot.

---

## Step 0: CLAUDE.md — The Most Important File

Before writing a single line of code, create `CLAUDE.md` in the project root.
This is Claude Code's "brain" — it reads this at the start of every session.

```markdown
# FinanceAI — Claude Code Instructions

## Project Overview
MERN stack AI-powered finance app. See /finance-dashboard/ for full specs.

## Tech Stack
- Frontend: React 18 + Vite + TailwindCSS + Redux Toolkit + React Query
- Backend: Node.js + Express + MongoDB (Mongoose)
- AI: Google Gemini 1.5 Flash
- Auth: JWT (httpOnly cookie) + Google OAuth 2.0

## Code Style
- Use async/await, never raw Promises
- Every async function must have try/catch
- All routes: validate input first, then auth check, then business logic
- Never console.log in production — use a logger (winston)
- Frontend: components in PascalCase, utilities in camelCase

## Security Rules — NON-NEGOTIABLE
- Never send raw user financial data to Gemini. Only anonymized summaries.
- All routes except /api/auth/* require JWT middleware
- Input validation with express-validator on every POST/PUT
- No secrets in code — only process.env.*

## File Structure
See /finance-dashboard/00_MASTER_README.md for directory structure.

## Test Convention
- Jest + Supertest for API tests
- Run: `npm test`
- Test files: `__tests__/routeName.test.js`

## When building a new feature:
1. Check the relevant spec in /finance-dashboard/02_pages_and_features.md
2. Check data model in /finance-dashboard/03_tech_architecture.md
3. Build model → route → controller → frontend component in that order
4. Write at least basic tests for every new route
```

---

## Level 4: Claude Code — How to Use It Right

### Workflow for Each Feature Module

**Session start ritual (paste this every new session):**
```
Read CLAUDE.md and the files in /finance-dashboard/ to understand the project.
Today we're building: [FEATURE NAME]
Relevant spec: /finance-dashboard/02_pages_and_features.md → [Section Name]
Architecture reference: /finance-dashboard/03_tech_architecture.md → [Section Name]
```

### Module Delegation Templates

**Template 1: Build an entire backend route module**
```
Build the complete /api/expenses route module.

Spec: /finance-dashboard/01_requirements_analysis.md section 1.5
Data model: /finance-dashboard/03_tech_architecture.md → Transaction schema
API contract: /finance-dashboard/03_tech_architecture.md → Expense Routes

Requirements:
- CRUD for transactions (GET paginated, POST, PUT, DELETE)
- GET /summary endpoint returning monthly totals by category
- GET /budgets and POST /budgets for budget management
- All routes must: validate input, check JWT auth, handle errors gracefully
- Follow the pattern already in /server/routes/portfolio.js

Create files:
- /server/routes/expenses.js
- /server/controllers/expensesController.js
- /server/models/Transaction.js (if not exists)
- /server/__tests__/expenses.test.js (basic CRUD tests)
```

**Template 2: Build an entire React page**
```
Build the Expense Tracker page.

Spec: /finance-dashboard/02_pages_and_features.md → Page 6

Requirements:
- Transaction list with filter bar (date range, category, amount)
- Add Expense modal (reuse <AddTransactionModal /> if exists, create if not)
- Category breakdown chart using Recharts horizontal bar chart
- AI insights sidebar (fetches from /api/ai/expense-suggestions)
- React Query for all data fetching with 30-second cache
- Loading skeletons while data loads
- Mobile responsive (Tailwind)

File: /client/src/pages/Expenses.jsx
Supporting components go in: /client/src/components/expenses/
```

**Template 3: Build a cross-cutting service**
```
Build the Gemini AI service.

Architecture requirement: /finance-dashboard/03_tech_architecture.md → Security Implementation
Critical rule: Raw user data NEVER goes to Gemini. Only anonymized summaries.

Build:
- /server/services/geminiService.js — wrapper around Gemini API
- Functions:
  - analyzePortfolio(portfolioContext) — accepts anonymized portfolio summary, returns analysis
  - getExpenseSuggestions(expenseContext) — returns 3 actionable suggestions
  - chatWithAdvisor(message, userContext) — general AI chat
  - categorizeExpense(description) — returns category string
  - getDailyInsights(userContext) — returns 3 insight objects
- All functions: validate input shape, handle API errors, log token usage
- Rate limit tracking: store daily request count in Redis or MongoDB
```

---

## Level 3: Claude Skills to Build for This Project

Build these skills in Claude to automate repetitive tasks:

### Skill 1: Component Generator
```
Name: finance-component
Trigger: "Create a [ComponentName] component for FinanceAI"

Instructions:
- Read /client/src/components/KPICard.jsx as style reference
- Use TailwindCSS, no inline styles
- Include: loading state (skeleton), error state, proper TypeScript-like prop comments
- Export as default
- Create file at /client/src/components/[category]/[ComponentName].jsx
```

### Skill 2: API Route Builder
```
Name: finance-route
Trigger: "Add a route for [feature] to FinanceAI"

Instructions:
- Read /server/routes/portfolio.js as pattern reference
- Always include: input validation (express-validator), auth middleware, try/catch
- Follow REST conventions
- Create both route file and controller file
- Add route registration to /server/app.js
```

### Skill 3: Security Auditor
```
Name: security-check
Trigger: "Security check on [file or feature]"

Instructions:
- Check for: raw data going to Gemini, missing auth middleware, missing input validation
- Check for: hardcoded secrets, missing error handling, SQL/NoSQL injection risks
- Output: list of issues found + fixes for each
```

### Skill 4: Feature Spec Writer
```
Name: feature-spec
Trigger: "Write spec for [feature]"

Instructions:
- Read existing files in /finance-dashboard/ for context and format
- Output: functional requirements, data model changes needed, API routes needed, component list
- Save to /finance-dashboard/specs/[feature-name].md
```

---

## Level 5: AI Employee — Autonomous Agents

### Agent 1: Full Feature Builder Agent
Once you have the project set up, you can run this as an autonomous Claude Code session:

```
You are a senior full-stack developer building FinanceAI.

Your task: Implement the complete Algorithmic Trading Signals feature.

Read these files first:
1. /finance-dashboard/01_requirements_analysis.md → Section 1.6
2. /finance-dashboard/02_pages_and_features.md → Page 8 and 9
3. /finance-dashboard/03_tech_architecture.md → Signal schema + Signal Routes
4. CLAUDE.md → understand all conventions

Then implement:
1. Signal model (MongoDB)
2. Stock service (fetch OHLCV, calculate RSI + MACD + MAs)
3. Signal generation service (rule engine)
4. /api/signals routes
5. /trading page in React
6. /trading/watchlist page in React
7. Basic tests

Work autonomously. Only stop if you hit a blocker you cannot resolve.
Report what you built when done.
```

### Agent 2: Code Review Agent
```
Review all code changes made today in this project.

For each changed file check:
1. Does it follow the security rules in CLAUDE.md?
2. Is there any raw financial data going to Gemini?
3. Are there missing try/catch blocks?
4. Missing input validation?
5. Missing auth middleware on protected routes?

Output a structured report: file → issue → severity → fix.
```

### Agent 3: Performance Audit Agent
```
Audit the frontend for performance issues.

Check:
1. Are large components lazy loaded?
2. Are React Query cache times appropriate?
3. Are Recharts components memoized?
4. Are there N+1 API calls happening?
5. Are MongoDB queries using indexes?

Output: list of issues + exact code changes to fix them.
```

---

## Day-by-Day Claude Code Usage Pattern

| Phase | Claude's Role | Your Role |
|---|---|---|
| Setup (Day 1-2) | Scaffold project structure, install deps | Write CLAUDE.md, define schemas |
| Backend (Day 3-5) | Build all route modules autonomously | Review + test APIs in Postman |
| Frontend (Day 6-8) | Build all pages + components | UX feedback, connect to real API |
| AI Features (Day 9) | Build Gemini service + all AI routes | Test AI responses, tune prompts |
| Polish (Day 10) | Fix bugs, add loading states, deploy | Write README, push to GitHub |

---

## Prompting Principles for Max Speed

1. **Give the whole picture upfront.** Never say "write a login function." Say "Build the complete auth system — spec in CLAUDE.md and architecture in /finance-dashboard/03."

2. **Reference existing patterns.** "Follow the same pattern as /server/routes/portfolio.js" — Claude will mimic your conventions perfectly.

3. **Assign Claude a role.** Start with "You are a senior full-stack developer building FinanceAI. You have read CLAUDE.md and the finance-dashboard specs." This anchors behavior.

4. **Batch related work.** Don't ask Claude to build the route, then the controller, then the test separately. Give all three in one prompt.

5. **Delegate debugging.** "This test is failing — here's the error. Find the bug and fix it. Do not change the test." Claude will hunt down bugs faster than you.

6. **Use autonomous mode for full features.** Trust Claude to build an entire feature end-to-end. Review output, don't micromanage.
