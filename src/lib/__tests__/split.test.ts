import { describe, expect, it } from 'vitest';
import { fillTo100, isFull, totalOf, type SplitRow } from '@/lib/split';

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
    expect(isFull(totalOf(thirds))).toBe(true);
    expect(totalOf(thirds)).toBeCloseTo(100, 9);
  });
});
