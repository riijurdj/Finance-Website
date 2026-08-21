const FILTERS = ['ALL', 'BUY', 'SELL', 'HOLD'];

export default function SignalFilterBar({ active, onChange }) {
  return (
    <div className="flex gap-2">
      {FILTERS.map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onChange(f)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-fast ${
            active === f ? 'bg-accent text-white' : 'bg-border-subtle text-text-secondary hover:text-text-primary'
          }`}
        >
          {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
        </button>
      ))}
    </div>
  );
}
