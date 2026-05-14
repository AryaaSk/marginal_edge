import { describe, it, expect } from 'vitest';
import { rawPnL, applyCommission, runSimulation } from '../lib/evaluation/simulation.ts';

describe('rawPnL — back/lay math', () => {
  it('BACK win: stake · (odds − 1)', () => {
    expect(rawPnL('BACK', 10, 2.5, 1)).toBe(15);
  });
  it('BACK lose: −stake', () => {
    expect(rawPnL('BACK', 10, 2.5, 0)).toBe(-10);
  });
  it('LAY win (event did not happen): +stake', () => {
    expect(rawPnL('LAY', 10, 2.5, 0)).toBe(10);
  });
  it('LAY lose (event happened): −stake · (odds − 1)', () => {
    expect(rawPnL('LAY', 10, 2.5, 1)).toBe(-15);
  });
  it('SKIP: zero', () => {
    expect(rawPnL('SKIP', 10, 2.5, 1)).toBe(0);
  });
  it('symmetric: back+lay on the same bet sums to zero', () => {
    for (const odds of [1.5, 2.0, 2.5, 5.0, 10.0]) {
      for (const outcome of [0, 1] as const) {
        const b = rawPnL('BACK', 10, odds, outcome);
        const l = rawPnL('LAY', 10, odds, outcome);
        expect(b + l).toBeCloseTo(0, 10);
      }
    }
  });
});

describe('applyCommission', () => {
  it('reduces positive P&L by the commission rate', () => {
    expect(applyCommission(10, 0.05)).toBeCloseTo(9.5, 10);
    expect(applyCommission(20, 0.02)).toBeCloseTo(19.6, 10);
  });
  it('does not touch negative or zero P&L', () => {
    expect(applyCommission(-10, 0.05)).toBe(-10);
    expect(applyCommission(0, 0.05)).toBe(0);
  });
});

describe('runSimulation', () => {
  // Build a tiny synthetic betting partition.
  const records = [
    { date: '2024-01-01', odds: 2.0, outcome: 1 }, // p=0.5 truth → 50/50
    { date: '2024-01-02', odds: 2.0, outcome: 0 },
    { date: '2024-01-03', odds: 3.0, outcome: 0 },
    { date: '2024-01-04', odds: 3.0, outcome: 1 },
  ];

  function makeArgs(modelP: (r: Record<string, unknown>) => number) {
    return {
      records,
      recordSummary: (r: Record<string, unknown>) => String(r.date),
      predict: modelP,
      decide: (
        prediction: { p: number },
        record: Record<string, unknown>,
      ): { action: 'BACK' | 'LAY' | 'SKIP'; stake: number } => {
        const odds = record.odds as number;
        const O = 1 / prediction.p;
        if (O < odds * 0.95) return { action: 'BACK', stake: 1 };
        if (O > odds * 1.05) return { action: 'LAY', stake: 1 };
        return { action: 'SKIP', stake: 0 };
      },
      extractOutcome: (r: Record<string, unknown>) => r.outcome as 0 | 1,
      extractOdds: (r: Record<string, unknown>) => r.odds as number,
      commission: 0.05,
      dateField: 'date',
      bootstrapSeed: 1,
    };
  }

  it('agreeing with market produces zero takes and zero P&L', () => {
    const r = runSimulation(makeArgs((rec) => 1 / (rec.odds as number)));
    expect(r.numBets).toBe(0);
    expect(r.totalPnL.mean).toBe(0);
  });

  it('overconfident model (always p=0.99) backs everything and loses heavily', () => {
    const r = runSimulation(makeArgs(() => 0.99));
    expect(r.numBets).toBe(4);
    // For our records, outcome=1 on records 0 and 3 (odds 2 and 3 respectively).
    // P&L per record:
    //   BACK 1 @ 2.0 win  → +1.0, commission → +0.95
    //   BACK 1 @ 2.0 lose → -1
    //   BACK 1 @ 3.0 lose → -1
    //   BACK 1 @ 3.0 win  → +2.0, commission → +1.90
    // Total = 0.95 - 1 - 1 + 1.90 = 0.85
    expect(r.totalPnL.mean).toBeCloseTo(0.85, 10);
  });

  it('records per-bet pnl entries and the cumulative curve', () => {
    const r = runSimulation(makeArgs(() => 0.99));
    expect(r.bets).toHaveLength(4);
    expect(r.pnlCurve).toHaveLength(4);
    const cum = r.pnlCurve[r.pnlCurve.length - 1].cumulative;
    expect(cum).toBeCloseTo(r.totalPnL.mean, 10);
  });

  it('per-record errors do not crash the simulation', () => {
    const r = runSimulation({
      ...makeArgs(() => 0.99),
      predict: (rec: Record<string, unknown>) => {
        if (rec.date === '2024-01-02') throw new Error('boom');
        return 0.99;
      },
    });
    expect(r.failedRecords).toHaveLength(1);
    expect(r.failedRecords[0].error).toContain('predict');
    expect(r.numBets).toBe(3);
  });
});
