# Token Optimization Strategy — FinanceAI
> Save 60-80% of tokens without losing quality. Every technique, ranked by impact.

---

## Why This Matters for FinanceAI

This is a large project with 11 pages, 6 backend modules, and AI integration. Without token discipline:
- Claude Code sessions hit context limits mid-feature
- Skills become bloated and slow
- Agent loops burn tokens re-reading things they already know
- You run out of budget before the project ships

Token optimization is not about being cheap. It's about fitting more real work into each session.

---

## Tier 1: Highest Impact (Do These First)

### 1. CLAUDE.md — Be Surgical, Not Comprehensive

Most people write a CLAUDE.md essay. Claude reads the whole thing every session.

**Wrong (wastes tokens every session):**
```markdown
# FinanceAI

This is a MERN stack application that helps users track their personal finances.
We are using React 18 with Vite as the build tool and TailwindCSS for styling.
For state management we chose Redux Toolkit combined with React Query because
React Query handles server state better while Redux handles UI state...
[500 more words of explanation]
```

**Right (lean + precise):**
```markdown
# FinanceAI — Claude Code Context

Stack: React18+Vite+Tailwind+RTK+ReactQuery | Node+Express | MongoDB+Mongoose | Gemini1.5Flash | JWT httpOnly

Patterns:
- Routes: validate→auth→try/catch→respond (see /server/routes/portfolio.js)
- Components: PascalCase, always include loading+error state, React Query for fetching
- AI: NEVER send raw data to Gemini — anonymized summaries only (see /server/services/geminiService.js)

Indexes: auth routes at /api/auth/*, all others protected
Specs: /finance-dashboard/ folder
Run: npm run dev (port 3000 frontend, 5000 backend)
```

**Rule**: CLAUDE.md should be < 200 tokens. Every word there is paid for on every session start.

---

### 2. Use File References, Not File Contents in Prompts

**Wrong (pastes entire schema into prompt = wasted tokens):**
```
Build the expense route. The Transaction model looks like this:
{
  _id: ObjectId,
  userId: ObjectId,
  type: "expense" | "income",
  amount: Number,
  category: String,
  ... [full schema pasted]
}
```

**Right (reference the file — Claude will read it):**
```
Build the expense route.
Model: /server/models/Transaction.js
Pattern: /server/routes/portfolio.js
Spec: /finance-dashboard/01_requirements_analysis.md line ~FR-EXP-01 to FR-EXP-09
```

Claude Code reads files directly from disk — their content doesn't need to be in your prompt. This alone saves hundreds of tokens per prompt.

---

### 3. Scope Sessions by Module, Not by Feature

**Wrong (one giant session for everything):**
> Session 1: Build auth + portfolio + expenses + AI service + dashboard page

The context fills up mid-way, quality degrades, Claude starts forgetting earlier constraints.

**Right (one session = one module):**
```
Session 1: /server/routes/auth.js + /server/controllers/authController.js + /server/models/User.js
Session 2: /server/routes/portfolio.js + /server/controllers/portfolioController.js
Session 3: /client/src/pages/Dashboard.jsx + its sub-components
```

Each session stays focused. Context is clean. Output quality stays high throughout.

---

### 4. Compact Prompt Templates (The FinanceAI Canonical Format)

Stop writing essays. Use this format for every Claude Code task:

```
TASK: [one line — what to build]
SPEC: [file path + section, not the content]
PATTERN: [existing file to follow]
CONSTRAINTS: [3-5 bullets max — only non-obvious rules]
OUTPUT: [list of files to create/modify]
```

Example — 47 tokens vs 300+ for the same request:
```
TASK: Build GET /api/portfolio/summary route
SPEC: /finance-dashboard/03_tech_architecture.md → Portfolio Routes → "summary"
PATTERN: /server/routes/portfolio.js (existing GET routes)
CONSTRAINTS:
- Inject real-time prices from stockService.calculateCurrentValue()
- Return: { invested, currentValue, pnl, pnlPct, xirr }
- xirr: use xirr npm package, handle empty portfolio (return 0)
OUTPUT: Update /server/controllers/portfolioController.js → addSummaryHandler()
```

