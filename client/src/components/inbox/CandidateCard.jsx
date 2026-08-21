import { Check, X, Mail, FileText } from 'lucide-react';
import Card from '../common/Card';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';
import { useConfirmCandidate, useRejectCandidate } from '../../hooks/useInbox';

// Same semantic-badge treatment as SignalBadge/GoalStatusBadge (§6/§9).
const CONFIDENCE_STYLES = { high: 'bg-positive-bg text-positive', low: 'bg-warning-bg text-warning' };
const SOURCE_ICONS = { gmail: Mail, pdf: FileText };

export default function CandidateCard({
  _id, rawSource, extractedType, extractedAmount, extractedMerchant, extractedDate, suggestedCategory, confidence,
}) {
  const confirmCandidate = useConfirmCandidate();
  const rejectCandidate = useRejectCandidate();
  const busy = confirmCandidate.isPending || rejectCandidate.isPending;
  const SourceIcon = SOURCE_ICONS[rawSource] || Mail;

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-border-subtle text-text-tertiary"
            title={rawSource === 'pdf' ? 'From an uploaded statement' : 'From Gmail'}
          >
            <SourceIcon size={14} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-medium text-text-primary">{extractedMerchant || 'Unknown merchant'}</p>
            <p className="mt-0.5 text-xs text-text-tertiary">
              {formatIST(extractedDate)}{suggestedCategory ? ` · ${suggestedCategory}` : ''}
            </p>
          </div>
        </div>
        <span className={`shrink-0 rounded-sm px-2 py-1 text-[11px] font-medium uppercase tracking-wide ${CONFIDENCE_STYLES[confidence]}`}>
          {confidence} confidence
        </span>
      </div>

      <p className={`tabular-nums mt-3 text-lg font-bold ${extractedType === 'income' ? 'text-positive' : 'text-text-primary'}`}>
        {extractedType === 'income' ? '+' : '−'}{formatINR(extractedAmount)}
      </p>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => confirmCandidate.mutate(_id)}
          disabled={busy}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-transform duration-instant active:scale-[0.97] disabled:opacity-50"
        >
          <Check size={13} aria-hidden="true" /> Confirm
        </button>
        <button
          type="button"
          onClick={() => rejectCandidate.mutate(_id)}
          disabled={busy}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle disabled:opacity-50"
        >
          <X size={13} aria-hidden="true" /> Reject
        </button>
      </div>
    </Card>
  );
}
