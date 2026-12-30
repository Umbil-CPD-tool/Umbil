import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { QiaReportPdf } from "../../components/qia/QiaReportPdf";
import { buildQiaReport, qiaReportToHtml } from "./report";
import { DEFAULT_METRIC_CONFIG, EMPTY_INTERVENTION, EMPTY_REFLECTION } from "./types";
import type { QiaEntry, QiaProject } from "./types";

const project: QiaProject = {
  id: "proj-1",
  user_id: "user-1",
  title: "Evaluating AI-Assisted Referral Writing Efficiency",
  template_key: "referral_writer",
  status: "completed",
  role_label: "GP",
  problem: "Referral letters take too long.",
  smart_aim: "Reduce median time by 20% in 4 weeks.",
  metric_config: DEFAULT_METRIC_CONFIG,
  target_sample_size: 10,
  intervention_details: {
    ...EMPTY_INTERVENTION,
    changeIntroduced: "Introduce Umbil Referral Writer into routine referral workflow",
    implementedOn: "2026-12-08",
  },
  reflection: {
    ...EMPTY_REFLECTION,
    dataShowed: "Median time fell after the change.",
    workedAndChallenges: "The template helped on routine letters.",
    sustainAndNext: "Keep using it for standard referrals.",
  },
  consent_shared: false,
  consent_at: null,
  consent_version: null,
  current_step: 7,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-20T00:00:00.000Z",
};

const entries: QiaEntry[] = [10, 12, 11].flatMap((value, index) => [
  {
    id: `b${index}`,
    project_id: "proj-1",
    user_id: "user-1",
    cycle: "baseline" as const,
    case_number: index + 1,
    value_numeric: value,
    secondary_value: null,
    category_label: null,
    note: null,
    logged_at: "2026-12-02T00:00:00.000Z",
  },
  {
    id: `p${index}`,
    project_id: "proj-1",
    user_id: "user-1",
    cycle: "post" as const,
    case_number: index + 1,
    value_numeric: value - 3,
    secondary_value: null,
    category_label: null,
    note: null,
    logged_at: "2026-12-12T00:00:00.000Z",
  },
]);

describe("QIA report PDF", () => {
  it("builds a print document and a non-empty PDF", async () => {
    const report = buildQiaReport({
      project,
      entries,
      clinicianName: "Alex Example",
    });
    const html = qiaReportToHtml(report);
    assert.match(html, /Quality Improvement Activity Report/);
    assert.match(html, /Cycle 1 vs Cycle 2/);
    assert.equal(html.includes("patient-identifiable"), true);
    assert.equal(html.includes("takes responsibility for the veracity"), true);
    assert.equal(html.includes("window.print"), false);

    const buffer = await renderToBuffer(<QiaReportPdf report={report} />);
    assert.equal(buffer.subarray(0, 4).toString(), "%PDF");
    assert.ok(buffer.length > 1000);
  });
});
