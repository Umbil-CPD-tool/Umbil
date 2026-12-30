import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import {
  formatMetricStat,
  type QiaEntry,
  type QiaMetricConfig,
} from "@umbil/shared";

import { useTheme } from "@/providers/ThemeProvider";
import { radii, spacing } from "@/theme/colors";
import { fonts } from "@/theme/typography";

type Props = {
  entries: QiaEntry[];
  metric: QiaMetricConfig;
  baselineHeadline: number | null;
};

type Point = {
  cycle: "baseline" | "post";
  caseNumber: number;
  label: string;
  plotValue: number;
  rawMet?: boolean;
};

/**
 * Native react-native-svg QI Run Chart plotting Cycle 1 -> "Change" divider -> Cycle 2
 * against the Cycle 1 baseline reference line.
 */
export const QiaRunChart = ({ entries, metric, baselineHeadline }: Props) => {
  const { colors } = useTheme();
  const [containerWidth, setContainerWidth] = useState(320);

  const baselineEntries = [...entries]
    .filter((e) => e.cycle === "baseline")
    .sort((a, b) => a.case_number - b.case_number);
  const postEntries = [...entries]
    .filter((e) => e.cycle === "post")
    .sort((a, b) => a.case_number - b.case_number);

  const points: Point[] = [];
  if (metric.type === "compliance") {
    let bMet = 0;
    baselineEntries.forEach((e, idx) => {
      const met = Number(e.value_numeric) === 1;
      if (met) bMet += 1;
      points.push({
        cycle: "baseline",
        caseNumber: e.case_number,
        label: `C1·${e.case_number}`,
        plotValue: (bMet / (idx + 1)) * 100,
        rawMet: met,
      });
    });
    let pMet = 0;
    postEntries.forEach((e, idx) => {
      const met = Number(e.value_numeric) === 1;
      if (met) pMet += 1;
      points.push({
        cycle: "post",
        caseNumber: e.case_number,
        label: `C2·${e.case_number}`,
        plotValue: (pMet / (idx + 1)) * 100,
        rawMet: met,
      });
    });
  } else {
    baselineEntries.forEach((e) => {
      points.push({
        cycle: "baseline",
        caseNumber: e.case_number,
        label: `C1·${e.case_number}`,
        plotValue: Number(e.value_numeric),
      });
    });
    postEntries.forEach((e) => {
      points.push({
        cycle: "post",
        caseNumber: e.case_number,
        label: `C2·${e.case_number}`,
        plotValue: Number(e.value_numeric),
      });
    });
  }

  if (points.length === 0) return null;

  const width = Math.max(260, containerWidth);
  const height = 210;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 26;
  const padBottom = 30;
  const plotW = Math.max(100, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;

  const values = points.map((p) => p.plotValue);
  const baselineRef =
    baselineHeadline === null
      ? null
      : metric.type === "compliance"
        ? baselineHeadline * 100
        : baselineHeadline;
  if (baselineRef !== null) values.push(baselineRef);

  const minVal = metric.type === "compliance" || metric.type === "score" ? 0 : Math.min(0, ...values);
  const rawMax =
    metric.type === "compliance"
      ? 100
      : metric.type === "score"
        ? 5
        : Math.max(...values, 1);
  const maxVal =
    metric.type === "compliance" || metric.type === "score"
      ? rawMax
      : rawMax + Math.max(1, rawMax * 0.12);
  const range = Math.max(0.001, maxVal - minVal);

  const xFor = (idx: number) =>
    points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW;
  const yFor = (val: number) => padTop + plotH - ((val - minVal) / range) * plotH;

  const splitIndex = baselineEntries.length;
  const hasSplit = baselineEntries.length > 0 && postEntries.length > 0;
  const splitX = hasSplit ? (xFor(splitIndex - 1) + xFor(splitIndex)) / 2 : null;

  const buildPath = (slice: Point[], offset: number) => {
    if (slice.length === 0) return "";
    return slice
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${xFor(offset + i).toFixed(1)} ${yFor(pt.plotValue).toFixed(1)}`)
      .join(" ");
  };

  const baselinePath = buildPath(points.slice(0, splitIndex), 0);
  const postPath = buildPath(points.slice(splitIndex), splitIndex);
  const ticks = [minVal, minVal + range / 2, maxVal];
  const labelStride = Math.max(1, Math.ceil(points.length / 7));

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
      onLayout={(e) => {
        const nextW = Math.floor(e.nativeEvent.layout.width - 20);
        if (nextW > 180 && nextW !== containerWidth) setContainerWidth(nextW);
      }}
    >
      <Text style={[styles.title, { color: colors.text }]}>
        {metric.type === "compliance"
          ? "QI Run Chart — Cumulative Compliance (%)"
          : `QI Run Chart — ${metric.primaryLabel} (${metric.unit})`}
      </Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        {metric.type === "compliance"
          ? "Running compliance % across Cycle 1 and Cycle 2. Green = Met, Red = Missed."
          : "Case-by-case trend across Cycle 1 and Cycle 2 against your baseline."}
      </Text>

      <Svg width={width} height={height}>
        {ticks.map((tick, i) => {
          const y = yFor(tick);
          return (
            <Line
              key={`grid-${i}`}
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke={colors.border}
              strokeWidth={1}
              strokeDasharray={i === 0 ? undefined : "3 3"}
            />
          );
        })}

        {ticks.map((tick, i) => (
          <SvgText
            key={`tick-${i}`}
            x={padLeft - 6}
            y={yFor(tick) + 4}
            fontSize={9}
            fill={colors.textMuted}
            textAnchor="end"
          >
            {metric.type === "compliance" ? `${Math.round(tick)}%` : tick.toFixed(tick >= 10 ? 0 : 1)}
          </SvgText>
        ))}

        {hasSplit && splitX !== null ? (
          <Rect
            x={splitX}
            y={padTop}
            width={Math.max(0, width - padRight - splitX)}
            height={plotH}
            fill={colors.primaryMuted}
            opacity={0.45}
          />
        ) : null}

        {baselineRef !== null ? (
          <>
            <Line
              x1={padLeft}
              y1={yFor(baselineRef)}
              x2={width - padRight}
              y2={yFor(baselineRef)}
              stroke="#64748b"
              strokeWidth={1.25}
              strokeDasharray="5 4"
            />
            <SvgText
              x={width - padRight - 2}
              y={Math.max(padTop + 10, yFor(baselineRef) - 5)}
              fontSize={9}
              fontWeight="600"
              fill={colors.textMuted}
              textAnchor="end"
            >
              Baseline {formatMetricStat(baselineHeadline, metric.type)}
              {metric.type === "compliance" ? "%" : ""}
            </SvgText>
          </>
        ) : null}

        {hasSplit && splitX !== null ? (
          <>
            <Line
              x1={splitX}
              y1={padTop - 4}
              x2={splitX}
              y2={height - padBottom}
              stroke="#f59e0b"
              strokeWidth={1.75}
              strokeDasharray="4 3"
            />
            <SvgText
              x={splitX}
              y={14}
              fontSize={9}
              fontWeight="700"
              fill="#d97706"
              textAnchor="middle"
            >
              Change introduced
            </SvgText>
          </>
        ) : null}

        {baselinePath ? (
          <Path d={baselinePath} fill="none" stroke="#64748b" strokeWidth={2.2} />
        ) : null}
        {postPath ? (
          <Path d={postPath} fill="none" stroke={colors.primary} strokeWidth={2.5} />
        ) : null}

        {points.map((pt, idx) => {
          const cx = xFor(idx);
          const cy = yFor(pt.plotValue);
          const fill =
            metric.type === "compliance"
              ? pt.rawMet
                ? "#10b981"
                : "#ef4444"
              : pt.cycle === "baseline"
                ? "#64748b"
                : colors.primary;
          const showLabel = idx % labelStride === 0 || idx === points.length - 1;
          return (
            <Circle
              key={`pt-${pt.cycle}-${pt.caseNumber}-${idx}`}
              cx={cx}
              cy={cy}
              r={4.2}
              fill={fill}
              stroke={colors.surface}
              strokeWidth={1.5}
            />
          );
        })}

        {points.map((pt, idx) => {
          const showLabel = idx % labelStride === 0 || idx === points.length - 1;
          if (!showLabel) return null;
          return (
            <SvgText
              key={`lbl-${pt.cycle}-${pt.caseNumber}-${idx}`}
              x={xFor(idx)}
              y={height - 10}
              fontSize={9}
              fill={colors.textMuted}
              textAnchor="middle"
            >
              {pt.label}
            </SvgText>
          );
        })}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: "#64748b" }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Cycle 1</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.legendText, { color: colors.textMuted }]}>Cycle 2</Text>
        </View>
        {metric.type === "compliance" ? (
          <>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: "#10b981" }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>Met</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: "#ef4444" }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>Missed</Text>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 10,
    marginTop: spacing.sm,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 2,
    marginBottom: 6,
    lineHeight: 15,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: fonts.medium,
    fontSize: 11,
  },
});
