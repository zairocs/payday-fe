export interface SplitRow {
  percent: number;
  locked: boolean;
  /** Changed by hand, so filling leaves it alone if it can. */
  edited: boolean;
}

/** Percentages can carry more decimals than are shown, so allow for rounding. */
const TOLERANCE = 0.005;

export const totalOf = (percents: number[]) => percents.reduce((sum, p) => sum + p, 0);
export const isFull = (total: number) => Math.abs(total - 100) < TOLERANCE;
export const roundPercent = (percent: number) => Math.round(percent * 100) / 100;

/**
 * Spreads what is missing from, or over, 100% and returns the new percentages. Takes from spend
 * buckets that weren't edited, then locked ones, and touches edited ones only when it has to.
 * Each keeps its size relative to the others.
 */
export function fillTo100(rows: SplitRow[]): number[] {
  const percents = rows.map((row) => row.percent);
  const missing = 100 - totalOf(percents);
  if (Math.abs(missing) < 1e-9) return percents;

  const tier = (row: SplitRow) => (row.edited ? 2 : row.locked ? 1 : 0);
  for (const last of [0, 1, 2]) {
    const group = rows.flatMap((row, i) => (tier(row) <= last ? [i] : []));
    const before = totalOf(group.map((i) => percents[i]!));
    const after = before + missing;
    if (group.length === 0 || (after <= 0 && last < 2)) continue;

    for (const i of group) {
      percents[i] = roundPercent(
        before > 0 ? (percents[i]! * after) / before : after / group.length,
      );
    }
    // Rounding can leave a hundredth over; the largest bucket takes it.
    const largest = group.reduce((a, b) => (percents[b]! > percents[a]! ? b : a));
    percents[largest] = percents[largest]! + 100 - totalOf(percents);
    break;
  }
  return percents;
}
