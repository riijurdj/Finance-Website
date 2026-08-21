import { useState } from 'react';
import Modal from '../common/Modal';
import { useAddRule, useUpdateRule } from '../../hooks/useRules';
import { useCategoryNames } from '../../hooks/useCategories';

export default function CreateRuleModal({ onClose, rule }) {
  const isEdit = Boolean(rule);
  const addRule = useAddRule();
  const updateRule = useUpdateRule();
  const { data: categoryNames } = useCategoryNames();
  const [form, setForm] = useState({
    whenText: rule?.whenText || '',
    thenCategory: rule?.thenCategory || '',
    thenTag: rule?.thenTag || '',
    enabled: rule?.enabled ?? true,
  });
  const [error, setError] = useState(null);
  const isPending = addRule.isPending || updateRule.isPending;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const payload = {
      whenText: form.whenText,
      thenCategory: form.thenCategory,
      thenTag: form.thenTag || undefined,
      enabled: form.enabled,
    };
    try {
      if (isEdit) {
        await updateRule.mutateAsync({ id: rule._id, data: payload });
      } else {
        await addRule.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || `Failed to ${isEdit ? 'update' : 'create'} rule.`);
    }
  };

  return (
    <Modal title={isEdit ? 'Edit rule' : 'Create rule'} onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="whenText" className="mb-1 block text-sm font-medium text-text-secondary">
            When merchant/description contains
          </label>
          <input
            id="whenText" name="whenText" type="text" required maxLength={100}
            placeholder="e.g. Swiggy"
            value={form.whenText} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="thenCategory" className="mb-1 block text-sm font-medium text-text-secondary">Then categorize as</label>
          <select
            id="thenCategory" name="thenCategory" required value={form.thenCategory} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          >
            <option value="">Select a category</option>
            {(categoryNames || []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="thenTag" className="mb-1 block text-sm font-medium text-text-secondary">And add tag (optional)</label>
          <input
            id="thenTag" name="thenTag" type="text" maxLength={30}
            placeholder="e.g. takeout"
            value={form.thenTag} onChange={handleChange}
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-text-secondary">
          <input type="checkbox" name="enabled" checked={form.enabled} onChange={handleChange} />
          Enabled
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create rule'}
        </button>
      </form>
    </Modal>
  );
}
