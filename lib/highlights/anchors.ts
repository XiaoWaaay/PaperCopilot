import type { HighlightAnchor } from "@/types/domain";

export function buildHighlightAnchor(args: {
  quoteText: string;
  startOffset: number;
  endOffset: number;
  blockId: string;
  blockIndex: number;
  sourceText: string;
}): HighlightAnchor {
  return {
    blockId: args.blockId,
    blockIndex: args.blockIndex,
    startOffset: args.startOffset,
    endOffset: args.endOffset,
    quoteText: args.quoteText,
    contextBefore: args.sourceText.slice(Math.max(0, args.startOffset - 40), args.startOffset),
    contextAfter: args.sourceText.slice(args.endOffset, args.endOffset + 40),
  };
}

export function applyHighlightsToText(
  text: string,
  ranges: Array<{ id: string; color: string; startOffset: number; endOffset: number }>,
) {
  if (ranges.length === 0) {
    return [{ type: "plain" as const, text }];
  }

  const sorted = [...ranges].sort((a, b) => a.startOffset - b.startOffset);
  const parts: Array<
    | { type: "plain"; text: string }
    | { type: "highlight"; id: string; color: string; text: string }
  > = [];

  let cursor = 0;
  for (const range of sorted) {
    if (range.startOffset > cursor) {
      parts.push({ type: "plain", text: text.slice(cursor, range.startOffset) });
    }

    parts.push({
      type: "highlight",
      id: range.id,
      color: range.color,
      text: text.slice(range.startOffset, range.endOffset),
    });
    cursor = range.endOffset;
  }

  if (cursor < text.length) {
    parts.push({ type: "plain", text: text.slice(cursor) });
  }

  return parts;
}
