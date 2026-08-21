import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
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

export default function CashFlowChart({ data, colorScopeRef }) {
  const colors = useChartColors(colorScopeRef);

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={colors.borderSubtle} vertical={false} />
        <XAxis dataKey="month" tick={{ fill: colors.textSecondary, fontSize: 12 }} axisLine={{ stroke: colors.borderSubtle }} tickLine={false} />
        <YAxis tick={{ fill: colors.textSecondary, fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<GlassTooltip />} />
        <Line type="monotone" dataKey="income" name="Income" stroke={colors.positive} strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="expense" name="Expense" stroke={colors.negative} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
