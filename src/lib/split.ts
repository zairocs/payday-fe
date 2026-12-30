interface FillRow {
  locked: boolean;
  /** Changed by hand, so filling leaves it alone if it can. */
  edited: boolean;
}
export interface SplitRow extends FillRow {
  percent: number;
}

export const totalOf = (parts: number[]) => parts.reduce((sum, p) => sum + p, 0);
export const roundPercent = (percent: number) => Math.round(percent * 100) / 100;

/**
 * Spreads what is missing from, or over, a total and returns the new parts, as whole numbers. Takes
 * from spend buckets that weren't edited, then locked ones, and touches edited ones only when it has
 * to. Each keeps its size relative to the others.
 */
export function fillTo(total: number, rows: Array<FillRow & { part: number }>): number[] {
  const parts = rows.map((row) => Math.round(row.part));
  const missing = total - totalOf(parts);
  if (missing === 0) return parts;

  const tier = (row: FillRow) => (row.edited ? 2 : row.locked ? 1 : 0);
  for (const last of [0, 1, 2]) {
    const group = rows.flatMap((row, i) => (tier(row) <= last ? [i] : []));
    const before = totalOf(group.map((i) => parts[i]!));
    const after = before + missing;
    if (group.length === 0 || (after <= 0 && last < 2)) continue;

    for (const i of group) {
      parts[i] = Math.round(before > 0 ? (parts[i]! * after) / before : after / group.length);
    }
    // Rounding can leave a unit over; the largest bucket takes it.
    const largest = group.reduce((a, b) => (parts[b]! > parts[a]! ? b : a));
    parts[largest]! += total - totalOf(parts);
    break;
  }
  return parts;
}

/** The same for percentages, in the two decimals they are saved with. */
export function fillTo100(rows: SplitRow[]): number[] {
  return fillTo(
    10_000,
    rows.map((row) => ({ ...row, part: row.percent * 100 })),
  ).map((part) => part / 100);
}

/** Percentages for amounts, with two decimals and adding up to 100. */
export function percentsOf(amounts: number[]): number[] {
  const total = totalOf(amounts);
  return fillTo100(
    amounts.map((amount) => ({ percent: (amount / total) * 100, locked: false, edited: false })),
  );
}
