import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import ErrorState from '../components/common/ErrorState';
import SettingsTabs from '../components/settings/SettingsTabs';
import { useTags, useCreateTag, useDeleteTag } from '../hooks/useTags';

export default function SettingsTags() {
  const { data: tags, isLoading, isError, refetch } = useTags();
  const createTag = useCreateTag();
  const deleteTag = useDeleteTag();
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    try {
      await createTag.mutateAsync(trimmed);
      setName('');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create tag.');
    }
  };

  const handleDelete = (id, tagName) => {
    if (window.confirm(`Remove tag "${tagName}"? It stays on any past transactions it's already attached to.`)) {
      deleteTag.mutate(id);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-text-primary">Settings</h1>
      <div className="mt-4"><SettingsTabs /></div>

      <div className="mt-6 max-w-lg">
        <Card tier="hero">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Manage tags</h3>
          <p className="mb-4 text-sm text-text-secondary">
            Tags are simple labels you can attach to any transaction from the Expenses page. Removing a tag
            here only affects future selection — it won't be stripped from transactions it's already on.
          </p>

          {error && (
            <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>
          )}

          {isError ? (
            <ErrorState message="Couldn't load tags." onRetry={refetch} />
          ) : isLoading ? (
            <div className="flex flex-col gap-2">{[1, 2].map((i) => <Skeleton key={i} shape="row" />)}</div>
          ) : tags.length === 0 ? (
            <p className="mb-4 text-sm text-text-tertiary">No tags yet — add one below.</p>
          ) : (
            <div className="mb-4 flex flex-col gap-2">
              {tags.map((tag) => (
                <div key={tag._id} className="flex items-center justify-between rounded-md border border-border-subtle px-3 py-2">
                  <span className="text-sm text-text-primary">{tag.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(tag._id, tag.name)}
                    aria-label={`Remove tag ${tag.name}`}
                    className="rounded-md p-1 text-text-tertiary transition-colors duration-fast hover:text-negative"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New tag name"
              maxLength={30}
              className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim() || createTag.isPending}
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
