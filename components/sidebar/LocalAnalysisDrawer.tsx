"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, MessageSquareText, RefreshCw, Save, Square, CheckSquare, Trash2, X } from "lucide-react";
import { LocalAnalysisSummary } from "@/components/analysis/LocalAnalysisSummary";
import { ThreadChat } from "@/components/chat/ThreadChat";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";

function reportLocalAnalysisDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "C",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point local-analysis-chat
  fetch("/api/debug/local-analysis-chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "local-analysis-chat",
      runId: "pre-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

function reportLocalAnalysisLayoutJump(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "C",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point local-analysis-layout-jump
  fetch("/api/debug/local-analysis-layout-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "local-analysis-layout-jump",
      runId: "pre-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

type Highlight = {
  id: string;
  color: string;
  quoteText: string;
  noteSummary?: string | null;
};

type Thread = {
  id: string;
  title: string;
  messages: Array<{ id: string; role: string; content: string }>;
};

const LOCAL_ANALYSIS_DRAWER_WIDTH_KEY = "local-analysis-drawer-width";
const LOCAL_ANALYSIS_DRAWER_HEIGHT_KEY = "local-analysis-drawer-height";
const DEFAULT_LOCAL_ANALYSIS_DRAWER_WIDTH = 620;
const MIN_LOCAL_ANALYSIS_DRAWER_WIDTH = 520;
const MAX_LOCAL_ANALYSIS_DRAWER_WIDTH = 1100;
const DEFAULT_LOCAL_ANALYSIS_DRAWER_HEIGHT = 740;
const MIN_LOCAL_ANALYSIS_DRAWER_HEIGHT = 460;

export function LocalAnalysisDrawer({
  open,
  highlight,
  thread,
  onClose,
  onNoteSaved,
  onThreadMessagesChange,
}: {
  open: boolean;
  highlight: Highlight | null;
  thread: Thread | null;
  onClose: () => void;
  onNoteSaved: (highlightId: string, noteSummary: string) => void;
  onThreadMessagesChange?: (threadId: string, messages: Array<{ id: string; role: string; content: string }>) => void;
}) {
  reportLocalAnalysisDebug("LocalAnalysisDrawer:render", "drawer render", {
    open,
    highlightId: highlight?.id ?? null,
    threadId: thread?.id ?? null,
    threadMessages: thread?.messages.length ?? 0,
  });
  reportLocalAnalysisLayoutJump("LocalAnalysisDrawer:render", "drawer render", {
    open,
    highlightId: highlight?.id ?? null,
    threadId: thread?.id ?? null,
    threadMessages: thread?.messages.length ?? 0,
  });

  const [noteValue, setNoteValue] = useState(highlight?.noteSummary ?? "");
  const [saving, setSaving] = useState(false);
  const [localThread, setLocalThread] = useState<Thread | null>(thread);
  const [topPanelExpanded, setTopPanelExpanded] = useState(true);
  const [quoteExpanded, setQuoteExpanded] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [drawerWidth, setDrawerWidth] = useState(DEFAULT_LOCAL_ANALYSIS_DRAWER_WIDTH);
  const [drawerHeight, setDrawerHeight] = useState(DEFAULT_LOCAL_ANALYSIS_DRAWER_HEIGHT);
  const resizingRef = useRef(false);
  const resizingVerticalRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedWidth = window.localStorage.getItem(LOCAL_ANALYSIS_DRAWER_WIDTH_KEY);
    if (!savedWidth) {
      return;
    }

    const parsed = Number(savedWidth);
    if (Number.isFinite(parsed)) {
      setDrawerWidth(parsed);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(LOCAL_ANALYSIS_DRAWER_WIDTH_KEY, String(drawerWidth));
  }, [drawerWidth]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedHeight = window.localStorage.getItem(LOCAL_ANALYSIS_DRAWER_HEIGHT_KEY);
    if (!savedHeight) {
      setDrawerHeight(Math.min(DEFAULT_LOCAL_ANALYSIS_DRAWER_HEIGHT, window.innerHeight - 120));
      return;
    }

    const parsed = Number(savedHeight);
    if (Number.isFinite(parsed)) {
      setDrawerHeight(parsed);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(LOCAL_ANALYSIS_DRAWER_HEIGHT_KEY, String(drawerHeight));
  }, [drawerHeight]);

  useEffect(() => {
    setLocalThread(thread);
    reportLocalAnalysisLayoutJump("LocalAnalysisDrawer:syncLocalThread", "sync local thread from props", {
      incomingThreadId: thread?.id ?? null,
      incomingThreadMessages: thread?.messages.length ?? 0,
      currentLocalThreadId: localThread?.id ?? null,
      currentLocalThreadMessages: localThread?.messages.length ?? 0,
    }, "B");
  }, [thread]);

  useEffect(() => {
    setNoteValue(highlight?.noteSummary ?? "");
  }, [highlight?.id, highlight?.noteSummary]);
  const quotePreview = useMemo(() => {
    if (!highlight?.quoteText) {
      return "";
    }

    return highlight.quoteText.length > 180
      ? `${highlight.quoteText.slice(0, 180)}...`
      : highlight.quoteText;
  }, [highlight]);
  useEffect(() => {
    setSelectedMessageIds([]);
  }, [localThread?.id]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!resizingRef.current && !resizingVerticalRef.current) {
        return;
      }

      if (resizingRef.current) {
        const maxAllowedWidth = Math.min(MAX_LOCAL_ANALYSIS_DRAWER_WIDTH, window.innerWidth - 24);
        const nextWidth = Math.min(
          maxAllowedWidth,
          Math.max(MIN_LOCAL_ANALYSIS_DRAWER_WIDTH, window.innerWidth - event.clientX - 24),
        );
        setDrawerWidth(nextWidth);
      }

      if (resizingVerticalRef.current) {
        const maxAllowedHeight = Math.min(window.innerHeight - 48, DEFAULT_LOCAL_ANALYSIS_DRAWER_HEIGHT + 9999);
        const nextHeight = Math.min(
          maxAllowedHeight,
          Math.max(MIN_LOCAL_ANALYSIS_DRAWER_HEIGHT, event.clientY - 24),
        );
        setDrawerHeight(nextHeight);
      }
    };

    const stopResize = () => {
      if (!resizingRef.current && !resizingVerticalRef.current) {
        return;
      }
      resizingRef.current = false;
      resizingVerticalRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
    };
  }, []);

  function commitThreadMessages(nextMessages: Array<{ id: string; role: string; content: string }>) {
    if (!localThread) {
      return;
    }
    reportLocalAnalysisLayoutJump("LocalAnalysisDrawer:commitThreadMessages", "commit local thread messages", {
      threadId: localThread.id,
      nextMessagesLength: nextMessages.length,
      firstAssistantPresent: nextMessages.some((message) => message.role === "ASSISTANT"),
    });
    const nextThread = { ...localThread, messages: nextMessages };
    setLocalThread(nextThread);
    onThreadMessagesChange?.(nextThread.id, nextMessages);
  }

  async function handleSaveNote() {
    if (!highlight) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/highlights/${highlight.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          noteSummary: noteValue,
        }),
      });

      if (!response.ok) {
        throw new Error("保存失败");
      }

      onNoteSaved(highlight.id, noteValue);
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerateSummary() {
    if (!highlight) {
      return;
    }

    setRegenerating(true);
    try {
      const response = await fetch(`/api/highlights/${highlight.id}/regenerate-local-analysis`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      const payload = (await response.json()) as {
        error?: string;
        thread?: Thread;
      };
      if (!response.ok || !payload.thread) {
        throw new Error(payload.error || "重新生成失败");
      }

      setLocalThread(payload.thread);
      onThreadMessagesChange?.(payload.thread.id, payload.thread.messages);
    } finally {
      setRegenerating(false);
    }
  }

  async function handleDeleteSelectedMessages() {
    if (!localThread || selectedMessageIds.length === 0) {
      return;
    }

    const response = await fetch(`/api/threads/${localThread.id}/messages`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messageIds: selectedMessageIds }),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      throw new Error(payload.error || "批量删除失败");
    }

    commitThreadMessages(
      localThread.messages.filter((message) => !selectedMessageIds.includes(message.id)),
    );
    setSelectedMessageIds([]);
  }

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-slate-950/18 backdrop-blur-[1px] transition ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />
      <div
        className={`fixed bottom-6 right-6 z-40 flex transform flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl transition duration-300 ${
          open ? "translate-x-0 opacity-100" : "translate-x-[110%] opacity-0"
        }`}
        style={{
          width: `min(calc(100vw - 2rem), ${drawerWidth}px)`,
          height: `min(calc(100vh - 3rem), ${drawerHeight}px)`,
        }}
      >
        <div
          className="group absolute inset-y-0 left-0 z-10 hidden w-3 cursor-col-resize md:block"
          onPointerDown={() => {
            resizingRef.current = true;
            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
          }}
        >
          <div className="absolute left-1.5 top-1/2 h-12 w-1 -translate-y-1/2 rounded-full bg-slate-200 transition-colors group-hover:bg-slate-400" />
        </div>
        <div
          className="group absolute inset-x-0 top-0 z-10 hidden h-3 cursor-row-resize md:block"
          onPointerDown={() => {
            resizingVerticalRef.current = true;
            document.body.style.cursor = "row-resize";
            document.body.style.userSelect = "none";
          }}
        >
          <div className="absolute left-1/2 top-1.5 h-1 w-12 -translate-x-1/2 rounded-full bg-slate-200 transition-colors group-hover:bg-slate-400" />
        </div>
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-6 py-5">
          <div>
            <p className="text-sm font-medium text-blue-600">局部分析</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-950">
              {thread?.title || "选中片段分析"}
            </h3>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTopPanelExpanded((current) => !current)}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 transition hover:border-slate-300 hover:bg-slate-50"
              >
                {topPanelExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {topPanelExpanded ? "折叠顶部信息" : "展开顶部信息"}
              </button>
              <span className="text-xs text-slate-400">左侧拖宽度，底部拖高度</span>
            </div>
            {highlight && topPanelExpanded ? (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-600">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2">
                    <div
                      className="inline-flex h-3 w-3 rounded-full"
                      style={{ backgroundColor: highlight.color }}
                    />
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                      选中片段
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuoteExpanded((current) => !current)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500"
                  >
                    {quoteExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {quoteExpanded ? "折叠" : "展开"}
                  </button>
                </div>
                <div className={quoteExpanded ? "max-h-40 overflow-y-auto pr-1" : "line-clamp-4"}>
                  {quotePreview}
                </div>
                <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50 px-3 py-3 text-sm text-violet-700">
                  <p className="mb-2 font-medium text-violet-800">我的总结</p>
                  <textarea
                    value={noteValue || highlight.noteSummary || ""}
                    onChange={(event) => setNoteValue(event.target.value)}
                    placeholder="记录你对这段内容的理解、问题或复盘结论。"
                    className="min-h-24 w-full rounded-2xl border border-violet-100 bg-white px-3 py-3 text-sm leading-6 text-slate-700 outline-none focus:border-violet-300"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white disabled:bg-slate-400"
                    >
                      <Save className="h-4 w-4" />
                      {saving ? "保存中..." : "保存总结"}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
            {highlight && !topPanelExpanded ? (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                顶部的“选中片段”和“我的总结”已折叠。现在可以更专注地查看下方局部分析对话。
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 shrink-0 rounded-md p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {localThread ? (
            <div className="space-y-4">
              <div className="rounded-[28px] border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">局部分析对话</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const selectableIds = localThread.messages
                          .filter((message) => message.role !== "SYSTEM")
                          .map((message) => message.id);
                        setSelectedMessageIds((current) =>
                          current.length === selectableIds.length ? [] : selectableIds,
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-slate-500 transition hover:bg-slate-100"
                    >
                      {selectedMessageIds.length > 0 &&
                      selectedMessageIds.length ===
                        localThread.messages.filter((message) => message.role !== "SYSTEM").length ? (
                        <CheckSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5" />
                      )}
                      全选
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSelectedMessages()}
                      disabled={selectedMessageIds.length === 0}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      批量删除
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegenerateSummary()}
                      disabled={regenerating}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                      {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      {regenerating ? "重生成中" : "重新生成首轮分析"}
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <ThreadChat
                    threadId={localThread.id}
                    initialMessages={localThread.messages}
                    emptyMessage=""
                      renderMessageContent={(message) =>
                        message.role === "ASSISTANT" ? (
                          <LocalAnalysisSummary content={message.content} />
                        ) : (
                          <p className="whitespace-pre-wrap leading-6">{message.content}</p>
                        )
                      }
                    onMessagesChange={(threadId, messages) => {
                      if (threadId !== localThread.id) {
                        return;
                      }
                      commitThreadMessages(messages);
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6">
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-[15px] leading-relaxed text-slate-500 shadow-sm">
                <div className="inline-flex items-center gap-2 font-medium text-slate-700">
                  <MessageSquareText className="h-4 w-4 text-blue-600" />
                  这里会显示你主动发起的问题分析，以及后续围绕该批注展开的问答。
                </div>
                <p className="mt-3">
                  你可以只保存人工批注，也可以带着明确问题调用 AI。关闭后它会隐藏，再次点击同一段带颜色标记的文字时，会重新打开并恢复历史内容。
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
