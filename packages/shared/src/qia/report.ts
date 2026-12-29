import { escapeQiaHtml as escapeHtml } from "./escapeHtml";
import { compareCycles, formatPercent, formatStat } from "./stats";
import { QIA_STATUS_LABELS, type QiaEntry, type QiaProject } from "./types";
import { getQiaTemplate } from "./templates";

export type QiaReport = {
  docTitle: string;
  clinicianName: string;
  roleLabel: string;
  dateRange: string;
  title: string;
  methodology: string;
  templateTitle: string;
  problem: string;
  smartAim: string;
  metricLabel: string;
  intervention: {
    changeIntroduced: string;
    implementedOn: string;
    peopleAndResources: string;
    earlyBarriers: string;
  };
  comparisonRows: { label: string; baseline: string; post: string }[];
  changeSummary: string;
  sampleNote: string;
  chart: { baselineMean: number; postMean: number; unit: string };
  caseLog: { cycle: string; caseNumber: number; value: string; note: string }[];
  reflection: { dataShowed: string; workedAndChallenges: string; sustainAndNext: string };
  footer: string;
};

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB");
};

export const qiaReportFileName = (title: string): string => {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
  return `Umbil_QIA_Report_${slug || "project"}`;
};

export const buildQiaReport = (input: {
  project: QiaProject;
  entries: QiaEntry[];
  clinicianName: string;
}): QiaReport => {
  const { project, entries, clinicianName } = input;
  const comparison = compareCycles(entries, project.metric_config);
  const template = getQiaTemplate(project.template_key);
  const unit = project.metric_config.unit;
  const dates = entries.map((entry) => entry.logged_at).sort();
  const start = dates[0] ? formatDate(dates[0]) : formatDate(project.created_at);
  const end = dates[dates.length - 1]
    ? formatDate(dates[dates.length - 1])
    : formatDate(project.updated_at);

  return {
    docTitle: qiaReportFileName(project.title),
    clinicianName: clinicianName || "Clinician",
    roleLabel: project.role_label || "Clinician",
    dateRange: `${start} – ${end}`,
    title: project.title,
    methodology: "Two-Cycle QIA / PDSA",
    templateTitle: template.title,
    problem: project.problem || "Not recorded.",
    smartAim: project.smart_aim || "Not recorded.",
    metricLabel: `${project.metric_config.primaryLabel} (${unit})`,
    intervention: {
      changeIntroduced: project.intervention_details.changeIntroduced || "Not recorded.",
      implementedOn: project.intervention_details.implementedOn || "Not recorded.",
      peopleAndResources: project.intervention_details.peopleAndResources || "Not recorded.",
      earlyBarriers: project.intervention_details.earlyBarriers || "Not recorded.",
    },
    comparisonRows: [
      {
        label: "Sample count (n)",
        baseline: String(comparison.baseline.n),
        post: String(comparison.post.n),
      },
      {
        label: "Mean",
        baseline: formatStat(comparison.baseline.mean),
        post: formatStat(comparison.post.mean),
      },
      {
        label: "Median",
        baseline: formatStat(comparison.baseline.median),
        post: formatStat(comparison.post.median),
      },
      {
        label: "Minimum",
        baseline: formatStat(comparison.baseline.min),
        post: formatStat(comparison.post.min),
      },
      {
        label: "Maximum",
        baseline: formatStat(comparison.baseline.max),
        post: formatStat(comparison.post.max),
      },
    ],
    changeSummary: `Absolute change ${formatStat(comparison.absoluteChange)} ${unit}. Percentage change ${formatPercent(comparison.percentChange)}. Status: ${QIA_STATUS_LABELS[project.status]}.`,
    sampleNote: comparison.sampleNote,
    chart: {
      baselineMean: comparison.baseline.mean ?? 0,
      postMean: comparison.post.mean ?? 0,
      unit,
    },
    caseLog: entries
      .slice()
      .sort((a, b) => a.cycle.localeCompare(b.cycle) || a.case_number - b.case_number)
      .map((entry) => ({
        cycle: entry.cycle === "baseline" ? "Cycle 1" : "Cycle 2",
        caseNumber: entry.case_number,
        value: `${formatStat(Number(entry.value_numeric))} ${unit}`,
        note: entry.note || "—",
      })),
    reflection: {
      dataShowed: project.reflection.dataShowed || "Not recorded.",
      workedAndChallenges: project.reflection.workedAndChallenges || "Not recorded.",
      sustainAndNext: project.reflection.sustainAndNext || "Not recorded.",
    },
    footer:
      "This report contains self-logged quality improvement data. No patient-identifiable data (names, dates of birth, NHS/CHI numbers) should be included. Umbil is a clinical support tool; the clinician remains responsible for the accuracy of the QIA.",
  };
};

