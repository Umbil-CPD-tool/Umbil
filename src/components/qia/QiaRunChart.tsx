"use client";

import type { QiaEntry, QiaMetricConfig } from "@/lib/qia/types";
import { formatMetricStat } from "@/lib/qia/stats";

type QiaRunChartProps = {
  entries: QiaEntry[];
  metric: QiaMetricConfig;
  baselineHeadline: number | null;
};

type Point = {
  xIndex: number;
  cycle: "baseline" | "post";
  caseNumber: number;
  displayValue: number;
  rawValue: number;
  label: string;
};

/**
 * NHS Making Data Count / IHI-style case-by-case QI Run Chart.
 * Plots Cycle 1 (Baseline) sequentially, a vertical "Intervention" divider,
 * and Cycle 2 (Re-measurement), overlaid with the Cycle 1 baseline reference line.
 */
export const QiaRunChart = ({
  entries,
  metric,
  baselineHeadline,
}: QiaRunChartProps) => {
  const baseline = entries
    .filter((e) => e.cycle === "baseline")
    .sort((a, b) => a.case_number - b.case_number);
  const post = entries
    .filter((e) => e.cycle === "post")
    .sort((a, b) => a.case_number - b.case_number);

  const isCompliance = metric.type === "compliance";

  const buildPoints = (): Point[] => {
    const out: Point[] = [];
    let idx = 0;

    let baseYes = 0;
    baseline.forEach((entry, i) => {
      const raw = Number(entry.value_numeric);
      if (isCompliance) {
        if (raw === 1) baseYes += 1;
        const cumPct = (baseYes / (i + 1)) * 100;
        out.push({
          xIndex: idx++,
          cycle: "baseline",
          caseNumber: entry.case_number,
          displayValue: cumPct,
          rawValue: raw,
          label: `Cycle 1 Case #${entry.case_number}: ${raw === 1 ? "Yes" : "No"} (running ${cumPct.toFixed(0)}%)`,
        });
      } else {
        out.push({
          xIndex: idx++,
          cycle: "baseline",
          caseNumber: entry.case_number,
          displayValue: raw,
          rawValue: raw,
          label: `Cycle 1 Case #${entry.case_number}: ${formatMetricStat(raw, metric.type)} ${metric.unit}`,
        });
      }
    });

    let postYes = 0;
    post.forEach((entry, i) => {
      const raw = Number(entry.value_numeric);
      if (isCompliance) {
        if (raw === 1) postYes += 1;
        const cumPct = (postYes / (i + 1)) * 100;
        out.push({
          xIndex: idx++,
          cycle: "post",
          caseNumber: entry.case_number,
          displayValue: cumPct,
          rawValue: raw,
          label: `Cycle 2 Case #${entry.case_number}: ${raw === 1 ? "Yes" : "No"} (running ${cumPct.toFixed(0)}%)`,
        });
      } else {
        out.push({
          xIndex: idx++,
          cycle: "post",
          caseNumber: entry.case_number,
          displayValue: raw,
          rawValue: raw,
          label: `Cycle 2 Case #${entry.case_number}: ${formatMetricStat(raw, metric.type)} ${metric.unit}`,
        });
      }
    });

    return out;
  };

  const points = buildPoints();
  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4 text-xs text-[var(--umbil-muted)]">
        Log at least 2 cases to see the case-by-case QI run chart across Cycle 1 and Cycle 2.
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const refValue =
    baselineHeadline === null
      ? null
      : isCompliance
        ? baselineHeadline * 100
        : baselineHeadline;

  const allY = points.map((p) => p.displayValue);
  if (refValue !== null) allY.push(refValue);

  const minY = isCompliance ? 0 : Math.min(0, ...allY);
  const maxY = isCompliance
    ? 100
    : metric.type === "score"
      ? 5
      : Math.max(...allY, 1) * 1.15;
  const spanY = Math.max(maxY - minY, 0.01);

  const xFor = (i: number) =>
    points.length === 1
      ? padLeft + plotW / 2
      : padLeft + (i / (points.length - 1)) * plotW;
  const yFor = (val: number) => padTop + plotH - ((val - minY) / spanY) * plotH;

  const basePts = points.filter((p) => p.cycle === "baseline");
  const postPts = points.filter((p) => p.cycle === "post");

  const toPolyline = (pts: Point[]) =>
    pts.map((p) => `${xFor(p.xIndex).toFixed(1)},${yFor(p.displayValue).toFixed(1)}`).join(" ");

  const dividerX =
    basePts.length > 0 && postPts.length > 0
      ? (xFor(basePts[basePts.length - 1].xIndex) + xFor(postPts[0].xIndex)) / 2
      : null;

  const yTicks = isCompliance
    ? [0, 50, 100]
    : metric.type === "score"
      ? [1, 3, 5]
      : [minY, minY + spanY / 2, maxY];

  const unitLabel = isCompliance ? "%" : metric.unit;

  return (
    <div className="rounded-xl border border-[var(--umbil-divider)] bg-[var(--umbil-bg)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--umbil-text)]">
            {isCompliance
              ? "QI Run Chart — Cumulative Compliance (%) Across Cycles"
              : `QI Run Chart — ${metric.primaryLabel} (${unitLabel})`}
          </h3>
          <p className="text-xs text-[var(--umbil-muted)]">
            Case-by-case progression before and after your PDSA change. Hover any point for details.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--umbil-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
            Cycle 1 (Baseline)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--umbil-brand-teal)]" />
            Cycle 2 (Post)
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[440px]"
          role="img"
          aria-label="QI run chart showing Cycle 1 baseline and Cycle 2 post-intervention cases"
        >
          {/* Horizontal grid & Y labels */}
          {yTicks.map((tick, idx) => {
            const y = yFor(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.12}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="currentColor"
                  opacity={0.65}
                >
                  {isCompliance ? `${Math.round(tick)}%` : tick.toFixed(tick >= 10 ? 0 : 1)}
                </text>
              </g>
            );
          })}

          {/* Baseline reference line */}
          {refValue !== null && (
            <g>
              <line
                x1={padLeft}
                y1={yFor(refValue)}
                x2={width - padRight}
                y2={yFor(refValue)}
                stroke="#64748b"
                strokeDasharray="4 4"
                strokeWidth={1.25}
                opacity={0.75}
              />
              <text
                x={width - padRight}
                y={Math.max(12, yFor(refValue) - 5)}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
              >
                Baseline {isCompliance ? `${refValue.toFixed(0)}%` : `${refValue.toFixed(1)} ${unitLabel}`}
              </text>
            </g>
          )}

          {/* Intervention vertical divider */}
          {dividerX !== null && (
            <g>
              <line
                x1={dividerX}
                y1={padTop}
                x2={dividerX}
                y2={height - padBottom}
                stroke="#f59e0b"
                strokeDasharray="4 3"
                strokeWidth={1.5}
              />
              <text
                x={dividerX}
                y={padTop - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#d97706"
              >
                Change introduced
              </text>
            </g>
          )}

          {/* Cycle 1 polyline */}
          {basePts.length >= 2 && (
            <polyline
              fill="none"
              stroke="#64748b"
              strokeWidth={2.2}
              points={toPolyline(basePts)}
            />
          )}

          {/* Cycle 2 polyline */}
          {postPts.length >= 2 && (
            <polyline
              fill="none"
              stroke="#1fb8cd"
              strokeWidth={2.5}
              points={toPolyline(postPts)}
            />
          )}

          {/* Data dots */}
          {points.map((p) => {
            const cx = xFor(p.xIndex);
            const cy = yFor(p.displayValue);
            const fill = isCompliance
              ? p.rawValue === 1
                ? "#10b981"
                : "#ef4444"
              : p.cycle === "baseline"
                ? "#64748b"
                : "#1fb8cd";
            return (
              <g key={`${p.cycle}-${p.caseNumber}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={4.5}
                  fill={fill}
                  stroke="var(--umbil-surface)"
                  strokeWidth={1.5}
                >
                  <title>{p.label}</title>
                </circle>
                {(points.length <= 24 || p.caseNumber === 1 || p.caseNumber % 5 === 0) && (
                  <text
                    x={cx}
                    y={height - 12}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="currentColor"
                    opacity={0.6}
                  >
                    {p.cycle === "baseline" ? `C1·${p.caseNumber}` : `C2·${p.caseNumber}`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {isCompliance && (
        <p className="mt-1 text-[11px] text-[var(--umbil-muted)]">
          Green dot = Yes (compliant) · Red dot = No (missed) · Line = running cumulative % within each cycle.
        </p>
      )}
    </div>
  );
};
