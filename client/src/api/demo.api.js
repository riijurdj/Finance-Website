import apiClient from './client';

// GET-only, no auth — served from a fully static, in-memory fictional
// dataset (server/services/demo.service.js). Response shapes mirror their
// real authenticated counterparts exactly, so this file's job is purely the
// URL/unwrap mapping, nothing else.
export const getDashboard = async () => (await apiClient.get('/demo/dashboard')).data.data;
export const getHoldings = async () => (await apiClient.get('/demo/portfolio')).data.data.holdings;
export const getPortfolioHealth = async () => (await apiClient.get('/demo/portfolio/health')).data.data;
export const getBenchmarkComparison = async () => (await apiClient.get('/demo/portfolio/benchmark')).data.data;
export const getExpensesSummary = async () => (await apiClient.get('/demo/expenses/summary')).data.data;
export const getGoals = async () => (await apiClient.get('/demo/goals')).data.data.goals;
export const getFinancialBrief = async () => (await apiClient.get('/demo/ai/financial-brief')).data.data;
export const getSignalsTrackRecord = async () => (await apiClient.get('/demo/signals/track-record')).data.data;
