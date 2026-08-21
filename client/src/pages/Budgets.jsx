import { useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import BudgetCard from '../components/expenses/BudgetCard';
import { useBudgets, useSetBudget, useCopyBudgetsFromPreviousMonth } from '../hooks/useExpenses';
import { useCategoryNames } from '../hooks/useCategories';

export default function Budgets() {
  const { data, isLoading, isError, refetch } = useBudgets();
  const { data: categoryNames } = useCategoryNames();
  const setBudget = useSetBudget();
  const copyPrevious = useCopyBudgetsFromPreviousMonth();
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');

  if (isError) return <ErrorState message="Couldn't load your budgets." onRetry={refetch} />;

  const budgetedCategories = new Set((data?.budgets || []).map((b) => b.category));
  const availableCategories = (categoryNames || []).filter((c) => !budgetedCategories.has(c));

  const handleAddBudget = async (e) => {
    e.preventDefault();
    if (!newCategory || !newLimit) return;
    await setBudget.mutateAsync({ category: newCategory, limit: parseFloat(newLimit) });
    setNewCategory('');
    setNewLimit('');
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold text-text-primary">Budget Manager</h1>
        <button
          type="button"
          onClick={() => copyPrevious.mutate()}
          disabled={copyPrevious.isPending}
          className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
        >
          <Copy size={14} />
          {copyPrevious.isPending ? 'Copying…' : 'Copy from last month'}
        </button>
      </div>

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} shape="card" />)}
        </div>
      ) : data.budgets.length === 0 ? (
        <div className="mt-6">
          <Card tier="hero">
            <EmptyState message="No budgets set for this month yet." />
          </Card>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.budgets.map((b) => <BudgetCard key={b.category} {...b} />)}
        </div>
      )}

      {availableCategories.length > 0 && (
        <div className="mt-6">
          <Card tier="hero">
            <h3 className="mb-3 text-sm font-semibold text-text-primary">Add a budget</h3>
            <form onSubmit={handleAddBudget} className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[160px]">
                <label htmlFor="new-category" className="mb-1 block text-xs font-medium text-text-secondary">Category</label>
                <select
                  id="new-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                >
                  <option value="">Select…</option>
                  {availableCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="w-32">
                <label htmlFor="new-limit" className="mb-1 block text-xs font-medium text-text-secondary">Limit (₹)</label>
                <input
                  id="new-limit" type="number" min="0" step="1" value={newLimit} onChange={(e) => setNewLimit(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!newCategory || !newLimit || setBudget.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
              >
                <Plus size={14} /> Add
              </button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
