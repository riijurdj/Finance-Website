import { useQuery } from '@tanstack/react-query';
import * as demoApi from '../api/demo.api';

// Static fictional data server-side — never refetches, no staleTime tuning needed.
const DEMO_QUERY_OPTS = { staleTime: Infinity, retry: 1 };

export const useDemoDashboard = () => useQuery({ queryKey: ['demo', 'dashboard'], queryFn: demoApi.getDashboard, ...DEMO_QUERY_OPTS });
export const useDemoHoldings = () => useQuery({ queryKey: ['demo', 'portfolio'], queryFn: demoApi.getHoldings, ...DEMO_QUERY_OPTS });
export const useDemoPortfolioHealth = () => useQuery({ queryKey: ['demo', 'portfolio-health'], queryFn: demoApi.getPortfolioHealth, ...DEMO_QUERY_OPTS });
export const useDemoBenchmark = () => useQuery({ queryKey: ['demo', 'benchmark'], queryFn: demoApi.getBenchmarkComparison, ...DEMO_QUERY_OPTS });
export const useDemoExpensesSummary = () => useQuery({ queryKey: ['demo', 'expenses-summary'], queryFn: demoApi.getExpensesSummary, ...DEMO_QUERY_OPTS });
export const useDemoGoals = () => useQuery({ queryKey: ['demo', 'goals'], queryFn: demoApi.getGoals, ...DEMO_QUERY_OPTS });
export const useDemoFinancialBrief = () => useQuery({ queryKey: ['demo', 'financial-brief'], queryFn: demoApi.getFinancialBrief, ...DEMO_QUERY_OPTS });
export const useDemoTrackRecord = () => useQuery({ queryKey: ['demo', 'track-record'], queryFn: demoApi.getSignalsTrackRecord, ...DEMO_QUERY_OPTS });
