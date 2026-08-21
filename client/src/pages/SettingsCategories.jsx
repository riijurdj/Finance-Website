import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import ErrorState from '../components/common/ErrorState';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useCategories, useCreateCategory, useDeleteCategory } from '../hooks/useCategories';

export default function SettingsCategories() {
  const { data, isLoading, isError, refetch } = useCategories();
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    try {
      await createCategory.mutateAsync(trimmed);
      setName('');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create category.');
    }
  };

  const handleDelete = (id, categoryName) => {
    if (window.confirm(`Remove category "${categoryName}"? Past transactions keep it, but it won't be selectable for new ones.`)) {
      deleteCategory.mutate(id);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 max-w-lg">
        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Manage categories</h3>
          <p className="mb-4 text-sm text-text-secondary">
            Add your own expense categories alongside the built-in ones. They show up everywhere a
            category is picked — Quick Add, Rules, Budgets, and CSV import.
          </p>

          {error && (
            <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>
          )}

          {isError ? (
            <ErrorState message="Couldn't load categories." onRetry={refetch} />
          ) : isLoading ? (
            <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}</div>
          ) : (
            <>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">Built-in</p>
              <div className="mb-4 flex flex-wrap gap-2">
                {data.builtIn.map((c) => (
                  <span key={c} className="rounded-full bg-border-subtle px-3 py-1 text-xs font-medium text-text-secondary">
                    {c}
                  </span>
                ))}
              </div>

              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-tertiary">Custom</p>
              {data.custom.length === 0 ? (
                <p className="mb-4 text-sm text-text-tertiary">No custom categories yet — add one below.</p>
              ) : (
                <div className="mb-4 flex flex-col gap-2">
                  {data.custom.map((category) => (
                    <div key={category._id} className="flex items-center justify-between rounded-md border border-border-subtle px-3 py-2">
                      <span className="text-sm text-text-primary">{category.name}</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(category._id, category.name)}
                        aria-label={`Remove category ${category.name}`}
                        className="rounded-md p-1 text-text-tertiary transition-colors duration-fast hover:text-negative"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New category name"
              maxLength={50}
              className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim() || createCategory.isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
            >
              <Plus size={14} aria-hidden="true" /> Add
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
