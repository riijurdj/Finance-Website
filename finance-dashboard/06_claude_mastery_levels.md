# Mastering Claude Levels 3–5 via FinanceAI
> The unconventional strategy. What the top 1% actually do.

---

## The Real Secret: Use a Real Project

Beginners learn Claude by doing toy examples.
The top 1% learn Claude by solving real problems under real constraints.

FinanceAI is your real project. Every level of Claude mastery maps directly to a feature you need to build. You're not learning Claude in a vacuum — you're building something that matters, which means you'll push through the frustrating parts.

---

## Level 3: Claude Skills — Mastery in 3 Days

### What most people get wrong
They build skills for generic tasks ("write a blog post", "summarize text"). These skills work once, get forgotten, and add no compounding value.

**Top 1% approach**: Build skills that save you time on tasks you do every day in your specific project.

### The 4 skills that will 10x your FinanceAI build speed

**Day 1 of learning skills**: Build `finance-component` skill
- Every time you need a new React component, instead of writing the boilerplate, you fire the skill
- After using it 3 times, you'll feel the compounding — you're not writing the same Tailwind + loading state + error state skeleton anymore
- Modify the skill as you discover what your components always need

**Day 2**: Build `finance-route` skill
- Every backend route in FinanceAI follows the same pattern: validate → auth → try/catch → respond
- The skill enforces this pattern 100% of the time — no more forgetting error handling at 1am

**Day 3**: Build `security-check` skill
- Run this on every file before committing
- It will catch the "raw data going to Gemini" bug before it becomes a production security incident

### What makes a great skill (that most people miss)

1. **Specificity beats generality**. A skill called "React component" is weak. A skill called "FinanceAI component with Recharts chart + React Query + skeleton" is strong.

2. **Skills should reference your actual files**. Point skills to your CLAUDE.md, your architecture docs, your existing components. Context is everything.

3. **Skills evolve with your project**. After Day 5, your `finance-component` skill should be updated to include the patterns you've discovered — the components you've already built.

4. **Build the skill from the first time you do a task**. The moment you write the second component by hand and notice you're copying the pattern from the first — stop. Build the skill now.

---

## Level 4: Claude Code — Mastery in 5 Days

### What kills 80% of beginners' time

**Mistake 1: Micromanaging Claude Code**
They ask Claude to write one function at a time. This is like hiring a senior developer and telling them which variable names to use. You lose the leverage.

*Fix*: Give Claude entire modules. "Build the complete expense tracker backend" > "Write the GET /api/expenses route."

**Mistake 2: Starting a new conversation for every task**
Each new Claude Code session starts cold. If you haven't written a good CLAUDE.md, Claude doesn't know your conventions, your file structure, or your security requirements. You spend 20% of your time re-explaining context.

*Fix*: CLAUDE.md is the most important file in your project. Every convention, every constraint, every file pattern goes there. Invest 45 minutes on Day 1 and get that time back 10x.

**Mistake 3: Accepting the first output without review**
Claude Code is fast and mostly correct, but it doesn't know your specific business logic. Reviewing output is not optional — it's how you maintain ownership of the codebase.

*Fix*: Review every PR-sized output. Look for: missing error handling, auth not applied, hardcoded values, patterns that diverge from the rest of your codebase.

**Mistake 4: Not using `--continue` or resuming sessions**
A task left mid-way is the worst of both worlds — Claude doesn't finish, you have to pick it up manually.

*Fix*: For large tasks, run Claude Code in a dedicated terminal, let it finish. If you need to stop, ask Claude to write a handoff note to itself before you close the session.

**Mistake 5: Using Claude Code like a search engine**
"How do I implement MACD?" is a Google question. "Implement MACD calculation in /server/services/signalService.js using this formula: [formula], the price history array looks like this: [example]" — that's a Claude Code instruction.

*Fix*: Come with specs and constraints, not open questions.

### What the top 1% actually do with Claude Code

