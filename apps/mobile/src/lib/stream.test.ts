import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseStreamPrefix, readTextStream, STREAM_UI_INTERVAL_MS } from "./stream";

const streamOf = (chunks: string[]) => {
  const encoder = new TextEncoder();
  let index = 0;
  return {
    body: new ReadableStream<Uint8Array>({
      pull(controller) {
        if (index >= chunks.length) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(chunks[index]));
        index += 1;
      },
    }),
  };
};

describe("parseStreamPrefix", () => {
  it("keeps a partial tool tag until the closing brackets arrive", () => {
    assert.deepEqual(parseStreamPrefix("[[TOOL:refer"), { content: "[[TOOL:refer" });
  });

  it("strips a finished tool tag", () => {
    assert.equal(parseStreamPrefix("[[TOOL:referral]]\n\nDear Colleague,").toolId, "referral");
    assert.equal(
      parseStreamPrefix("[[TOOL:referral]]\n\nDear Colleague,").content,
      "Dear Colleague,"
    );
  });

  it("strips a capture-learning action tag", () => {
    const parsed = parseStreamPrefix("[[ACTION:capture_learning]]\n\nOpening Capture learning.");
    assert.equal(parsed.action, "capture_learning");
    assert.equal(parsed.content, "Opening Capture learning.");
  });
});

describe("readTextStream", () => {
  it("always delivers the final text even when updates are throttled", async () => {
    const seen: string[] = [];
    const full = await readTextStream(
      streamOf(["Hel", "lo ", "world"]),
      (text) => seen.push(text),
      { minIntervalMs: 50 }
    );

    assert.equal(full, "Hello world");
    assert.equal(seen[seen.length - 1], "Hello world");
    assert.ok(seen.length >= 1);
    assert.ok(seen.length <= 3);
  });

  it("uses the same interval as the chat UI by default", () => {
    assert.equal(STREAM_UI_INTERVAL_MS, 32);
  });
});
