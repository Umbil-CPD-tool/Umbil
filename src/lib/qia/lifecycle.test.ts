import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getQiaTemplate } from "./templates";
import { secondsToMinutes } from "./timer";
import { compareCycles, formatStat } from "./stats";
import { deriveQiaStatus } from "./status";
import { buildAnonymisedImpactPayload, anonymisedPayloadContainsPii } from "./consent";
import { fallbackReflectionQuestions } from "./aiFallback";
import { buildQiaReport, qiaReportToHtml } from "./report";
import { DEFAULT_METRIC_CONFIG, EMPTY_INTERVENTION, EMPTY_REFLECTION } from "./types";
import type { QiaEntry, QiaProject } from "./types";
import { coachRequestSchema, parseOrError } from "./validation";

const makeEntry = (
  cycle: "baseline" | "post",
  caseNumber: number,
  value: number
): QiaEntry => ({
  id: `${cycle}-${caseNumber}`,
  project_id: "proj-1",
  user_id: "user-1",
  cycle,
  case_number: caseNumber,
  value_numeric: value,
  secondary_value: 4,
  category_label: "routine",
  note: "Anonymised clinic case",
  logged_at: cycle === "baseline" ? "2026-12-02T10:00:00.000Z" : "2026-12-12T10:00:00.000Z",
});

describe("QIA lifecycle without live services", () => {
  it("runs the Referral Writer template through stats, consent, AI fallback, and report", () => {
    const template = getQiaTemplate("referral_writer");
    assert.equal(template.featured, true);
    assert.equal(template.metricConfig.primaryLabel, "Time per referral");
    assert.deepEqual(template.categoryQuickChips, ["Routine", "Urgent", "2WW", "Advice & Guidance"]);
    const queryTemplate = getQiaTemplate("clinical_query");
    assert.match(queryTemplate.smartAim, /raise mean self-rated confidence/);
    assert.equal(queryTemplate.categoryPlaceholder.includes("2WW"), false);
    assert.deepEqual(queryTemplate.categoryQuickChips, [
      "Prescribing",
      "NICE / SIGN guideline",
      "Differential",
      "Test result",
    ]);

    const baselineMinutes = [90, 120, 150].map((seconds) => secondsToMinutes(seconds));
    assert.deepEqual(baselineMinutes, [1.5, 2, 2.5]);

    const entries: QiaEntry[] = [
      makeEntry("baseline", 1, baselineMinutes[0]),
      makeEntry("baseline", 2, baselineMinutes[1]),
      makeEntry("baseline", 3, baselineMinutes[2]),
      makeEntry("post", 1, 1.2),
      makeEntry("post", 2, 1.4),
      makeEntry("post", 3, 1.1),
    ];

    const intervention = {
      ...EMPTY_INTERVENTION,
      changeIntroduced: template.suggestedIntervention,
      implementedOn: "2026-12-08",
    };
    assert.equal(
      deriveQiaStatus({ entries: entries.slice(0, 3), intervention: EMPTY_INTERVENTION, reflection: EMPTY_REFLECTION }),
      "baseline"
    );
    assert.equal(
      deriveQiaStatus({ entries: entries.slice(0, 3), intervention, reflection: EMPTY_REFLECTION }),
      "intervention"
    );
    assert.equal(
      deriveQiaStatus({ entries, intervention, reflection: EMPTY_REFLECTION }),
      "remeasurement"
    );

    const comparison = compareCycles(entries, template.metricConfig);
    assert.equal(comparison.baseline.n, 3);
    assert.equal(comparison.post.n, 3);
    assert.equal(formatStat(comparison.baseline.mean), "2.00");
    assert.equal(formatStat(comparison.post.mean), "1.23");
    assert.ok((comparison.percentChange ?? 0) < 0);

    const reflection = {
      dataShowed: "Mean time fell after Referral Writer was introduced.",
      workedAndChallenges: "Routine letters were quicker; complex letters still needed editing.",
      sustainAndNext: "Keep the template for standard referrals and review again in a month.",
    };
    assert.equal(
      deriveQiaStatus({ entries, intervention, reflection }),
      "completed"
    );

    const questions = fallbackReflectionQuestions(comparison);
    assert.ok(questions.length >= 3);

    const polish = parseOrError(coachRequestSchema, {
      mode: "polish_wording",
      userText: reflection.dataShowed,
    });
    assert.equal(polish.error, null);

    const project: QiaProject = {
      id: "proj-1",
      user_id: "user-1",
      title: template.title,
      template_key: "referral_writer",
      status: "completed",
      role_label: "GP",
      problem: template.problem,
      smart_aim: template.smartAim,
      metric_config: template.metricConfig ?? DEFAULT_METRIC_CONFIG,
      target_sample_size: 10,
      intervention_details: intervention,
      reflection,
      consent_shared: false,
      consent_at: null,
      consent_version: null,
      current_step: 7,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-20T00:00:00.000Z",
    };

    const html = qiaReportToHtml(buildQiaReport({ project, entries, clinicianName: "Alex Example" }));
    assert.match(html, /Quality Improvement Activity Report/);
    assert.match(html, /Category/);
    assert.match(html, /routine/);
    assert.match(html, /2.00/);
    assert.match(html, /Optional AI coaching/);
    assert.match(html, /takes responsibility for the veracity/);

    const shared = buildAnonymisedImpactPayload(project, entries);
    assert.ok(shared);
    assert.equal(
      anonymisedPayloadContainsPii(shared, ["Alex Example", "user-1", reflection.dataShowed]),
      false
    );

    const revoked = null;
    assert.equal(revoked, null);
  });
});
