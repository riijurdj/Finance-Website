import { useState } from 'react';
import { Plus, Pencil, Trash2, Wand2 } from 'lucide-react';
import Card from '../components/common/Card';
import Skeleton from '../components/common/Skeleton';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import CreateRuleModal from '../components/rules/CreateRuleModal';
import { useRules, useUpdateRule, useDeleteRule } from '../hooks/useRules';

function RuleRow({ rule, onEdit }) {
  const updateRule = useUpdateRule();
  const deleteRule = useDeleteRule();

  const handleDelete = () => {
    if (window.confirm(`Delete this rule ("When ${rule.whenText}...")?`)) {
      deleteRule.mutate(rule._id);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border-subtle py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-text-primary">
          When <span className="font-medium">&ldquo;{rule.whenText}&rdquo;</span> then categorize as{' '}
          <span className="font-medium">{rule.thenCategory}</span>
          {rule.thenTag && <> + tag <span className="font-medium">{rule.thenTag}</span></>}
        </p>
      </div>
      <button
        type="button"
        onClick={() => updateRule.mutate({ id: rule._id, data: { enabled: !rule.enabled } })}
        disabled={updateRule.isPending}
        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide ${
          rule.enabled ? 'bg-positive-bg text-positive' : 'bg-border-subtle text-text-tertiary'
        }`}
      >
        {rule.enabled ? 'Enabled' : 'Disabled'}
      </button>
      <button
        type="button"
        onClick={() => onEdit(rule)}
        aria-label="Edit rule"
        className="shrink-0 rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-text-primary"
      >
        <Pencil size={14} />
      </button>
      <button
        type="button"
        onClick={handleDelete}
        aria-label="Delete rule"
        className="shrink-0 rounded-md p-1.5 text-text-tertiary transition-colors duration-fast hover:text-negative"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

export default function Rules() {
  const { data: rules, isLoading, isError, refetch } = useRules();
  const [modalRule, setModalRule] = useState(undefined); // undefined = closed, null = create, object = edit

  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-semibold text-text-primary">
        <Wand2 size={20} className="text-accent" aria-hidden="true" /> Rules
      </h1>
      <p className="mt-1 text-sm text-text-secondary">
        Rules apply to new transactions only, after duplicate detection — they never rewrite past transactions.
      </p>

      <div className="mt-6">
        <Card tier="hero">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">Categorization rules</h3>
            <button
              type="button"
              onClick={() => setModalRule(null)}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97]"
            >
              <Plus size={13} aria-hidden="true" /> Create rule
            </button>
          </div>

          {isError ? (
            <ErrorState message="Couldn't load rules." onRetry={refetch} />
          ) : isLoading ? (
            <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <Skeleton key={i} shape="row" />)}</div>
          ) : rules.length === 0 ? (
            <EmptyState message="No rules yet." actionLabel="Create your first rule" onAction={() => setModalRule(null)} />
          ) : (
            <div>{rules.map((rule) => <RuleRow key={rule._id} rule={rule} onEdit={setModalRule} />)}</div>
          )}
        </Card>
      </div>

      {modalRule !== undefined && (
        <CreateRuleModal rule={modalRule} onClose={() => setModalRule(undefined)} />
      )}
    </div>
  );
}