export const qiaReportToHtml = (report: QiaReport): string => {
  const maxBar = Math.max(report.chart.baselineMean, report.chart.postMean, 0.01);
  const baselineWidth = Math.round((report.chart.baselineMean / maxBar) * 100);
  const postWidth = Math.round((report.chart.postMean / maxBar) * 100);
  const rows = report.comparisonRows
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.baseline)}</td><td>${escapeHtml(row.post)}</td></tr>`
    )
    .join("");
  const cases = report.caseLog
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.cycle)}</td><td>${row.caseNumber}</td><td>${escapeHtml(row.value)}</td><td>${escapeHtml(row.note)}</td></tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(report.docTitle)}</title>
  <style>
    body { font-family: Georgia, serif; color: #1e293b; margin: 32px; line-height: 1.45; }
    h1 { font-size: 22px; margin-bottom: 4px; }
    h2 { font-size: 15px; border-left: 3px solid #1fb8cd; padding-left: 8px; margin-top: 22px; }
    .muted { color: #64748b; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border-bottom: 1px solid #e2e8f0; text-align: left; padding: 6px 4px; font-size: 13px; }
    .bar { background: #ccfbf1; height: 16px; margin: 6px 0 12px; }
    .bar > span { display: block; height: 16px; background: #0f766e; }
    footer { margin-top: 28px; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <h1>Quality Improvement Activity Report</h1>
  <p class="muted">${escapeHtml(report.clinicianName)} · ${escapeHtml(report.roleLabel)} · ${escapeHtml(report.dateRange)}</p>
  <p><strong>${escapeHtml(report.title)}</strong><br />${escapeHtml(report.methodology)} · ${escapeHtml(report.templateTitle)}</p>
  <h2>Problem statement</h2>
  <p>${escapeHtml(report.problem)}</p>
  <h2>SMART aim</h2>
  <p>${escapeHtml(report.smartAim)}</p>
  <h2>Methodology and intervention</h2>
  <p><strong>Measure:</strong> ${escapeHtml(report.metricLabel)}</p>
  <p><strong>Change introduced:</strong> ${escapeHtml(report.intervention.changeIntroduced)}</p>
  <p><strong>Date implemented:</strong> ${escapeHtml(report.intervention.implementedOn)}</p>
  <p><strong>People and resources:</strong> ${escapeHtml(report.intervention.peopleAndResources)}</p>
  <p><strong>Early barriers:</strong> ${escapeHtml(report.intervention.earlyBarriers)}</p>
  <h2>Cycle 1 vs Cycle 2</h2>
  <table>
    <thead><tr><th>Measure</th><th>Cycle 1</th><th>Cycle 2</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p>${escapeHtml(report.changeSummary)}</p>
  <p class="muted">${escapeHtml(report.sampleNote)}</p>
  <h2>Visual comparison (mean)</h2>
  <p>Cycle 1: ${escapeHtml(formatStat(report.chart.baselineMean))} ${escapeHtml(report.chart.unit)}</p>
  <div class="bar"><span style="width:${baselineWidth}%"></span></div>
  <p>Cycle 2: ${escapeHtml(formatStat(report.chart.postMean))} ${escapeHtml(report.chart.unit)}</p>
  <div class="bar"><span style="width:${postWidth}%"></span></div>
  <h2>Anonymised case log summary</h2>
  <table>
    <thead><tr><th>Cycle</th><th>Case</th><th>Value</th><th>Note</th></tr></thead>
    <tbody>${cases || "<tr><td colspan='4'>No cases logged.</td></tr>"}</tbody>
  </table>
  <h2>Reflection and next steps</h2>
  <p><strong>What the data showed:</strong> ${escapeHtml(report.reflection.dataShowed)}</p>
  <p><strong>What worked and challenges:</strong> ${escapeHtml(report.reflection.workedAndChallenges)}</p>
  <p><strong>Sustainability and next cycle:</strong> ${escapeHtml(report.reflection.sustainAndNext)}</p>
  <footer>${escapeHtml(report.footer)}</footer>
</body>
</html>`;
};
