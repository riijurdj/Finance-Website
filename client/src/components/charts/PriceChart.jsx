import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useChartColors } from '../../hooks/useChartColors';
import { formatINR } from '../../utils/currency';
import { formatIST } from '../../utils/date';

function GlassTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-ultrathin rounded-md px-3 py-2 text-xs">
      <p className="mb-1 font-medium text-text-primary">{formatIST(label)}</p>
      <p className="tabular-nums text-text-primary">{formatINR(payload[0].value)}</p>
    </div>
  );
}

export default function PriceChart({ data, colorScopeRef }) {
  const colors = useChartColors(colorScopeRef);
  const rows = data.map((d) => ({ date: d.date, close: d.close }));
  const isUp = rows.length > 1 && rows[rows.length - 1].close >= rows[0].close;
  const lineColor = isUp ? colors.positive : colors.negative;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity={0.25} />
            <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={colors.borderSubtle} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(d) => formatIST(d, { day: undefined, year: undefined })}
          tick={{ fill: colors.textSecondary, fontSize: 12 }}
          axisLine={{ stroke: colors.borderSubtle }}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis
          domain={['auto', 'auto']}
          tickFormatter={(v) => formatINR(v)}
          tick={{ fill: colors.textSecondary, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          width={70}
        />
        <Tooltip content={<GlassTooltip />} />
        <Area type="monotone" dataKey="close" stroke={lineColor} strokeWidth={2} fill="url(#priceFill)" isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
