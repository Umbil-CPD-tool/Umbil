import { QIA_SMALL_SAMPLE_N } from "./gating";
import type { QiaCycle, QiaEntry, QiaMetricConfig, QiaMetricType } from "./types";

export type CycleStats = {
  n: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
};

export type SecondaryComparison = {
  label: string;
  baselineMean: number | null;
  postMean: number | null;
};

export type CycleComparison = {
  baseline: CycleStats;
  post: CycleStats;
  headlineLabel: string;
  baselineHeadline: number | null;
  postHeadline: number | null;
  absoluteChange: number | null;
  percentChange: number | null;
  improved: boolean | null;
  sampleNote: string;
  secondary: SecondaryComparison | null;
  compliance: {
    baselineYes: number;
    postYes: number;
    baselinePercent: number | null;
    postPercent: number | null;
  } | null;
};

export type QiaMetricLike = Pick<QiaMetricConfig, "lowerIsBetter"> &
  Partial<Pick<QiaMetricConfig, "type" | "unit" | "secondaryLabel">>;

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
  baselineValue: number | null,
  postValue: number | null
): number | null => {
  if (baselineValue === null || postValue === null) return null;
  if (baselineValue === 0) return null;
  return ((postValue - baselineValue) / Math.abs(baselineValue)) * 100;
};

export const valuesForCycle = (entries: QiaEntry[], cycle: QiaCycle): number[] =>
  entries
    .filter((entry) => entry.cycle === cycle)
    .map((entry) => Number(entry.value_numeric));

export const secondaryValuesForCycle = (entries: QiaEntry[], cycle: QiaCycle): number[] =>
  entries
    .filter((entry) => entry.cycle === cycle && entry.secondary_value != null)
    .map((entry) => Number(entry.secondary_value));

export const metricDisplayScale = (type?: QiaMetricType): number =>
  type === "compliance" ? 100 : 1;

export const headlineLabelForMetric = (type?: QiaMetricType): string => {
  if (type === "duration") return "Median";
  if (type === "compliance") return "Compliance";
  return "Mean";
};

export const headlineValue = (
  stats: CycleStats,
  type?: QiaMetricType
): number | null => {
  if (type === "duration") return stats.median;
  return stats.mean;
};

export const displayMetricValue = (
  value: number | null,
  type?: QiaMetricType
): number | null => {
  if (value === null || !Number.isFinite(value)) return null;
  return value * metricDisplayScale(type);
};

export const compareCycles = (
  entries: QiaEntry[],
  metric: QiaMetricLike
): CycleComparison => {
  const baselineValues = valuesForCycle(entries, "baseline");
  const postValues = valuesForCycle(entries, "post");
  const baseline = summariseCycle(baselineValues);
  const post = summariseCycle(postValues);
  const baselineHeadline = headlineValue(baseline, metric.type);
  const postHeadline = headlineValue(post, metric.type);
  const scale = metricDisplayScale(metric.type);
  const absoluteChange =
    baselineHeadline === null || postHeadline === null
      ? null
      : (postHeadline - baselineHeadline) * scale;
  const pct = percentChange(baselineHeadline, postHeadline);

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
  } else if (baseline.n < QIA_SMALL_SAMPLE_N || post.n < QIA_SMALL_SAMPLE_N) {
    sampleNote =
      "Sample sizes are small. Treat the change as a local observation, not a statistically significant result.";
  }

  const secondaryBaseline = secondaryValuesForCycle(entries, "baseline");
  const secondaryPost = secondaryValuesForCycle(entries, "post");
  const secondary =
    metric.secondaryLabel && (secondaryBaseline.length > 0 || secondaryPost.length > 0)
      ? {
          label: metric.secondaryLabel,
          baselineMean: mean(secondaryBaseline),
          postMean: mean(secondaryPost),
        }
      : null;

  const compliance =
    metric.type === "compliance"
      ? {
          baselineYes: baselineValues.filter((value) => value === 1).length,
          postYes: postValues.filter((value) => value === 1).length,
          baselinePercent: displayMetricValue(baseline.mean, "compliance"),
          postPercent: displayMetricValue(post.mean, "compliance"),
        }
      : null;

  return {
    baseline,
    post,
    headlineLabel: headlineLabelForMetric(metric.type),
    baselineHeadline,
    postHeadline,
    absoluteChange,
    percentChange: pct,
    improved,
    sampleNote,
    secondary,
    compliance,
  };
};

export const formatStat = (value: number | null, digits = 2): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
};

export const formatMetricStat = (
  value: number | null,
  type?: QiaMetricType,
  digits = 2
): string => formatStat(displayMetricValue(value, type), digits);

export const formatPercent = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
};

export const runningMean = (values: number[]): number | null => mean(values);

export const runningHeadline = (
  values: number[],
  type?: QiaMetricType
): number | null => (type === "duration" ? median(values) : mean(values));

export const comparisonTableRows = (
  comparison: CycleComparison,
  metric: QiaMetricLike
): { label: string; baseline: string; post: string }[] => {
  if (metric.type === "compliance" && comparison.compliance) {
    return [
      {
        label: "Sample count (n)",
        baseline: String(comparison.baseline.n),
        post: String(comparison.post.n),
      },
      {
        label: "Yes / n",
        baseline: `${comparison.compliance.baselineYes} / ${comparison.baseline.n}`,
        post: `${comparison.compliance.postYes} / ${comparison.post.n}`,
      },
      {
        label: "Compliance",
        baseline:
          comparison.compliance.baselinePercent === null
            ? "—"
            : `${formatStat(comparison.compliance.baselinePercent, 1)}%`,
        post:
          comparison.compliance.postPercent === null
            ? "—"
            : `${formatStat(comparison.compliance.postPercent, 1)}%`,
      },
    ];
  }

  const rows = [
    {
      label: "Sample count (n)",
      baseline: String(comparison.baseline.n),
      post: String(comparison.post.n),
    },
    {
      label: "Median",
      baseline: formatMetricStat(comparison.baseline.median, metric.type),
      post: formatMetricStat(comparison.post.median, metric.type),
    },
    {
      label: "Mean",
      baseline: formatMetricStat(comparison.baseline.mean, metric.type),
      post: formatMetricStat(comparison.post.mean, metric.type),
    },
    {
      label: "Minimum",
      baseline: formatMetricStat(comparison.baseline.min, metric.type),
      post: formatMetricStat(comparison.post.min, metric.type),
    },
    {
      label: "Maximum",
      baseline: formatMetricStat(comparison.baseline.max, metric.type),
      post: formatMetricStat(comparison.post.max, metric.type),
    },
  ];

  if (comparison.secondary) {
    rows.push({
      label: comparison.secondary.label,
      baseline: formatStat(comparison.secondary.baselineMean),
      post: formatStat(comparison.secondary.postMean),
    });
  }

  return rows;
};
