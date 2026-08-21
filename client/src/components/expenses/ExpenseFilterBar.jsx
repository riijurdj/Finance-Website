import { Search } from 'lucide-react';
import { useCategoryNames } from '../../hooks/useCategories';
import { usePointerTilt } from '../../hooks/usePointerTilt';

// Taller (py-3, was py-2) with an accent glow ring on focus instead of a
// plain border-color swap — matches the hero-tier cards' glow treatment so
// this bar doesn't read as flat/unthemed sitting right above them.
const inputClass =
  'rounded-md border border-border-subtle bg-bg-elevated px-3 py-3 text-sm text-text-primary transition-shadow duration-fast focus:border-accent focus:shadow-[0_0_0_3px_rgb(var(--color-accent)/0.18)] focus:outline-none';

export default function ExpenseFilterBar({ filters, onChange }) {
  const { data: categoryNames } = useCategoryNames();
  const tiltRef = usePointerTilt();
  const handleChange = (e) => onChange({ ...filters, [e.target.name]: e.target.value });

  return (
    <div
      ref={tiltRef}
      className="glass-thin glass-glow glass-tilt-card sticky top-14 z-10 flex flex-wrap gap-2 rounded-md p-4 md:top-0"
    >
      <div className="relative flex-1 min-w-[160px]">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-accent" />
        <input
          type="text" name="search" placeholder="Search description…"
          value={filters.search} onChange={handleChange}
          className={`${inputClass} w-full pl-10`}
        />
      </div>
      <select name="category" value={filters.category} onChange={handleChange} className={inputClass}>
        <option value="">All categories</option>
        {(categoryNames || []).map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
  );
}
