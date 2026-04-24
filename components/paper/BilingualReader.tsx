"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Columns2, Languages, Maximize2, Minimize2 } from "lucide-react";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { applyHighlightsToText } from "@/lib/highlights/anchors";
import { DEFAULT_HIGHLIGHT_COLORS } from "@/lib/constants";
import { HighlightUnderline } from "@/components/paper/HighlightUnderline";
import { HighlightNoteCard } from "@/components/paper/HighlightNoteCard";
import { TextSelectionToolbar } from "@/components/paper/TextSelectionToolbar";
import type { PaperSourceLanguage } from "@/types/domain";

type Block = {
  id: string;
  blockIndex: number;
  originalText: string;
  translatedText: string | null;
  sectionTitle: string | null;
};

type Highlight = {
  id: string;
  color: string;
  quoteText: string;
  anchorData: {
    blockId: string;
    blockIndex: number;
    startOffset: number;
    endOffset: number;
  };
  noteSummary?: string | null;
};

export function BilingualReader({
  paperId,
  sourceLanguage,
  blocks,
  highlights,
  onHighlightCreated,
  onHighlightUpdated,
  activeHighlightId,
  onHighlightClick,
  onActiveHighlightClear,
}: {
  paperId: string;
  sourceLanguage: PaperSourceLanguage;
  blocks: Block[];
  highlights: Highlight[];
  onHighlightCreated: (data: Highlight & { thread?: { id: string; title: string; type: "LOCAL" | "GLOBAL" | "GENERAL"; messages: Array<{ id: string; role: string; content: string }> } | null }) => void;
  onHighlightUpdated: (highlightId: string, patch: Partial<Highlight>) => void;
  activeHighlightId: string | null;
  onHighlightClick: (highlightId: string) => void;
  onActiveHighlightClear: () => void;
}) {
  const [selection, setSelection] = useState<{
    blockId: string;
    blockIndex: number;
    startOffset: number;
    endOffset: number;
    quoteText: string;
    panel: "original" | "translation";
    x: number;
    y: number;
  } | null>(null);
  const [selectedColor, setSelectedColor] = useState(DEFAULT_HIGHLIGHT_COLORS[0]);
  const [leftPaneRatio, setLeftPaneRatio] = useState(50);
  const [viewMode, setViewMode] = useState<"bilingual" | "original-only" | "translation-only">(
    sourceLanguage === "ZH" ? "original-only" : "bilingual",
  );

  const highlightsByBlock = useMemo(() => {
    return blocks.reduce<Record<string, Highlight[]>>((accumulator, block) => {
      accumulator[block.id] = highlights.filter((item) => item.anchorData.blockId === block.id);
      return accumulator;
    }, {});
  }, [blocks, highlights]);
  const activeHighlight = highlights.find((item) => item.id === activeHighlightId) ?? null;
  const showBilingual = viewMode === "bilingual" && sourceLanguage !== "ZH";

  function buildTranslatedRanges(block: Block, blockHighlights: Highlight[]) {
    const translatedText = block.translatedText || block.originalText;
    const originalLength = Math.max(block.originalText.length, 1);
    const translatedLength = Math.max(translatedText.length, 1);

    return blockHighlights.map((item) => ({
      id: item.id,
      color: item.color,
      startOffset: Math.max(
        0,
        Math.min(
          translatedLength - 1,
          Math.floor((item.anchorData.startOffset / originalLength) * translatedLength),
        ),
      ),
      endOffset: Math.max(
        1,
        Math.min(
          translatedLength,
          Math.ceil((item.anchorData.endOffset / originalLength) * translatedLength),
        ),
      ),
    }));
  }

  async function createHighlight() {
    if (!selection) {
      return;
    }

    const response = await fetch(`/api/papers/${paperId}/highlights`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
      },
      body: JSON.stringify({
        blockId: selection.blockId,
        blockIndex: selection.blockIndex,
        startOffset: selection.startOffset,
        endOffset: selection.endOffset,
        quoteText: selection.quoteText,
        color: selectedColor,
      }),
    });

    if (!response.ok) {
      setSelection(null);
      return;
    }

    const payload = (await response.json()) as {
      highlight: Highlight & {
        thread?: { id: string; title: string; type: "LOCAL" | "GLOBAL" | "GENERAL"; messages: Array<{ id: string; role: string; content: string }> } | null;
      };
    };
    onHighlightCreated(payload.highlight);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  }

  function handleMouseUp(
    block: Block,
    event: React.MouseEvent<HTMLDivElement>,
    panel: "original" | "translation",
  ) {
    const selectionValue = window.getSelection();
    const selectedText = selectionValue?.toString().trim();
    if (!selectionValue || !selectedText) {
      setSelection(null);
      return;
    }

    const range = selectionValue.getRangeAt(0);
    const container = event.currentTarget;
    const text = container.dataset.originalText || block.originalText;
    const startOffset = text.indexOf(selectedText);
    if (startOffset < 0) {
      setSelection(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    setSelection({
      blockId: block.id,
      blockIndex: block.blockIndex,
      startOffset,
      endOffset: startOffset + selectedText.length,
      quoteText: selectedText,
      panel,
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY - 48,
    });
  }

  function handleResize(direction: "grow-left" | "grow-right") {
    setViewMode("bilingual");
    setLeftPaneRatio((current) => {
      const next = direction === "grow-left" ? current + 10 : current - 10;
      if (next <= 15) {
        setViewMode("translation-only");
        return 12;
      }
      if (next >= 85) {
        setViewMode("original-only");
        return 88;
      }
      return Math.min(80, Math.max(20, next));
    });
  }

  return (
    <div className="relative space-y-5">
      <TextSelectionToolbar
        selection={selection}
        selectedColor={selectedColor}
        onColorChange={setSelectedColor}
        onCreate={createHighlight}
      />
      <div className="sticky top-4 z-10 flex flex-wrap items-center gap-3 rounded-[26px] border border-white/60 bg-white/85 px-4 py-3 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.35)] backdrop-blur">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
          <Languages className="h-3.5 w-3.5" />
          {sourceLanguage === "ZH" ? "检测为中文论文" : sourceLanguage === "EN" ? "检测为英文论文" : "检测为混合语言论文"}
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
          <Columns2 className="h-3.5 w-3.5" />
          {showBilingual ? "当前为双语对照" : viewMode === "original-only" ? "当前为原文独占" : "当前为译文独占"}
        </div>
        {sourceLanguage !== "ZH" ? (
          <>
            <button
              type="button"
              onClick={() => setViewMode("bilingual")}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300"
            >
              双语显示
            </button>
            <button
              type="button"
              onClick={() => setViewMode("original-only")}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300"
            >
              原文放大
            </button>
            <button
              type="button"
              onClick={() => setViewMode("translation-only")}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300"
            >
              译文放大
            </button>
          </>
        ) : null}
      </div>
      {blocks.map((block) => {
        const blockHighlights = highlightsByBlock[block.id] ?? [];
        const rendered = applyHighlightsToText(
          block.originalText,
          blockHighlights.map((item) => ({
            id: item.id,
            color: item.color,
            startOffset: item.anchorData.startOffset,
            endOffset: item.anchorData.endOffset,
          })),
        );
        const translatedText = block.translatedText || block.originalText;
        const translatedRendered = applyHighlightsToText(
          translatedText,
          buildTranslatedRanges(block, blockHighlights),
        );

        return (
          <article key={block.id} className="relative rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm">
            {block.sectionTitle ? <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-500">{block.sectionTitle}</p> : null}
            <div className="flex gap-4">
              {viewMode !== "translation-only" ? (
                <div
                  onMouseUp={(event) => handleMouseUp(block, event, "original")}
                  data-original-text={block.originalText}
                  className="rounded-2xl bg-slate-50 p-4 transition"
                  style={{ width: showBilingual ? `${leftPaneRatio}%` : "100%" }}
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Original</p>
                  <p className="text-sm leading-7 text-slate-800">
                    {rendered.map((part, index) =>
                      part.type === "plain" ? (
                        <span key={`${block.id}-${index}`}>{part.text}</span>
                      ) : (
                        <HighlightUnderline
                          key={part.id}
                          highlightId={part.id}
                          color={part.color}
                          text={part.text}
                          active={activeHighlightId === part.id}
                          onClick={onHighlightClick}
                        />
                      ),
                    )}
                  </p>
                </div>
              ) : null}

              {showBilingual ? (
                <div className="flex flex-col items-center justify-center gap-2 py-6">
                  <button
                    type="button"
                    onClick={() => handleResize("grow-left")}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("original-only")}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("translation-only")}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <Minimize2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResize("grow-right")}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <input
                    type="range"
                    min={20}
                    max={80}
                    step={1}
                    value={leftPaneRatio}
                    onChange={(event) => {
                      setViewMode("bilingual");
                      setLeftPaneRatio(Number(event.target.value));
                    }}
                    className="mt-2 h-28 accent-violet-600"
                    style={{ writingMode: "vertical-lr" }}
                  />
                </div>
              ) : null}

              {viewMode !== "original-only" && sourceLanguage !== "ZH" ? (
                <div
                  onMouseUp={(event) => handleMouseUp(block, event, "translation")}
                  data-original-text={block.translatedText || block.originalText}
                  className="rounded-2xl border border-slate-100 bg-white p-4 transition"
                  style={{ width: showBilingual ? `${100 - leftPaneRatio}%` : "100%" }}
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Translation</p>
                  <p className="text-sm leading-7 text-slate-700">
                    {translatedRendered.map((part, index) =>
                      part.type === "plain" ? (
                        <span key={`${block.id}-tr-${index}`}>{part.text}</span>
                      ) : (
                        <HighlightUnderline
                          key={`${part.id}-translation`}
                          highlightId={part.id}
                          color={part.color}
                          text={part.text}
                          active={activeHighlightId === part.id}
                          onClick={onHighlightClick}
                          showUnderline={false}
                        />
                      ),
                    )}
                  </p>
                </div>
              ) : null}
            </div>

            {activeHighlight?.anchorData.blockId === block.id ? (
              <div className="mt-4 flex justify-end">
                <div className="relative w-full max-w-md">
                  <div
                    className="absolute -left-8 top-6 h-px w-8"
                    style={{ backgroundColor: activeHighlight.color }}
                  />
                  <HighlightNoteCard
                    highlightId={activeHighlight.id}
                    color={activeHighlight.color}
                    noteSummary={activeHighlight.noteSummary}
                    onClose={onActiveHighlightClear}
                    onSaved={(nextValue) =>
                      onHighlightUpdated(activeHighlight.id, { noteSummary: nextValue })
                    }
                  />
                </div>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
