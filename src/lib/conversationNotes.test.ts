import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyWorkDecision,
  formatContinuityBlock,
  mergeConversationNote,
  parseWorkDecision,
  redactClinicalIdentifiers,
  selectRelatedNotes,
  wantsPriorWork,
  workTopics,
  type ConversationNote,
} from "@umbil/shared";

const note = (id: string, title: string, summary: string, updatedAt: string): ConversationNote => ({
  conversationId: id,
  title,
  summary,
  updatedAt,
});

describe("conversation notes", () => {
  it("strips emails, phones, and long identifiers from the saved note", () => {
    const merged = mergeConversationNote(
      null,
      "Email the patient ada@example.com on 07123 456789 about the article",
      "NHS 123 456 7890 was discussed. Reply stays short."
    );
    assert.match(merged?.summary ?? "", /\[email\]/);
    assert.match(merged?.summary ?? "", /\[phone\]/);
    assert.match(merged?.summary ?? "", /\[number\]/);
    assert.doesNotMatch(merged?.summary ?? "", /ada@example.com/);
    assert.equal(redactClinicalIdentifiers("CRP 45"), "CRP 45");
  });

  it("strips names, dates of birth, and postcodes without touching doses or ages", () => {
    const cleaned = redactClinicalIdentifiers(
      "Mr John Smith, DOB 12/03/1958, lives at 14 High Street, Glasgow G12 8QQ. NHS 943 476 5919. Age 68. Amoxicillin 500mg. CRP 45."
    );
    assert.doesNotMatch(cleaned, /John Smith/);
    assert.doesNotMatch(cleaned, /12\/03\/1958/);
    assert.doesNotMatch(cleaned, /G12 8QQ/);
    assert.doesNotMatch(cleaned, /943 476 5919/);
    assert.doesNotMatch(cleaned, /High Street/);
    assert.match(cleaned, /Age 68/);
    assert.match(cleaned, /Amoxicillin 500mg/);
    assert.match(cleaned, /CRP 45/);
    assert.equal(redactClinicalIdentifiers("Prepare the hospital discharge summary."), "Prepare the hospital discharge summary.");
  });

  it("leaves an ordinary clinical question unchanged", () => {
    const question = "When should a 68 year old with heart failure start an SGLT2 inhibitor?";
    assert.equal(redactClinicalIdentifiers(question), question);
  });

  it("keeps the original title and the latest point as the chat grows", () => {
    const first = mergeConversationNote(null, "Draft the editorial on continuity", "Open with the clinic story.");
    const second = mergeConversationNote(first, "Make the ending sharper", "End on the patient's question.");
    assert.match(second?.title ?? "", /editorial/);
    assert.match(second?.summary ?? "", /clinic story/);
    assert.match(second?.summary ?? "", /patient's question/);
  });

  it("puts the decision at the top and replaces an older one", () => {
    const first = applyWorkDecision("Asked: draft the article.", "Article on continuity of care. Open with a clinic story.");
    assert.match(first, /^Decision: Article on continuity of care/);
    const next = applyWorkDecision(first, "Article on continuity of care. End on a question.");
    assert.match(next, /^Decision: Article on continuity of care. End on a question/);
    assert.doesNotMatch(next, /clinic story/);
    const parsed = parseWorkDecision('{"work":"Editorial","decision":"Open with a clinic story"}');
    assert.match(parsed, /clinic story/);
    assert.equal(parseWorkDecision('{"work":"","decision":""}'), "");
  });

  it("opens earlier work only when the question refers to it", () => {
    assert.equal(wantsPriorWork("What did we decide about the editorial?"), true);
    assert.equal(wantsPriorWork("Where did we leave the project?"), true);
    assert.equal(wantsPriorWork("What is the dose of amoxicillin?"), false);
  });

  it("finds the matching note and falls back to recent work for last week", () => {
    const notes = [
      note("a", "Editorial on continuity", "Decided to open with the clinic story.", "2026-10-20T10:00:00.000Z"),
      note("b", "Referral style", "Preferred a shorter letter.", "2026-10-25T10:00:00.000Z"),
    ];
    const found = selectRelatedNotes("What did we decide about the editorial?", notes, new Date("2026-10-26T12:00:00.000Z"));
    assert.equal(found[0]?.conversationId, "a");

    const recent = selectRelatedNotes("Where did we leave things last week?", notes, new Date("2026-10-26T12:00:00.000Z"));
    assert.equal(recent[0]?.conversationId, "b");
    assert.match(formatContinuityBlock(null, recent), /Do not copy details from one case into another/);
  });

  it("finds an article when they ask about the editorial", () => {
    const article = note("a", "Draft the article on continuity", "Open with the clinic story.", "2026-10-20T10:00:00.000Z");
    article.topics = workTopics(article.title, article.summary);
    const found = selectRelatedNotes("What did we decide about the editorial?", [article], new Date("2026-10-26T12:00:00.000Z"));
    assert.equal(found[0]?.conversationId, "a");
    assert.match(article.topics, /editorial/);
  });

  it("uses the latest matching piece of work when two editorials exist", () => {
    const notes = [
      note("old", "Editorial on SGLT2 inhibitors", "Lead with the eGFR threshold.", "2026-10-01T10:00:00.000Z"),
      note("new", "Draft the article on continuity", "Decided to open with a clinic story.", "2026-10-26T09:00:00.000Z"),
    ];
    const found = selectRelatedNotes("What did we decide about the editorial?", notes, new Date("2026-10-26T12:00:00.000Z"));
    assert.equal(found.length, 1);
    assert.equal(found[0]?.conversationId, "new");
  });
});
