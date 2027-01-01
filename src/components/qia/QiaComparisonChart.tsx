"use client";

import { formatStat } from "@/lib/qia/stats";

type QiaComparisonChartProps = {
  baselineMean: number | null;
  postMean: number | null;
  unit: string;
  label?: string;
};

export const QiaComparisonChart = ({
  baselineMean,
  postMean,
  unit,
  label = "Mean",
}: QiaComparisonChartProps) => {
  const maxBar = Math.max(baselineMean ?? 0, postMean ?? 0, 0.01);
  const rows = [
    { label: `Cycle 1 baseline (${label.toLowerCase()})`, value: baselineMean },
    { label: `Cycle 2 re-measurement (${label.toLowerCase()})`, value: postMean },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const width = row.value === null ? 0 : Math.round((row.value / maxBar) * 100);
        return (
          <div key={row.label}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[var(--umbil-muted)]">{row.label}</span>
              <strong className="text-[var(--umbil-text)]">
                {formatStat(row.value)} {unit}
              </strong>
            </div>
            <div className="h-3 rounded-full bg-[var(--umbil-hover-bg)] overflow-hidden">
              <div
                className="h-3 rounded-full bg-[var(--umbil-brand-teal)]"
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
