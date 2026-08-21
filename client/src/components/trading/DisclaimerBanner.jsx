import { AlertTriangle } from 'lucide-react';

// Permanently visible, not dismissible (§9 — "Disclaimers are visible, not
// buried") — algorithmic signals carry risk that needs to stay in view every
// time this page is used, not just the first time.
export default function DisclaimerBanner() {
  return (
    <div className="flex items-start gap-2 rounded-md border border-warning bg-warning-bg px-4 py-3 text-sm text-warning">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        These are AI-generated signals for educational purposes only. Not financial
        advice. Always do your own research before making investment decisions.
      </p>
    </div>
  );
}
