import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, Volume2 } from 'lucide-react';
import Card from '../common/Card';
import SignalBadge from './SignalBadge';
import RSIGauge from './RSIGauge';
import MACDIndicator from './MACDIndicator';

export default function SignalCard({ signal }) {
  const [expanded, setExpanded] = useState(false);
  const { ticker, signal: signalType, indicators, aiCommentary, error } = signal;

  return (
    <Card tier="hero">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-text-primary">{ticker}</p>
          {indicators && (
            <p className="tabular-nums text-xs text-text-tertiary">
              RSI {indicators.rsi != null ? indicators.rsi.toFixed(1) : '—'}
              {indicators.volumeSpike && (
                <span className="ml-2 inline-flex items-center gap-0.5 text-accent">
                  <Volume2 size={11} aria-hidden="true" /> Volume spike
                </span>
              )}
            </p>
          )}
        </div>
        <SignalBadge signal={signalType} />
      </div>

      {error && <p className="mt-3 text-xs text-text-tertiary">{error}</p>}

      {aiCommentary && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md bg-accent-subtle p-2 text-xs text-accent">
          <Sparkles size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
          {aiCommentary}
        </p>
      )}

      {indicators && (
        <>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium text-text-secondary transition-colors duration-fast hover:bg-border-subtle"
          >
            {expanded ? 'Hide indicators' : 'Show indicators'}
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {expanded && (
            <div className="mt-2 flex flex-col gap-4 border-t border-border-subtle pt-3">
              <RSIGauge rsi={indicators.rsi} />
              <MACDIndicator macd={indicators.macd} macdSignal={indicators.macdSignal} />
              <div className="flex justify-between text-xs text-text-secondary">
                <span>20MA: <span className="tabular-nums text-text-primary">{indicators.ma20 != null ? indicators.ma20.toFixed(2) : '—'}</span></span>
                <span>50MA: <span className="tabular-nums text-text-primary">{indicators.ma50 != null ? indicators.ma50.toFixed(2) : '—'}</span></span>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
