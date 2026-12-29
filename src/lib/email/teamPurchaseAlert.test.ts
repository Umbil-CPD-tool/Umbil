import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTeamPlanType, teamPurchaseAlertSubject } from "./teamPurchaseAlert";

describe("team purchase alerts", () => {
  it("only treats Team checkout plans as staff alerts", () => {
    assert.equal(isTeamPlanType("team_monthly"), true);
    assert.equal(isTeamPlanType("team_annual"), true);
    assert.equal(isTeamPlanType("pro_monthly"), false);
    assert.equal(isTeamPlanType("student_monthly"), false);
    assert.equal(isTeamPlanType(null), false);
  });

  it("names the plan in the staff subject line", () => {
    assert.equal(teamPurchaseAlertSubject("team_monthly"), "Umbil Team purchase: Team monthly");
    assert.equal(teamPurchaseAlertSubject("team_annual"), "Umbil Team purchase: Team annual");
  });
});
