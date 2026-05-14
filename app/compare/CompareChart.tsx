'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import type { SimulationResult } from '@/lib/domain/types';

const COLORS = ['#1E3A5F', '#1F6E3A', '#A33C2C', '#9A6B12', '#5E5A52'];

export function CompareChart({
  loaded,
  dates,
}: {
  loaded: Array<{ id: string; name: string; simulation: SimulationResult | null }>;
  dates: string[];
}) {
  // Stitch per-pipeline curves onto a common date axis (step-function).
  const series: Array<Record<string, number | string>> = dates.map((d) => ({ at: d }));
  for (const l of loaded) {
    if (!l.simulation) continue;
    const curve = l.simulation.pnlCurve;
    let curIdx = 0;
    let lastValue = 0;
    for (let i = 0; i < dates.length; i++) {
      while (curIdx < curve.length && curve[curIdx].at <= dates[i]) {
        lastValue = curve[curIdx].cumulative;
        curIdx++;
      }
      series[i][l.id] = lastValue;
    }
  }
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={series} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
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
        {loaded.map((l, i) => (
          <Line
            key={l.id}
            type="monotone"
            dataKey={l.id}
            name={l.name}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
