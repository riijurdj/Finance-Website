import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useChartColors } from '../../hooks/useChartColors';
import { formatINR } from '../../utils/currency';

function GlassTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-ultrathin rounded-md px-3 py-2 text-xs">
      <p className="mb-1 font-medium text-text-primary">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }} className="tabular-nums">
          {p.name}: {formatINR(p.value)}
        </p>
      ))}
    </div>
  );
}

// Budget-vs-actual per category — `data` is the useBudgets() shape:
// [{ category, limit, spent }]. Rows with no budget set are skipped, they'd
// just render a bar with no reference point to compare against.
export default function CategoryBreakdownChart({ data, colorScopeRef }) {
  const colors = useChartColors(colorScopeRef);
  const rows = data.filter((d) => d.limit > 0).map((d) => ({ name: d.category, Budget: d.limit, Spent: d.spent }));

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-text-tertiary">Set a budget to see spend comparisons here.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 44)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={colors.borderSubtle} horizontal={false} />
        <XAxis type="number" tick={{ fill: colors.textSecondary, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={110} tick={{ fill: colors.textSecondary, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip content={<GlassTooltip />} cursor={{ fill: colors.borderSubtle }} />
        <Bar dataKey="Budget" fill={colors.neutral} fillOpacity={0.3} radius={4} isAnimationActive={false} />
        <Bar dataKey="Spent" fill={colors.accent} radius={4} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
