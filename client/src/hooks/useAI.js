import { useQuery, useMutation } from '@tanstack/react-query';
import * as aiApi from '../api/ai.api';
import { QUERY_KEYS } from '../constants/queryKeys';

// Cached server-side (once/IST day) — CLAUDE.md: insights staleTime 86400s.
export const useFinancialBrief = () =>
  useQuery({
    queryKey: QUERY_KEYS.FINANCIAL_BRIEF,
    queryFn: aiApi.getFinancialBrief,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });

// Portfolio analysis / expense suggestions are deliberately button-triggered
// (mutations, not auto-fetching queries) — each call spends 1 of the user's
// 30/day AI quota, so nothing calls Gemini without the user asking for it.
export const useAnalyzePortfolio = () => useMutation({ mutationFn: aiApi.analyzePortfolio });

export const useExpenseSuggestions = () => useMutation({ mutationFn: aiApi.getExpenseSuggestions });

export const useChat = () => useMutation({ mutationFn: ({ message, history }) => aiApi.chat(message, history) });

export const useChatCompare = () =>
  useMutation({ mutationFn: ({ message, history }) => aiApi.chatCompare(message, history) });

export const useCategorizeExpense = () => useMutation({ mutationFn: aiApi.categorizeExpense });

export const useAnalyzeStock = () => useMutation({ mutationFn: aiApi.analyzeStock });
