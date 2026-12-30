import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareCycles,
  mean,
  median,
  percentChange,
  summariseCycle,
} from "./stats";
import { secondsToMinutes } from "./timer";
import type { QiaEntry } from "./types";

const entry = (
  cycle: "baseline" | "post",
  value: number,
  caseNumber: number
): QiaEntry => ({
  id: `${cycle}-${caseNumber}`,
  project_id: "p1",
  user_id: "u1",
  cycle,
  case_number: caseNumber,
  value_numeric: value,
  secondary_value: null,
  category_label: null,
  note: null,
  logged_at: "2026-12-01T00:00:00.000Z",
});

describe("QIA statistical calculations", () => {
  it("returns nulls for empty samples", () => {
    assert.equal(mean([]), null);
    assert.equal(median([]), null);
    assert.deepEqual(summariseCycle([]), {
      n: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
    });
  });

  it("handles a single-item sample", () => {
    assert.equal(mean([4]), 4);
    assert.equal(median([4]), 4);
    assert.deepEqual(summariseCycle([4]), {
      n: 1,
      mean: 4,
      median: 4,
      min: 4,
      max: 4,
    });
  });

  it("computes mean, median, min and max for odd and even samples", () => {
    assert.equal(mean([1, 2, 3]), 2);
    assert.equal(median([1, 3, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 2.5);
    const stats = summariseCycle([8, 2, 5, 5]);
    assert.equal(stats.min, 2);
    assert.equal(stats.max, 8);
    assert.equal(stats.n, 4);
  });

  it("guards divide-by-zero and missing cycles in percentage change", () => {
    assert.equal(percentChange(0, 4), null);
    assert.equal(percentChange(null, 4), null);
    assert.equal(percentChange(10, 8), -20);
  });

  it("compares Cycle 1 and Cycle 2 and flags small samples", () => {
    const comparison = compareCycles(
      [entry("baseline", 10, 1), entry("baseline", 12, 2), entry("post", 8, 1)],
      { lowerIsBetter: true }
    );
    assert.equal(comparison.baseline.n, 2);
    assert.equal(comparison.post.n, 1);
    assert.equal(comparison.baseline.mean, 11);
    assert.equal(comparison.post.mean, 8);
    assert.equal(comparison.absoluteChange, -3);
    assert.equal(comparison.percentChange, (-3 / 11) * 100);
    assert.equal(comparison.improved, true);
    assert.match(comparison.sampleNote, /small/i);
  });

  it("does not invent a comparison when a cycle is empty", () => {
    const comparison = compareCycles([entry("baseline", 9, 1)], {
      lowerIsBetter: true,
    });
    assert.equal(comparison.post.n, 0);
    assert.equal(comparison.absoluteChange, null);
    assert.equal(comparison.percentChange, null);
    assert.match(comparison.sampleNote, /Cycle 2/);
  });

  it("shows compliance as a percentage and yes/n counts", () => {
    const comparison = compareCycles(
      [
        entry("baseline", 1, 1),
        entry("baseline", 0, 2),
        entry("post", 1, 1),
        entry("post", 1, 2),
      ],
      { lowerIsBetter: false, type: "compliance" }
    );
    assert.equal(comparison.compliance?.baselineYes, 1);
    assert.equal(comparison.compliance?.postPercent, 100);
    assert.equal(comparison.baselineHeadline, 0.5);
  });

  it("uses median as the duration headline", () => {
    const comparison = compareCycles(
      [entry("baseline", 4, 1), entry("baseline", 20, 2), entry("baseline", 6, 3), entry("post", 3, 1)],
      { lowerIsBetter: true, type: "duration" }
    );
    assert.equal(comparison.headlineLabel, "Median");
    assert.equal(comparison.baselineHeadline, 6);
  });

  it("converts stopwatch seconds into minutes", () => {
    assert.equal(secondsToMinutes(90), 1.5);
    assert.equal(secondsToMinutes(0), 0);
    assert.equal(secondsToMinutes(-4), 0);
  });
});
