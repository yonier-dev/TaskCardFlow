export interface ListCount {
  id: string;
  name: string;
  count: number;
}

export interface Metrics {
  total: number;
  rows: Array<ListCount & { relative: number }>;
  completed: null;
  inProgress: null;
}

export function projectMetrics(counts: readonly ListCount[]): Metrics {
  let total = 0;
  let maximum = 0;
  for (const { count } of counts) {
    total += count;
    maximum = Math.max(maximum, count);
  }
  return {
    total,
    rows: counts.map((row) => ({
      ...row,
      relative: maximum === 0 ? 0 : (100 * row.count) / maximum,
    })),
    completed: null,
    inProgress: null,
  };
}
