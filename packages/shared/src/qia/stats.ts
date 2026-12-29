import type { QiaCycle, QiaEntry, QiaMetricConfig } from "./types";

export type CycleStats = {
  n: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
};

export type CycleComparison = {
  baseline: CycleStats;
  post: CycleStats;
  absoluteChange: number | null;
  percentChange: number | null;
  improved: boolean | null;
  sampleNote: string;
};

const finiteValues = (values: number[]): number[] =>
  values.filter((value) => Number.isFinite(value));

export const mean = (values: number[]): number | null => {
  const clean = finiteValues(values);
  if (clean.length === 0) return null;
  const sum = clean.reduce((total, value) => total + value, 0);
  return sum / clean.length;
};

export const median = (values: number[]): number | null => {
  const clean = [...finiteValues(values)].sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  if (clean.length % 2 === 1) return clean[mid];
  return (clean[mid - 1] + clean[mid]) / 2;
};

export const minValue = (values: number[]): number | null => {
  const clean = finiteValues(values);
  if (clean.length === 0) return null;
  return Math.min(...clean);
};

export const maxValue = (values: number[]): number | null => {
  const clean = finiteValues(values);
  if (clean.length === 0) return null;
  return Math.max(...clean);
};

export const summariseCycle = (values: number[]): CycleStats => ({
  n: finiteValues(values).length,
  mean: mean(values),
  median: median(values),
  min: minValue(values),
  max: maxValue(values),
});

export const percentChange = (
  baselineMean: number | null,
  postMean: number | null
): number | null => {
  if (baselineMean === null || postMean === null) return null;
  if (baselineMean === 0) return null;
  return ((postMean - baselineMean) / Math.abs(baselineMean)) * 100;
};

export const valuesForCycle = (entries: QiaEntry[], cycle: QiaCycle): number[] =>
  entries
    .filter((entry) => entry.cycle === cycle)
    .map((entry) => Number(entry.value_numeric));

export const compareCycles = (
  entries: QiaEntry[],
  metric: Pick<QiaMetricConfig, "lowerIsBetter">
): CycleComparison => {
  const baseline = summariseCycle(valuesForCycle(entries, "baseline"));
  const post = summariseCycle(valuesForCycle(entries, "post"));
  const absoluteChange =
    baseline.mean === null || post.mean === null ? null : post.mean - baseline.mean;
  const pct = percentChange(baseline.mean, post.mean);

  let improved: boolean | null = null;
  if (absoluteChange !== null && absoluteChange !== 0) {
    improved = metric.lowerIsBetter ? absoluteChange < 0 : absoluteChange > 0;
  } else if (absoluteChange === 0) {
    improved = false;
  }

  let sampleNote = "Both cycles have logged cases.";
  if (baseline.n === 0 && post.n === 0) {
    sampleNote = "No cases have been logged yet.";
  } else if (baseline.n === 0) {
    sampleNote = "Cycle 1 has no cases, so a comparison cannot be calculated.";
  } else if (post.n === 0) {
    sampleNote = "Cycle 2 has no cases yet. Log re-measurement cases to compare.";
  } else if (baseline.n < 5 || post.n < 5) {
    sampleNote =
      "Sample sizes are small. Treat the change as a local observation, not a statistically significant result.";
  }

  return {
    baseline,
    post,
    absoluteChange,
    percentChange: pct,
    improved,
    sampleNote,
  };
};

export const formatStat = (value: number | null, digits = 2): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
};

export const formatPercent = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
};

export const runningMean = (values: number[]): number | null => mean(values);
