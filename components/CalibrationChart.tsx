'use client';

import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  CartesianGrid,
  ZAxis,
} from 'recharts';
import type { CalibrationBucket } from '@/lib/domain/types';

interface CalibrationChartProps {
  buckets: CalibrationBucket[];
  height?: number;
}

export function CalibrationChart({ buckets, height = 260 }: CalibrationChartProps) {
  const data = buckets.map((b) => ({
    x: b.avgPredicted,
    y: b.actualRate,
    count: b.count,
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid stroke="var(--border-soft)" strokeDasharray="2 4" />
        <XAxis
          type="number"
          dataKey="x"
          name="Predicted"
          domain={[0, 1]}
          stroke="var(--ink-mute)"
          fontSize={11}
          tickLine={false}
          axisLine={{ stroke: 'var(--border-firm)' }}
        />
        <YAxis
          type="number"
          dataKey="y"
          name="Actual"
          domain={[0, 1]}
          stroke="var(--ink-mute)"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <ZAxis type="number" dataKey="count" range={[60, 320]} />
        <Tooltip
          cursor={{ strokeDasharray: '2 4' }}
          formatter={(value, name) => {
            if (name === 'count') return [value, 'samples'];
            if (typeof value === 'number') return [value.toFixed(3), name];
            return [value, name];
          }}
        />
        <ReferenceLine
          segment={[
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ]}
          stroke="var(--border-firm)"
          strokeDasharray="3 3"
        />
        <Scatter data={data} fill="var(--accent)" fillOpacity={0.85} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
