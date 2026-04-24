import { describe, expect, it } from "vitest";
import { applyHighlightsToText, buildHighlightAnchor } from "@/lib/highlights/anchors";

describe("highlight helpers", () => {
  it("builds anchor with context", () => {
    const anchor = buildHighlightAnchor({
      quoteText: "innovation",
      startOffset: 10,
      endOffset: 20,
      blockId: "b1",
      blockIndex: 0,
      sourceText: "This is an innovation block for testing.",
    });

    expect(anchor.blockId).toBe("b1");
    expect(anchor.quoteText).toBe("innovation");
  });

  it("splits highlighted text into renderable parts", () => {
    const parts = applyHighlightsToText("abcdef", [
      { id: "h1", color: "#000", startOffset: 1, endOffset: 3 },
    ]);

    expect(parts).toHaveLength(3);
    expect(parts[1]).toMatchObject({ type: "highlight", text: "bc" });
  });
});
