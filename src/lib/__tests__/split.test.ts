import { describe, expect, it } from 'vitest';
import { fillTo, fillTo100, percentsOf, totalOf, type SplitRow } from '@/lib/split';

const spend = (percent: number, edited = false): SplitRow => ({ percent, locked: false, edited });
const locked = (percent: number, edited = false): SplitRow => ({ percent, locked: true, edited });
const rounded = (rows: SplitRow[]) => fillTo100(rows).map((p) => Number(p.toFixed(2)));

describe('fillTo100', () => {
  it('gives what is left to unedited spend buckets, in proportion', () => {
    expect(rounded([spend(20, true), spend(10), spend(20), locked(40)])).toEqual([
      20, 13.33, 26.67, 40,
    ]);
  });

  it('takes the excess from spend buckets before locked ones', () => {
    expect(rounded([spend(40, true), spend(15), spend(5), locked(50)])).toEqual([40, 7.5, 2.5, 50]);
  });

  it('uses locked buckets when spend buckets can’t cover it', () => {
    const result = rounded([spend(60, true), spend(10), locked(70)]);
    expect(result[0]).toBe(60);
    expect(result[1]).toBe(5);
    expect(result[2]).toBe(35);
  });

  it('changes edited buckets only when there is nothing else', () => {
    expect(rounded([spend(100, true), locked(100, true)])).toEqual([50, 50]);
    expect(rounded([spend(0), locked(0)])).toEqual([100, 0]);
  });

  it('always reaches 100, whatever the rounding', () => {
    const thirds = fillTo100([spend(10), spend(10), spend(10)]);
    expect(totalOf(thirds)).toBeCloseTo(100, 9);
  });

  it('fills amounts without touching typed ones', () => {
    const row = (part: number, edited = false) => ({ part, locked: false, edited });
    expect(fillTo(7_500_000, [row(2_250_000), row(500_000, true), row(400_000)])).toEqual([
      5_943_396, 500_000, 1_056_604,
    ]);
  });
});

describe('percentsOf', () => {
  it('gives two decimals that add up to 100', () => {
    expect(percentsOf([500_000, 400_000, 6_600_000])).toEqual([6.67, 5.33, 88]);
    expect(percentsOf([1, 1, 1, 0])).toEqual([33.34, 33.33, 33.33, 0]);
  });
});
