import { useState } from 'react';
import Modal from '../common/Modal';
import { useAddGoal } from '../../hooks/useGoals';

export default function AddGoalModal({ onClose }) {
  const addGoal = useAddGoal();
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await addGoal.mutateAsync({
        name,
        targetAmount: parseFloat(targetAmount),
        currentAmount: currentAmount ? parseFloat(currentAmount) : undefined,
        targetDate: targetDate || undefined,
        monthlyContribution: monthlyContribution ? parseFloat(monthlyContribution) : undefined,
        category: category || undefined,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to add goal.');
    }
  };

  return (
    <Modal title="Add Goal" onClose={onClose}>
      {error && <p role="alert" className="mb-3 rounded-md bg-negative-bg px-3 py-2 text-sm text-negative">{error}</p>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="goal-name" className="mb-1 block text-xs font-medium text-text-secondary">Name</label>
          <input
            id="goal-name" type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emergency Fund"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label htmlFor="goal-target" className="mb-1 block text-xs font-medium text-text-secondary">Target (₹)</label>
            <input
              id="goal-target" type="number" required min="0.01" step="1" value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="goal-current" className="mb-1 block text-xs font-medium text-text-secondary">
              Current (₹) <span className="text-text-tertiary">(optional)</span>
            </label>
            <input
              id="goal-current" type="number" min="0" step="1" value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label htmlFor="goal-target-date" className="mb-1 block text-xs font-medium text-text-secondary">
              Target date <span className="text-text-tertiary">(optional)</span>
            </label>
            <input
              id="goal-target-date" type="date" value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="goal-monthly" className="mb-1 block text-xs font-medium text-text-secondary">
              Monthly contribution (₹) <span className="text-text-tertiary">(optional)</span>
            </label>
            <input
              id="goal-monthly" type="number" min="0" step="1" value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="goal-category" className="mb-1 block text-xs font-medium text-text-secondary">
            Category <span className="text-text-tertiary">(optional)</span>
          </label>
          <input
            id="goal-category" type="text" maxLength={50} value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Savings"
            className="w-full rounded-md border border-border-subtle bg-bg-elevated px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={addGoal.isPending || !name || !targetAmount}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          {addGoal.isPending ? 'Adding…' : 'Add Goal'}
        </button>
      </form>
    </Modal>
  );
}
