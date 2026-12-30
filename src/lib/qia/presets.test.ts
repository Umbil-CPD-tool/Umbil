import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateSmartAim,
  getQiaStepGuide,
  inferCustomQiaPlan,
  QIA_CUSTOM_PRESETS,
} from "@umbil/shared";
import { buildQiaReport } from "./report";
import { normalizeMetricConfig } from "./normalize";

describe("QIA multidisciplinary presets & SMART checker", () => {
  it("provides multidisciplinary presets with valid metric configs", () => {
    assert.ok(QIA_CUSTOM_PRESETS.length >= 5);
    for (const preset of QIA_CUSTOM_PRESETS) {
      assert.ok(preset.title.length >= 5);
      assert.ok(preset.smartAim.length >= 30);
      assert.ok(preset.metricConfig.primaryLabel.length >= 3);
      assert.ok(preset.targetSampleSize >= 5);
    }
  });

  it("evaluates SMART aim completeness accurately", () => {
    const weak = evaluateSmartAim("Make referrals better");
    assert.ok(weak.score < 3);

    const strong = evaluateSmartAim(
      "Increase documented VTE risk assessment compliance within 24h to at least 90% within 4 weeks across 10 baseline and 10 post-intervention admissions."
    );
    assert.equal(strong.score, 5);
    assert.equal(strong.specific, true);
    assert.equal(strong.measurable, true);
    assert.equal(strong.achievable, true);
    assert.equal(strong.relevant, true);
    assert.equal(strong.timeBound, true);
  });

  it("infers compliance vs duration vs score plans from plain-English problem statements", () => {
    const vte = inferCustomQiaPlan(
      "Patients admitted to AMU often miss documented VTE risk assessments within 24 hours."
    );
    assert.equal(vte.metricType, "compliance");
    assert.equal(vte.lowerIsBetter, false);
    assert.match(vte.primaryLabel, /VTE/i);

    const clinicTime = inferCustomQiaPlan(
      "Triage handover takes too many minutes during busy morning clinics."
    );
    assert.equal(clinicTime.metricType, "duration");
    assert.equal(clinicTime.lowerIsBetter, true);
  });

  it("formats compliance case log entries as Yes/No in QIA reports instead of 1.00 %", () => {
    const report = buildQiaReport({
      clinicianName: "Nurse Alex",
      project: {
        id: "p1",
        user_id: "u1",
        title: "VTE Compliance",
        template_key: "custom",
        status: "remeasurement",
        role_label: "Ward Nurse",
        problem: "Missed VTE checks",
        smart_aim: "Reach 90% compliance in 4 weeks",
        metric_config: normalizeMetricConfig({
          type: "compliance",
          primaryLabel: "VTE assessment completed within 24h",
          unit: "%",
          lowerIsBetter: false,
          categoryQuickChips: ["Day shift", "Night shift"],
        }),
        target_sample_size: 10,
        intervention_details: {
          changeIntroduced: "Checklist",
          implementedOn: "2026-12-01",
          peopleAndResources: "Ward team",
          earlyBarriers: "",
        },
        reflection: {
          dataShowed: "Improved to 100%",
          workedAndChallenges: "Checklist helped",
          sustainAndNext: "Embed in huddle",
        },
        consent_shared: false,
        consent_at: null,
        consent_version: null,
        current_step: 7,
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-10T00:00:00.000Z",
      },
      entries: [
        {
          id: "e1",
          project_id: "p1",
          user_id: "u1",
          cycle: "baseline",
          case_number: 1,
          value_numeric: 1,
          secondary_value: 4,
          category_label: "Day shift",
          note: null,
          logged_at: "2026-12-01T10:00:00.000Z",
        },
        {
          id: "e2",
          project_id: "p1",
          user_id: "u1",
          cycle: "baseline",
          case_number: 2,
          value_numeric: 0,
          secondary_value: 2,
          category_label: "Night shift",
          note: null,
          logged_at: "2026-12-01T22:00:00.000Z",
        },
      ],
    });
    assert.equal(report.caseLog[0].value, "Yes");
    assert.equal(report.caseLog[1].value, "No");
  });

  it("adapts step guide copy to compliance vs Umbil impact templates", () => {
    const step2Compliance = getQiaStepGuide(2, "compliance", false);
    assert.match(step2Compliance.body, /Yes or No/i);
    assert.doesNotMatch(step2Compliance.body, /timer/i);

    const step7Custom = getQiaStepGuide(7, "compliance", false);
    assert.doesNotMatch(step7Custom.body, /anonymised Umbil impact/i);
  });
});
