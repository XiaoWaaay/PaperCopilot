"use client";

import { DEFAULT_HIGHLIGHT_COLORS } from "@/lib/constants";

type SelectionState = {
  blockId: string;
  blockIndex: number;
  startOffset: number;
  endOffset: number;
  quoteText: string;
  panel: "original" | "translation";
  x: number;
  y: number;
};

export function TextSelectionToolbar({
  selection,
  selectedColor,
  onColorChange,
  onCreate,
}: {
  selection: SelectionState | null;
  selectedColor: string;
  onColorChange: (color: string) => void;
  onCreate: () => void;
}) {
  if (!selection) {
    return null;
  }

  return (
    <div
      className="fixed z-20 flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-lg"
      style={{ left: selection.x, top: selection.y }}
    >
      <div className="flex items-center gap-2">
        {DEFAULT_HIGHLIGHT_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            onClick={() => onColorChange(color)}
            className="h-5 w-5 rounded-full border border-white ring-offset-2"
            style={{
              backgroundColor: color,
              boxShadow:
                selectedColor === color
                  ? `0 0 0 2px ${color}, 0 0 0 4px rgba(255,255,255,0.95)`
                  : "0 0 0 1px rgba(15,23,42,0.08)",
            }}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
      >
        分析选中内容
      </button>
    </div>
  );
}
