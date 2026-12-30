export type QiaImpactRow = {
  template_key: string;
  pct_change: number | null;
  secondary_baseline_mean: number | null;
  secondary_post_mean: number | null;
};

export type QiaImpactSummary = {
  opted_in: number;
  by_template: { template_key: string; count: number }[];
  mean_pct_change: number | null;
  median_pct_change: number | null;
  mean_balancing_delta: number | null;
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
};

export const summariseQiaImpact = (rows: QiaImpactRow[]): QiaImpactSummary => {
  const counts = new Map<string, number>();
  const pctChanges: number[] = [];
  const balancingDeltas: number[] = [];

  for (const row of rows) {
    counts.set(row.template_key, (counts.get(row.template_key) ?? 0) + 1);
    if (row.pct_change != null && Number.isFinite(Number(row.pct_change))) {
      pctChanges.push(Number(row.pct_change));
    }
    if (
      row.secondary_baseline_mean != null &&
      row.secondary_post_mean != null &&
      Number.isFinite(Number(row.secondary_baseline_mean)) &&
      Number.isFinite(Number(row.secondary_post_mean))
    ) {
      balancingDeltas.push(Number(row.secondary_post_mean) - Number(row.secondary_baseline_mean));
    }
  }

  return {
    opted_in: rows.length,
    by_template: [...counts.entries()]
      .map(([template_key, count]) => ({ template_key, count }))
      .sort((a, b) => b.count - a.count || a.template_key.localeCompare(b.template_key)),
    mean_pct_change:
      pctChanges.length === 0
        ? null
        : round1(pctChanges.reduce((sum, value) => sum + value, 0) / pctChanges.length),
    median_pct_change: (() => {
      const value = median(pctChanges);
      return value == null ? null : round1(value);
    })(),
    mean_balancing_delta:
      balancingDeltas.length === 0
        ? null
        : round1(balancingDeltas.reduce((sum, value) => sum + value, 0) / balancingDeltas.length),
  };
};
