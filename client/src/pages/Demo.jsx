import { Link } from 'react-router-dom';
import { Sparkles, TrendingUp, Wallet, PiggyBank, HeartPulse, ShieldCheck, BarChart3, ArrowUp, ArrowDown } from 'lucide-react';
import Card from '../components/common/Card';
import KPICard from '../components/common/KPICard';
import GoalStatusBadge from '../components/goals/GoalStatusBadge';
import ThemeToggle from '../components/common/ThemeToggle';
import LandingScene from '../components/three/LandingScene';
import { formatINR } from '../utils/currency';
import { ROUTES } from '../constants/routes';
import {
  useDemoDashboard, useDemoHoldings, useDemoPortfolioHealth, useDemoBenchmark,
  useDemoExpensesSummary, useDemoGoals, useDemoFinancialBrief, useDemoTrackRecord,
} from '../hooks/useDemo';

const HORIZON_LABELS = { '1d': '1 Day', '5d': '5 Days', '20d': '20 Days' };

function SectionHeading({ icon: Icon, children }) {
  return (
    <h2 className="mt-10 flex items-center gap-2 text-lg font-semibold text-text-primary first:mt-0">
      <Icon size={18} className="text-accent" aria-hidden="true" /> {children}
    </h2>
  );
}

function Loading() {
  return <p className="mt-3 text-sm text-text-tertiary">Loading…</p>;
}

