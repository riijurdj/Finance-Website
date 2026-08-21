import { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../common/Modal';
import { useTags, useCreateTag } from '../../hooks/useTags';
import { useUpdateTransaction } from '../../hooks/useExpenses';

// Tag-only picker — deliberately never asks for a category, rule, or color.
// Selecting existing tags and typing one new tag name are the only two ways
// to change a transaction's tags here.
export default function TagPickerModal({ transactionId, currentTags, onClose }) {
  const { data: tags, isLoading } = useTags();
  const createTag = useCreateTag();
  const updateTransaction = useUpdateTransaction();
  const [selected, setSelected] = useState(currentTags || []);
  const [newTagName, setNewTagName] = useState('');
  const [error, setError] = useState(null);

  const toggleTag = (name) => {
    setSelected((prev) => (prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]));
  };

  const handleAddNewTag = async (e) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    try {
      const tag = await createTag.mutateAsync(trimmed);
      setSelected((prev) => (prev.includes(tag.name) ? prev : [...prev, tag.name]));
      setNewTagName('');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create tag.');
    }
  };

  const handleSave = async () => {
    setError(null);
    try {
      await updateTransaction.mutateAsync({ id: transactionId, data: { tags: selected } });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save tags.');
    }
  };

  return (
    <Modal title="Edit tags" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      {isLoading ? (
        <p className="text-sm text-text-tertiary">Loading tags…</p>
      ) : tags.length === 0 ? (
        <p className="mb-3 text-sm text-text-tertiary">No tags yet — create one below.</p>
      ) : (
        <div className="mb-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              key={tag._id}
              type="button"
              onClick={() => toggleTag(tag.name)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-fast ${
                selected.includes(tag.name)
                  ? 'border-accent bg-accent-subtle text-accent'
                  : 'border-border-subtle text-text-secondary hover:bg-border-subtle'
              }`}
            >
              {tag.name}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleAddNewTag} className="mb-4 flex gap-2">
        <input
          type="text"
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          placeholder="New tag name"
          maxLength={30}
          className="flex-1 rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newTagName.trim() || createTag.isPending}
          className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-3 py-2 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
        >
          <Plus size={13} aria-hidden="true" /> Add
        </button>
      </form>

      <button
        type="button"
        onClick={handleSave}
        disabled={updateTransaction.isPending}
        className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
      >
        {updateTransaction.isPending ? 'Saving…' : 'Save tags'}
      </button>
    </Modal>
  );
}