- They write specs before they write code. (You've done this — the finance-dashboard folder is your spec.)
- They treat Claude as a team member with strong opinions. They push back when output is wrong, give specific feedback, and iterate — not restart from scratch.
- They track what Claude Code does well vs. what it struggles with. For FinanceAI: Claude is great at boilerplate routes, data models, and chart components. It struggles with complex financial calculations (XIRR, MACD) — for those, you provide the formula and let Claude implement it.
- They maintain a `CLAUDE.md` that gets better every day.

### 5-Day Claude Code mastery arc (tied to FinanceAI)

| Day | Task | What you learn |
|---|---|---|
| Day 1 | Scaffold full MERN project | How to brief Claude for large structural tasks |
| Day 2 | Complete auth system | How to specify security requirements precisely |
| Day 3-4 | All backend routes | Module delegation — giving whole features, not functions |
| Day 5-6 | Full frontend pages | How to reference UI specs and existing component patterns |
| Day 7+ | AI service + bug fixes | Debugging with Claude — giving errors + asking for root cause |

---

## Level 5: AI Employee — Mastery in 2 Days

### What Level 5 actually means

Level 5 (AI Employee) is when Claude runs autonomously without you needing to manage each step. You define the outcome. Claude figures out the path.

The difference from Level 4 (Claude Code):
- Level 4: "Build the /api/expenses route" → Claude builds exactly that
- Level 5: "Implement everything needed for the expense tracker feature, including backend, frontend, tests, and integration" → Claude reads specs, makes decisions, builds the system, and reports back

### How to reach Level 5 on FinanceAI

**Step 1: Prove the foundation works (Days 1-7)**
You can't delegate autonomously until you trust the system. Build auth, portfolio, and expenses first — manually supervise these. Claude's output quality on Days 7-10 will be higher because CLAUDE.md is richer and you've corrected patterns that were wrong.

**Step 2: Write agentic prompts (Day 8-9)**
For the AI service and Trading Signals, use the Level 5 templates from `/finance-dashboard/04_claude_build_strategy.md`. These give Claude:
- The goal (outcome)
- The constraints (security rules, conventions)
- The references (which files to read)
- The success criteria (what "done" looks like)

Then you let Claude work without interrupting.

**Step 3: Review output, not process**
When Claude finishes an agentic task, you review the Git diff — not the intermediate steps. You're the tech lead reviewing a pull request, not watching over someone's shoulder.

### The agent loop that top 1% run

```
Claude Code (autonomous session) → builds feature → commits → 
You → review diff → give feedback → 
Claude Code → fixes issues → re-commits →
You → test in browser → approve or iterate
```

This is a real software development loop. You're not prompting — you're leading a developer.

### What Level 5 unlocks beyond FinanceAI

Once you've done this on a real project, you can:
- Spin up a new project in 2 days instead of 2 weeks
- Use Claude Code to maintain and extend existing codebases (not just greenfield)
- Build multi-agent workflows where different Claude sessions handle different layers (one for backend, one for frontend, one for tests)
- Run overnight agents that pick up tasks and report in the morning

---

## The 10-Day Mastery Schedule (overlaid on the build)

| Days | Claude Mastery Focus | FinanceAI Feature |
|---|---|---|
| 1-2 | Level 4 basics — briefing, CLAUDE.md | Auth system |
| 3-4 | Level 4 — module delegation | Database + Portfolio API |
| 5 | Level 3 — build first 2 skills | Expense backend |
| 6-7 | Level 4 — frontend delegation | Dashboard + Portfolio pages |
| 8 | Level 3 — build security-check skill | AI service |
| 9 | Level 5 — first fully autonomous session | Trading Signals (full feature) |
| 10 | Level 5 — autonomous code review + deploy | Production deploy |

---

## Measurement: How You Know You've Mastered Each Level

**Level 3 mastered when:**
- You have 3+ skills that you actually use daily
- Each skill saves you > 5 minutes per use
- You've updated a skill at least once after finding it was wrong

**Level 4 mastered when:**
- Claude Code produces a full working route module in one prompt with < 2 corrections needed
- You can hand off a feature description and get back working, tested code
- CLAUDE.md is so good that a new session can pick up exactly where the last one left off

**Level 5 mastered when:**
- You've run at least one autonomous session where Claude built an entire feature end-to-end without you intervening
- The output required only minor corrections
- You reviewed a Git diff rather than watching Claude work line by line

---

## Mistakes to Never Make Again

These waste 80% of beginners' time:

1. **Learning Claude tools in isolation** — toy prompts that don't connect to real work
2. **Not writing CLAUDE.md on Day 1** — every session starts cold, you re-explain everything
3. **Prompting one function at a time** — you're the bottleneck, not Claude
4. **Restarting instead of correcting** — "That's not quite right. The issue is [X]. Fix only that part." is 10x faster than starting over
5. **Not building skills** — you're repeating yourself every session
6. **Trusting Claude's output blindly** — security gaps happen when no human reviews
7. **Switching context too fast** — let Claude finish a full module before moving on
8. **Not referencing your own codebase** — "Follow the pattern in /server/routes/portfolio.js" forces consistency
9. **Generic prompts** — "Build a finance app" vs "Build the expense tracker backend per the spec in /finance-dashboard/01_requirements_analysis.md Section 1.5" — specificity = quality
10. **Not tracking what works** — keep a `prompts.md` file of your best prompts. They're reusable assets.
