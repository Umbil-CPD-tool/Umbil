import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allowsAnalytics, isCookieConsentChoice } from "./cookieConsent";

describe("cookie consent", () => {
  it("only allows analytics after Accept All", () => {
    assert.equal(allowsAnalytics("all"), true);
    assert.equal(allowsAnalytics("essential"), false);
    assert.equal(allowsAnalytics(null), false);
  });

  it("accepts the two banner choices", () => {
    assert.equal(isCookieConsentChoice("all"), true);
    assert.equal(isCookieConsentChoice("essential"), true);
    assert.equal(isCookieConsentChoice("marketing"), false);
  });
});
