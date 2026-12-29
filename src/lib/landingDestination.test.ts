import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dashboardToolAction,
  landingDestination,
  signedInLandingPath,
} from "./landingDestination";

describe("signedInLandingPath", () => {
  it("opens chat tools on the dashboard", () => {
    assert.equal(signedInLandingPath("referral"), "/dashboard?tool=referral");
    assert.equal(signedInLandingPath("safety_netting"), "/dashboard?tool=safety_netting");
    assert.equal(signedInLandingPath("patient_friendly"), "/dashboard?tool=patient_friendly");
    assert.equal(signedInLandingPath("discharge_summary"), "/dashboard?tool=discharge_summary");
  });

  it("sends appraisal tools to the matching hub tab", () => {
    assert.equal(signedInLandingPath("psq"), "/psq?tab=psq");
    assert.equal(signedInLandingPath("msf"), "/psq?tab=msf");
    assert.equal(signedInLandingPath("tf"), "/psq?tab=tf");
  });

  it("sends capture and generic CTAs to the right start page", () => {
    assert.equal(signedInLandingPath("capture"), "/capture-learning");
    assert.equal(signedInLandingPath("new"), "/dashboard");
    assert.equal(signedInLandingPath("unknown"), "/dashboard");
  });
});

describe("landingDestination", () => {
  it("keeps the intended path through sign-in", () => {
    assert.equal(
      landingDestination("referral", false),
      `/auth?next=${encodeURIComponent("/dashboard?tool=referral")}`
    );
    assert.equal(
      landingDestination("psq", false),
      `/auth?next=${encodeURIComponent("/psq?tab=psq")}`
    );
  });
});

describe("dashboardToolAction", () => {
  it("opens known chat tools and redirects appraisal leftovers", () => {
    assert.deepEqual(dashboardToolAction("referral"), { type: "open-tool", tool: "referral" });
    assert.deepEqual(dashboardToolAction("psq"), { type: "redirect", href: "/psq?tab=psq" });
    assert.deepEqual(dashboardToolAction("msf"), { type: "redirect", href: "/psq?tab=msf" });
    assert.deepEqual(dashboardToolAction(null), { type: "none" });
  });
});
