import apiClient from './client';

export const analyzePortfolio = async () => {
  const r = await apiClient.post('/ai/portfolio-analysis');
  return r.data.data; // { analysis, suggestion }
};

export const getExpenseSuggestions = async () => {
  const r = await apiClient.post('/ai/expense-suggestions');
  return r.data.data.suggestions;
};

// Sprint 7: returns { reply, action } — action is null unless Gemini proposed
// an AI Action, in which case it's already a validated 'proposed' AuditLog
// (see server/services/action.service.js's propose()), ready to confirm/undo.
export const chat = async (message, history = []) => {
  const r = await apiClient.post('/ai/chat', { message, history });
  return r.data.data; // { reply, action }
};

// Sprint 5: sends the same message to every configured AI provider at once —
// results is [{ provider, reply, error }], one entry per provider. Never
// proposes an AI Action (no sensible confirm UI for two possibly-different
// proposals), unlike the single-provider chat() above.
export const chatCompare = async (message, history = []) => {
  const r = await apiClient.post('/ai/chat/compare', { message, history });
  return r.data.data.results;
};

export const categorizeExpense = async (description) => {
  const r = await apiClient.post('/ai/categorize-expense', { description });
  return r.data.data.category;
};

export const getFinancialBrief = async () => {
  const r = await apiClient.get('/ai/financial-brief');
  return r.data.data; // { netWorth, healthScore, savingsRate, greeting, highlights }
};

// Sprint 6 — narrates real technical (RSI/MACD/MA) + fundamental (P/E, EPS,
// market cap...) data this codebase already computed; the AI provider only
// explains what the numbers mean, never calculates them itself.
export const analyzeStock = async (ticker) => {
  const r = await apiClient.post(`/ai/stock-analysis/${ticker}`);
  return r.data.data; // { ticker, currentPrice, technical, fundamentals, fundamentalSummary, technicalSummary, overallTake }
};
