import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MarkdownContent } from "./MarkdownContent";

const SAMPLES = [
  "Plain sentence with no formatting.",
  "Key red flags for headache include:\n\n* **S**ystemic symptoms (fever, weight loss)\n* **N**eurological deficits\n* **O**nset (sudden, thunderclap)",
  "## First-line\n\n1. Amoxicillin 500 mg three times a day for 5 days\n2. Review at 48 hours\n\n> Check allergy status first.",
  "| Drug | Dose | Notes |\n| --- | --- | --- |\n| Ramipril | 2.5 mg once daily | Check U&Es at 2 weeks |\n| Amlodipine | 5 mg once daily | Ankle swelling |",
  "See [NICE NG136](https://www.nice.org.uk/guidance/ng136) and `eGFR`.\n\n- [x] Safety net\n- [ ] Follow-up\n\n~~Old advice~~",
  "Line one\nLine two\n\n---\n\nUnfinished **bold and a [[partial tag",
  "",
];

/** The markup each chat bubble produced before the shared component existed. */
const renderAnswerBubbleInline = (content: string) =>
  renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{ table: ({ ...props }) => <div className="table-scroll-wrapper"><table {...props} /></div> }}
    >
      {content}
    </ReactMarkdown>
  );

const renderPlainInline = (content: string) =>
  renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>);

describe("MarkdownContent", () => {
  it("renders answer bubbles exactly as the inline markdown did", () => {
    for (const sample of SAMPLES) {
      assert.equal(
        renderToStaticMarkup(<MarkdownContent content={sample} scrollableTables />),
        renderAnswerBubbleInline(sample)
      );
    }
  });

  it("renders question bubbles and tool results exactly as the inline markdown did", () => {
    for (const sample of SAMPLES) {
      assert.equal(renderToStaticMarkup(<MarkdownContent content={sample} />), renderPlainInline(sample));
    }
  });

  it("wraps tables for sideways scrolling only when asked", () => {
    const table = SAMPLES[3];
    assert.ok(renderToStaticMarkup(<MarkdownContent content={table} scrollableTables />).includes("table-scroll-wrapper"));
    assert.equal(renderToStaticMarkup(<MarkdownContent content={table} />).includes("table-scroll-wrapper"), false);
  });

  it("stays memoised so unchanged bubbles skip the markdown parse while an answer streams", () => {
    assert.equal((MarkdownContent as unknown as { $$typeof: symbol }).$$typeof, Symbol.for("react.memo"));
  });
});
