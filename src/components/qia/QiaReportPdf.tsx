import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { QiaReport } from "@/lib/qia/report";
import { formatStat } from "@/lib/qia/stats";

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 36,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#1e293b",
    lineHeight: 1.4,
  },
  header: {
    position: "absolute",
    top: 20,
    left: 36,
    right: 36,
    fontSize: 8,
    color: "#64748b",
  },
  title: { fontFamily: "Helvetica-Bold", fontSize: 18, color: "#0f172a", marginBottom: 8 },
  muted: { fontSize: 9, color: "#64748b", marginBottom: 12 },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    color: "#0f172a",
    borderLeftWidth: 3,
    borderLeftColor: "#1fb8cd",
    paddingLeft: 6,
    marginTop: 12,
    marginBottom: 6,
  },
  body: { fontSize: 10, marginBottom: 4 },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 4,
    marginBottom: 2,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 3,
  },
  cell: { flex: 1, fontSize: 9 },
  headerCell: { flex: 1, fontSize: 8, color: "#64748b", textTransform: "uppercase" },
  barTrack: { height: 10, backgroundColor: "#ccfbf1", marginBottom: 8 },
  barFill: { height: 10, backgroundColor: "#0f766e" },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    fontSize: 8,
    color: "#64748b",
  },
});

export const QiaReportPdf = ({ report }: { report: QiaReport }) => {
  const maxBar = Math.max(report.chart.baselineMean, report.chart.postMean, 0.01);
  const baselineWidth = `${Math.round((report.chart.baselineMean / maxBar) * 100)}%`;
  const postWidth = `${Math.round((report.chart.postMean / maxBar) * 100)}%`;

  return (
    <Document>
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.header} fixed>
          Umbil QIA report · {report.title}
        </Text>
        <Text style={styles.title}>Quality Improvement Activity Report</Text>
        <Text style={styles.muted}>
          {report.clinicianName} · {report.roleLabel} · {report.dateRange}
        </Text>
        <Text style={styles.body}>
          {report.title} · {report.methodology} · {report.templateTitle}
        </Text>

        <Text style={styles.sectionTitle}>Problem statement</Text>
        <Text style={styles.body}>{report.problem}</Text>
        <Text style={styles.sectionTitle}>SMART aim</Text>
        <Text style={styles.body}>{report.smartAim}</Text>

        <Text style={styles.sectionTitle}>Methodology and intervention</Text>
        <Text style={styles.body}>Measure: {report.metricLabel}</Text>
        <Text style={styles.body}>Change introduced: {report.intervention.changeIntroduced}</Text>
        <Text style={styles.body}>Date implemented: {report.intervention.implementedOn}</Text>
        <Text style={styles.body}>People and resources: {report.intervention.peopleAndResources}</Text>
        <Text style={styles.body}>Early barriers: {report.intervention.earlyBarriers}</Text>

        <Text style={styles.sectionTitle}>Cycle 1 vs Cycle 2</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.headerCell}>Measure</Text>
          <Text style={styles.headerCell}>Cycle 1</Text>
          <Text style={styles.headerCell}>Cycle 2</Text>
        </View>
        {report.comparisonRows.map((row) => (
          <View key={row.label} style={styles.tableRow} wrap={false}>
            <Text style={styles.cell}>{row.label}</Text>
            <Text style={styles.cell}>{row.baseline}</Text>
            <Text style={styles.cell}>{row.post}</Text>
          </View>
        ))}
        <Text style={styles.body}>{report.changeSummary}</Text>
        <Text style={styles.muted}>{report.sampleNote}</Text>

        <Text style={styles.sectionTitle}>Visual comparison ({report.chart.label.toLowerCase()})</Text>
        <Text style={styles.body}>
          Cycle 1: {formatStat(report.chart.baselineMean)} {report.chart.unit}
        </Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: baselineWidth }]} />
        </View>
        <Text style={styles.body}>
          Cycle 2: {formatStat(report.chart.postMean)} {report.chart.unit}
        </Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: postWidth }]} />
        </View>

        <Text style={styles.sectionTitle}>Anonymised case log summary</Text>
        <View style={styles.tableHeader} fixed>
          <Text style={styles.headerCell}>Cycle</Text>
          <Text style={styles.headerCell}>Case</Text>
          <Text style={styles.headerCell}>Value</Text>
          <Text style={styles.headerCell}>Secondary</Text>
          {report.showCategoryColumn ? <Text style={styles.headerCell}>Category</Text> : null}
          <Text style={styles.headerCell}>Note</Text>
        </View>
        {report.caseLog.map((row) => (
          <View key={`${row.cycle}-${row.caseNumber}`} style={styles.tableRow} wrap={false}>
            <Text style={styles.cell}>{row.cycle}</Text>
            <Text style={styles.cell}>{String(row.caseNumber)}</Text>
            <Text style={styles.cell}>{row.value}</Text>
            <Text style={styles.cell}>{row.secondary}</Text>
            {report.showCategoryColumn ? <Text style={styles.cell}>{row.category}</Text> : null}
            <Text style={styles.cell}>{row.note}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Reflection and next steps</Text>
        <Text style={styles.body}>What the data showed: {report.reflection.dataShowed}</Text>
        <Text style={styles.body}>What worked and challenges: {report.reflection.workedAndChallenges}</Text>
        <Text style={styles.body}>Sustainability and next cycle: {report.reflection.sustainAndNext}</Text>
        <Text style={styles.body}>How findings were shared with the team: {report.teamSharing}</Text>
        <Text style={styles.body}>Good practice maintained / follow-up: {report.practiceMaintained}</Text>
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${report.footer}  ·  Page ${pageNumber} of ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
};