---

### 5. End Sessions at Natural Boundaries

Never stop Claude Code mid-function or mid-file. Always finish a logical unit:
- Complete the route file
- Complete the component
- Complete the test suite for the module

Why: resuming a half-finished session requires Claude to re-read partial code to understand state, burning tokens on orientation rather than work.

**At session end, if you must stop early, ask:**
```
Before we stop: write a 3-line handoff note at the top of [current file] as a comment:
// HANDOFF: Completed [X]. Next: [Y]. Blocking issue (if any): [Z].
```
Next session, Claude reads that comment instead of re-reading all the code.

---

## Tier 2: High Impact (Do These From Day 3+)

### 6. Skills: Write the Minimum Viable Instruction

Skills run on every invocation. Every word in the SKILL.md costs tokens.

**Bloated skill (bad):**
```markdown
# Finance Component Skill

When the user asks to create a component for FinanceAI, you should first read the existing
components to understand the patterns being used. Then you should create a new component
that follows those patterns. Make sure to include loading states because our app always
shows skeletons while data is loading. Also make sure to include error states...
[200 more words]
```

**Lean skill (good):**
```markdown
# finance-component

Read /client/src/components/KPICard.jsx (pattern reference).
Create component at /client/src/components/[category]/[Name].jsx.
Always include: loading skeleton, error state, Tailwind only (no inline styles).
Export default. Props as JSDoc comments above component.
```

**Rule**: Each skill should be < 100 tokens. If it needs more, split it into two skills.

---

### 7. Compress Your Spec Files for Agent Consumption

The files in `/finance-dashboard/` are written for humans (readable prose + examples). When feeding them to agents, compress the relevant section first.

**Instead of**: "Read /finance-dashboard/02_pages_and_features.md"
(Claude reads all 600+ lines of the full file)

**Do this**: Keep a `/finance-dashboard/compressed/` folder with agent-ready versions:

```markdown
# compressed/expense-page.md (for agents)

Route: /expenses
Components: TransactionList(filter:date+category+search,paginate:20) | AddExpenseModal(reuse) | CategoryBarChart(Recharts,budget vs actual) | AIInsightSidebar(fetch:/api/ai/expense-suggestions)
State: ReactQuery(staleTime:30s) | filters in useState
APIs: GET /api/expenses(paginated) | GET /api/expenses/summary | GET /api/ai/expense-suggestions
Mobile: responsive Tailwind
```

This is ~60 tokens vs ~400 tokens for the full spec. Same information for Claude, 85% fewer tokens.

Create compressed versions as you build each module. Takes 5 minutes, saves tokens every time that module is touched.

---

### 8. Agent Orchestration: Hub-and-Spoke, Not All-at-Once

**Wrong orchestration (one agent does everything):**
```
Agent: Build the entire FinanceAI application including auth, portfolio, expenses, 
trading signals, AI integration, all frontend pages, and deploy it.
```
Context fills up fast. By the time it gets to page 6, it's forgotten the security rules from step 1.

**Right orchestration (hub coordinates spokes):**
```
Orchestrator prompt (you, the human):
  Day 8 Agent Session: "Build AI service only."
  → /server/services/geminiService.js
  → /server/routes/ai.js  
  → /server/controllers/aiController.js
  → Connect to: Dashboard insights panel + Portfolio analyze button
  Read: CLAUDE.md + /finance-dashboard/compressed/ai-service.md
  Stop when: all 5 geminiService functions work + routes tested
```

Each agent session is scoped. Orchestrator (you) handles sequencing between sessions.

---

### 9. Use `// CONTEXT:` Comments as Inline Token Savers

When a file has non-obvious logic, add a compact comment so future sessions don't need to re-derive it:

