'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';

interface PnLChartProps {
  /** [{ at: dateOrIndex, cumulative: pnl }, ...] */
  data: Array<{ at: string; cumulative: number }>;
  height?: number;
}

export function PnLChart({ data, height = 260 }: PnLChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid stroke="var(--border-soft)" strokeDasharray="2 4" vertical={false} />
        <XAxis
          dataKey="at"
          stroke="var(--ink-mute)"
          fontSize={11}
          tickLine={false}
          axisLine={{ stroke: 'var(--border-firm)' }}
          tickFormatter={(v) =>
            typeof v === 'string' && v.length >= 10 ? v.slice(2, 10) : String(v)
          }
        />
        <YAxis
          stroke="var(--ink-mute)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip />
        <ReferenceLine y={0} stroke="var(--border-firm)" strokeDasharray="2 4" />
        <Line
          type="monotone"
          dataKey="cumulative"
          stroke="var(--accent)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
