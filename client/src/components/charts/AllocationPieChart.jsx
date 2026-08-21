import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useChartColors } from '../../hooks/useChartColors';
import { formatINR } from '../../utils/currency';

function GlassTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  return (
    <div className="glass-ultrathin rounded-md px-3 py-2 text-xs">
      <p className="font-medium text-text-primary">{name}</p>
      <p className="tabular-nums text-text-secondary">{formatINR(value)}</p>
    </div>
  );
}

export default function AllocationPieChart({ data, colorScopeRef }) {
  const colors = useChartColors(colorScopeRef);

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} isAnimationActive={false}>
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={colors.categorical[i % colors.categorical.length]} />
          ))}
        </Pie>
        <Tooltip content={<GlassTooltip />} />
        <Legend wrapperStyle={{ fontSize: 12, color: colors.textSecondary }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