```javascript
// CONTEXT: anonymized — only percentages/aggregates sent to Gemini, never raw amounts or tickers
const portfolioContext = buildAnonymizedSummary(holdings);
```

```javascript
// CONTEXT: 5-min TTL cache in MongoDB to avoid hammering Yahoo Finance free tier
const price = await getCachedOrFetchPrice(ticker);
```

Claude reads these and instantly understands the "why" without needing a paragraph in the prompt. Each comment costs ~10-15 tokens but saves you 50-100 tokens of explanation in future prompts.

---

### 10. Checkpoint Files — The Session Resume Pattern

After each day's work, have Claude write a checkpoint:

```
Before ending today's session, create /finance-dashboard/checkpoint.md with:
- What was completed today (file list)
- Current state of the codebase (what works, what's wired up)
- What's next (tomorrow's task)
- Any open issues / TODOs
- Any decisions made that affect future work
Keep it under 150 words.
```

Next day's session starts with:
```
Read CLAUDE.md and /finance-dashboard/checkpoint.md. Continue from where we left off.
Today's task: [X]
```

This replaces a long context re-establishment with 2 file reads — a fraction of the tokens.

---

## Tier 3: Good Habits (Add From Day 5+)

### 11. One Concern Per Prompt

Every additional concern in a prompt requires Claude to track it in context and potentially re-check earlier decisions. Split concerns into separate prompts when possible.

**Too many concerns (one prompt):**
```
Build the portfolio page, make it mobile responsive, add dark mode support,
make sure the chart re-renders when new data comes in, add export to CSV,
and also fix the auth bug where tokens expire too early.
```

**Right (scoped prompts):**
```
Prompt 1: Build Portfolio page (spec: /finance-dashboard/compressed/portfolio-page.md)
Prompt 2: [after review] Make Portfolio page mobile responsive
Prompt 3: [separately] Fix auth token expiry bug — issue: [describe the specific bug]
```

---

### 12. Ask for Diffs, Not Full Files

When modifying existing code:

**Wrong:**
```
Rewrite /server/controllers/portfolioController.js to add the XIRR calculation
```
Claude re-generates the entire file (all existing code + new code = big output).

**Right:**
```
In /server/controllers/portfolioController.js, add a getSummary() function after line 45.
It should: [description]. Do not modify any existing functions.
Show only the new function, not the full file.
```

Output is 90% smaller. You paste the new function in yourself. Takes 30 seconds.

---

### 13. Compress Error Messages Before Pasting

When debugging, don't paste full stack traces:

**Wrong (pastes 40-line stack trace):**
```
Here's the error:
Error: Cannot read property 'userId' of undefined
    at portfolioController.js:23:45
    at Layer.handle [as handle_request] (/node_modules/express/lib/router/layer.js:95:5)
    at next (/node_modules/express/lib/router/route.js:137:13)
    [30 more lines of node_modules paths]
```

**Right (compressed):**
```
Bug: portfolioController.js line 23 — "Cannot read property 'userId' of undefined"
Context: this runs after auth middleware, req.user should be set
Suspicion: middleware not attaching user to req correctly
Fix: look at authMiddleware.js first, then portfolioController line 23
```

You've diagnosed half the problem and Claude gets straight to the fix with minimal context burn.

---

### 14. Batch Related Reads, Not Related Writes

When Claude needs to read multiple files to answer a question, batch the reads:

**Right (single prompt):**
```
Read these 3 files and tell me why the portfolio summary is returning wrong P&L:
- /server/controllers/portfolioController.js (getSummary function)
- /server/services/stockService.js (getCurrentPrice function)
- /server/models/Holding.js (schema)

Do not fix anything yet. Just diagnose.
```

Keep diagnosis and fixing as separate prompts. Diagnosis is cheap; fixing should happen only once.

---

### 15. Reuse Context Between Related Prompts in One Session

