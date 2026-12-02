import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderCpdPdf } from "./renderCpdPdf";

const entry = {
  id: "entry-1",
  timestamp: "2026-11-15T10:30:00.000Z",
  question: "What are the red flags for a headache?",
  answer: "Key red flags include:\n\n* **S**ystemic symptoms\n* **N**eurological deficits\n* Thunderclap onset",
  reflection: "I will ask about onset and pattern change in every headache consultation.",
  tags: ["Neurology", "Safety & Quality"],
  duration: 15,
};

const pdfHeader = async (blob: Blob) => Buffer.from(await blob.slice(0, 5).arrayBuffer()).toString("latin1");

describe("renderCpdPdf", () => {
  it("turns a learning log entry into a PDF file", async () => {
    const blob = await renderCpdPdf(entry);
    assert.equal(blob.type, "application/pdf");
    assert.equal(await pdfHeader(blob), "%PDF-");
    assert.ok(blob.size > 1000);
  });

  it("still renders an entry that has no reflection, tags, or duration", async () => {
    const blob = await renderCpdPdf({ id: "entry-2", timestamp: entry.timestamp, question: "Q", answer: "A" });
    assert.equal(await pdfHeader(blob), "%PDF-");
  });
});