// A single-page, read-only tour — not a parallel authenticated app shell
// with a fake session. Every number here comes from server/services/
// demo.service.js's static fictional dataset (GET /api/v1/demo/*, no auth,
// no mutation route exists) — this page never renders an edit/delete
// control, deliberately, so there's nothing here that could even attempt to
// write anything. See 17_product_strategy.md §16.
export default function Demo() {
  const { data: dashboard, isLoading: dashboardLoading } = useDemoDashboard();
  const { data: holdings, isLoading: holdingsLoading } = useDemoHoldings();
  const { data: portfolioHealth } = useDemoPortfolioHealth();
  const { data: benchmark } = useDemoBenchmark();
  const { data: expenses, isLoading: expensesLoading } = useDemoExpensesSummary();
  const { data: goals, isLoading: goalsLoading } = useDemoGoals();
  const { data: brief, isLoading: briefLoading } = useDemoFinancialBrief();
  const { data: trackRecord, isLoading: trackRecordLoading } = useDemoTrackRecord();

  return (
    <div className="theme-blue-glass relative min-h-screen bg-bg-base">
      <LandingScene mode="fixed" density="reduced" />
      <div className="glass-regular sticky top-0 z-10 flex items-center justify-between px-4 py-3 md:px-8">
        <span className="text-lg font-semibold text-text-primary">FinanceAI</span>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-text-tertiary sm:inline">Fictional demo data — nothing here is real</span>
          <ThemeToggle />
          <Link
            to={ROUTES.REGISTER}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
          >
            Get Started
          </Link>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-4 py-8 md:px-8">
        <p className="rounded-md border border-accent bg-accent-subtle px-4 py-3 text-sm text-accent">
          This is a live look at FinanceAI with a fictional account — everything below is illustrative, not a real user's data.
        </p>

        <SectionHeading icon={Wallet}>Net Worth</SectionHeading>
        {dashboardLoading ? <Loading /> : (
          <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-4">
            <KPICard tier="hero" label="Net Worth" icon={Wallet} value={formatINR(dashboard.netWorth)} />
            <KPICard tier="hero" label="Portfolio Value" icon={TrendingUp} value={formatINR(dashboard.portfolioValue)} />
            <KPICard tier="hero" label="This Month's Expenses" value={formatINR(dashboard.thisMonthExpenses)} />
            <KPICard
              tier="hero"
              label="Savings Rate"
              icon={PiggyBank}
              value={`${Math.round(((dashboard.thisMonthIncome - dashboard.thisMonthExpenses) / dashboard.thisMonthIncome) * 100)}%`}
              trend="positive"
            />
          </div>
        )}

        <SectionHeading icon={Sparkles}>AI Financial Brief</SectionHeading>
        {briefLoading ? <Loading /> : (
          <Card tier="hero">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-accent" aria-hidden="true" />
              <p className="text-sm font-medium text-text-primary">{brief.greeting}</p>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {brief.highlights.map((h, i) => (
                <div key={i} className="rounded-md bg-border-subtle px-3 py-2">
                  <p className="text-xs font-medium text-text-primary">{h.title}</p>
                  <p className="mt-0.5 text-xs text-text-secondary">{h.body}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <SectionHeading icon={HeartPulse}>Financial Health Score</SectionHeading>
        {briefLoading ? <Loading /> : (
          <Card tier="hero">
            <p className="tabular-nums text-4xl font-bold text-positive">{brief.healthScore.current}</p>
            <p className="mt-1 text-xs text-text-secondary">{brief.healthScore.explanation}</p>
          </Card>
        )}

        <SectionHeading icon={Wallet}>Portfolio</SectionHeading>
        {holdingsLoading ? <Loading /> : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-text-secondary">
                    <th className="px-2 py-2 font-medium">Holding</th>
                    <th className="px-2 py-2 font-medium">Value</th>
                    <th className="px-2 py-2 font-medium">P&amp;L</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h) => (
                    <tr key={h.ticker} className="border-b border-border-subtle">
                      <td className="px-2 py-3">
                        <p className="font-medium text-text-primary">{h.ticker}</p>
                        <p className="text-xs text-text-tertiary">{h.name}</p>
                      </td>
                      <td className="tabular-nums px-2 py-3 text-text-primary">{formatINR(h.currentValue)}</td>
                      <td className={`tabular-nums px-2 py-3 font-medium ${h.pnl >= 0 ? 'text-positive' : 'text-negative'}`}>
                        {h.pnl >= 0 ? <ArrowUp size={12} className="mr-1 inline" /> : <ArrowDown size={12} className="mr-1 inline" />}
                        {formatINR(Math.abs(h.pnl))} ({Math.abs(h.pnlPct).toFixed(1)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {portfolioHealth && benchmark && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card tier="hero">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                <ShieldCheck size={16} className="text-text-tertiary" aria-hidden="true" /> Portfolio Health Score
              </h3>
              <p className="tabular-nums mt-2 text-3xl font-bold text-positive">{portfolioHealth.overall}</p>
            </Card>
            <Card tier="hero">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                <TrendingUp size={16} className="text-text-tertiary" aria-hidden="true" /> vs. NIFTY50
              </h3>
              <p className="mt-2 text-sm text-text-secondary">
                Portfolio <span className="font-semibold text-positive">+{benchmark.portfolioReturnPct.toFixed(1)}%</span> vs.
                NIFTY50 <span className="font-semibold text-text-primary">+{benchmark.benchmarkReturnPct.toFixed(1)}%</span> — alpha{' '}
                <span className="font-semibold text-positive">+{benchmark.alpha.toFixed(1)}%</span>
              </p>
            </Card>
          </div>
        )}

        <SectionHeading icon={PiggyBank}>Expenses This Month</SectionHeading>
        {expensesLoading ? <Loading /> : (
          <Card>
            <div className="flex flex-col gap-2">
              {expenses.topCategories.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-sm">
                  <span className="text-text-secondary">{c.category}</span>
                  <span className="tabular-nums font-medium text-text-primary">{formatINR(c.total)}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        <SectionHeading icon={Wallet}>Goals</SectionHeading>
        {goalsLoading ? <Loading /> : (
          <div className="flex flex-col gap-3">
            {goals.map((g) => (
              <Card key={g.name}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{g.name}</h3>
                    {g.category && <p className="mt-0.5 text-xs text-text-tertiary">{g.category}</p>}
                  </div>
                  <GoalStatusBadge status={g.status} />
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-border-subtle">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(g.progressPct, 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-text-secondary">
                  {formatINR(g.currentAmount)} of {formatINR(g.targetAmount)} ({g.progressPct.toFixed(0)}%)
                </p>
              </Card>
            ))}
          </div>
        )}

        <SectionHeading icon={BarChart3}>Market Signals Track Record</SectionHeading>
        {trackRecordLoading ? <Loading /> : (
          <Card>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {Object.entries(trackRecord).map(([horizon, stats]) => (
                <div key={horizon} className="rounded-md border border-border-subtle p-3">
                  <p className="text-xs font-medium text-text-primary">{HORIZON_LABELS[horizon] || horizon}</p>
                  <p className="tabular-nums mt-1 text-lg font-bold text-positive">{stats.winRate.toFixed(0)}% win rate</p>
                  <p className="text-xs text-text-tertiary">{stats.sampleSize} signals recorded</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="mt-10 flex flex-col items-center gap-3 rounded-lg border border-border-subtle p-8 text-center">
          <p className="text-sm text-text-secondary">Like what you see? This is what FinanceAI looks like once it knows your real numbers.</p>
          <Link
            to={ROUTES.REGISTER}
            className="rounded-md bg-accent px-6 py-2.5 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
          >
            Create Your Account
          </Link>
        </div>
      </div>
    </div>
  );
}
