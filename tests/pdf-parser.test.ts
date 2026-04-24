import { describe, expect, it } from "vitest";
import { splitIntoBlocks } from "@/lib/pdf/parser";

describe("splitIntoBlocks", () => {
  it("splits paragraphs by blank lines", () => {
    const result = splitIntoBlocks("Abstract\n\nFirst paragraph.\n\nSecond paragraph.");
    expect(result).toEqual(["Abstract", "First paragraph.", "Second paragraph."]);
  });
});
