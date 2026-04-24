"use client";

import { useState } from "react";
import { Bot, ChevronDown, ChevronUp, Highlighter, NotebookPen, Save } from "lucide-react";
import type { PdfSelection } from "@noxan/react-pdf-highlighter-extended";
import { DEFAULT_HIGHLIGHT_COLORS } from "@/lib/constants";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";

function reportPdfDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "C",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point pdf-scroll-jump
  fetch("/api/debug/pdf-scroll-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "pdf-scroll-jump",
      runId: "post-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

export function PdfSelectionTip({
  selection,
  translatedExcerpt,
  onCreate,
  onClose,
}: {
  selection: PdfSelection | null;
  translatedExcerpt: string;
  onCreate: (payload: {
    selection: PdfSelection;
    color: string;
    noteSummary: string;
    userQuestion: string;
    invokeAi: boolean;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [selectedColor, setSelectedColor] = useState(DEFAULT_HIGHLIGHT_COLORS[0]);
  const [noteSummary, setNoteSummary] = useState("");
  const [userQuestion, setUserQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [expandedSelection, setExpandedSelection] = useState(false);
  const [expandedTranslation, setExpandedTranslation] = useState(false);

  async function handleCreate(invokeAi: boolean) {
    if (!selection) {
      return;
    }

    reportPdfDebug("PdfSelectionTip:handleCreate", "selection tip submit", {
      invokeAi,
      selectionPage: selection.position.boundingRect.pageNumber,
      questionLength: userQuestion.length,
      noteLength: noteSummary.length,
    });
    setSubmitting(true);
    try {
      await onCreate({
        selection,
        color: selectedColor,
        noteSummary,
        userQuestion,
        invokeAi,
      });
      setNoteSummary("");
      setUserQuestion("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  if (!selection) {
    return null;
  }

  return (
    <div className="flex min-w-72 max-w-[min(92vw,30rem)] flex-col overflow-hidden rounded-[22px] border border-white/60 bg-white/96 shadow-[0_20px_80px_-35px_rgba(15,23,42,0.35)] backdrop-blur">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-3 text-xs font-semibold text-slate-500">
        <Highlighter className="h-3.5 w-3.5 text-violet-500" />
        选区操作
      </div>
      <div className="max-h-[min(78vh,720px)] space-y-3 overflow-y-auto px-3 py-3">
        <div className="rounded-2xl bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-600">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">选中文字</p>
            <button
              type="button"
              onClick={() => setExpandedSelection((current) => !current)}
              className="inline-flex items-center gap-1 text-xs text-slate-500"
            >
              {expandedSelection ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {expandedSelection ? "折叠" : "展开"}
            </button>
          </div>
          <div className={expandedSelection ? "max-h-64 overflow-y-auto pr-1" : "line-clamp-4"}>
            {selection.content.text || "当前选区"}
          </div>
        </div>
        {translatedExcerpt ? (
          <div className="rounded-2xl border border-violet-100 bg-violet-50 px-3 py-3 text-sm leading-6 text-violet-700">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-500">
                联动译文
              </p>
              <button
                type="button"
                onClick={() => setExpandedTranslation((current) => !current)}
                className="inline-flex items-center gap-1 text-xs text-violet-600"
              >
                {expandedTranslation ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {expandedTranslation ? "折叠" : "展开"}
              </button>
            </div>
            <div className={expandedTranslation ? "max-h-56 overflow-y-auto pr-1" : "line-clamp-4"}>
              {translatedExcerpt}
            </div>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          {DEFAULT_HIGHLIGHT_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setSelectedColor(color)}
              className="h-5 w-5 rounded-full border border-white"
              style={{
                backgroundColor: color,
                boxShadow:
                  selectedColor === color
                    ? `0 0 0 2px ${color}, 0 0 0 4px rgba(255,255,255,0.96)`
                    : "0 0 0 1px rgba(15,23,42,0.08)",
              }}
            />
          ))}
        </div>
        <textarea
          value={userQuestion}
          onChange={(event) => setUserQuestion(event.target.value)}
          placeholder="先输入你想了解什么，例如：这段方法和传统 Transformer 的差别是什么？"
          className="min-h-24 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-violet-400"
        />
        <textarea
          value={noteSummary}
          onChange={(event) => setNoteSummary(event.target.value)}
          placeholder="你也可以先写自己的人工批注总结，不调用 AI 也能保存。"
          className="min-h-24 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-violet-400"
        />
        <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
          <NotebookPen className="h-3.5 w-3.5 text-slate-400" />
          批注会保存原文位置、人工备注，以及可选的 AI 对话与后续复盘。
        </div>
      </div>
      <div className="grid gap-2 border-t border-slate-100 px-3 py-3">
        <button
          type="button"
          onClick={() => handleCreate(true)}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] px-4 py-2.5 text-sm font-medium text-white disabled:bg-slate-400"
        >
          <Bot className="h-4 w-4" />
          {submitting ? "处理中..." : "保存并调用 AI"}
        </button>
        <button
          type="button"
          onClick={() => handleCreate(false)}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 disabled:bg-slate-100"
        >
          <Save className="h-4 w-4" />
          {submitting ? "处理中..." : "仅保存人工批注"}
        </button>
        <button
          type="button"
          onClick={() => {
            reportPdfDebug("PdfSelectionTip:onClose", "selection tip cancel", {
              selectionPage: selection.position.boundingRect.pageNumber,
            });
            onClose();
          }}
          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600"
        >
          取消
        </button>
      </div>
    </div>
  );
}