Within a single Claude Code session, Claude already has context from earlier in the conversation. Use it:

**Instead of re-explaining:**
```
Now build the expense route. The expense schema has userId, type, amount, category...
```

**Reference prior context:**
```
Now build the expense route using the same pattern as the portfolio route we just built.
Expense schema: /server/models/Transaction.js
```

Claude remembers what "the pattern we just built" means. You save 50-100 tokens by not re-explaining.

---

## Tier 4: Advanced Patterns

### 16. Compressed System Prompt for Recurring Agent Sessions

If you run the same type of agent session repeatedly (e.g., code review every day), store the system prompt as a skill and keep it < 150 tokens:

```markdown
# daily-review skill

Read /finance-dashboard/checkpoint.md for today's changes.
Check each modified file for:
1. Missing auth middleware on protected routes
2. Raw data sent to Gemini (security rule — see geminiService.js for correct pattern)
3. Missing try/catch in async functions
4. Missing input validation on POST/PUT routes

Output: table with columns: File | Issue | Severity(H/M/L) | Fix
Skip files with no issues. Do not fix — only report.
```

---

### 17. Lazy-Load Specs (Don't Read What You Don't Need)

Don't tell Claude to "read all files in /finance-dashboard/" at session start.

Only reference the files actually needed for this session's task:

```
# Session: Building expense route
Read: CLAUDE.md, /finance-dashboard/checkpoint.md
Spec for this task only: /finance-dashboard/compressed/expense-route.md
Pattern: /server/routes/portfolio.js
```

The architecture doc, page spec, master README, mastery guide — none of those are needed for writing a route. Don't load them.

---

### 18. Token Budget Awareness Per Session

Rough token cost estimates for FinanceAI context:

| Item | Approx Tokens |
|---|---|
| CLAUDE.md (lean version) | 150 |
| checkpoint.md | 100 |
| One full route file (~80 lines) | 400 |
| One full page component (~200 lines) | 1,000 |
| Full requirements_analysis.md | 2,500 |
| Full pages_and_features.md | 3,000 |
| Full architecture doc | 2,500 |
| A 40-line stack trace | 300 |
| A compressed spec (compressed/ folder) | 80-120 |

**Practical session budget (Sonnet)**: ~180k token context window.
Leave 50% for Claude's output. So ~90k tokens for input.

A session reading CLAUDE.md + checkpoint + 3 files + your prompt ≈ 2,500 tokens.
That's plenty of headroom. But if you paste full spec files instead of compressed versions, you can eat 10,000+ tokens before Claude writes a line of code.

---

## The Daily Token Discipline Checklist

Before starting each Claude Code session:

- [ ] Is CLAUDE.md still under 200 tokens? (trim if not)
- [ ] Is today's prompt using file references, not file contents?
- [ ] Is the session scoped to one module?
- [ ] Do I have a compressed spec ready for this module?
- [ ] Am I starting with checkpoint.md instead of re-explaining the whole project?
- [ ] Is my prompt under 200 tokens?

If yes to all → you're running at peak efficiency.

---

## Summary: Token Saving Priority Order

| Priority | Technique | Savings |
|---|---|---|
| 1 | Lean CLAUDE.md (< 200 tokens) | Saves tokens on EVERY session |
| 2 | File references instead of pasted content | 200-500 tokens per prompt |
| 3 | Scope sessions to one module | Prevents context overflow |
| 4 | Compact prompt format | 150-300 tokens per prompt |
| 5 | Compressed spec files (/compressed/) | 80% reduction on spec reads |
| 6 | Checkpoint.md session handoff | Replaces 500-token re-orientation |
| 7 | CONTEXT: inline comments | 50-100 tokens per future session |
| 8 | Ask for diffs, not full rewrites | 60-90% smaller output |
| 9 | Compress error messages before pasting | 200-300 tokens per debug |
| 10 | Lazy-load specs (only what's needed) | 2,000-5,000 tokens per session |
