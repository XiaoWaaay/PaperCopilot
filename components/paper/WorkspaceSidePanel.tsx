"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenText,
  Globe2,
  Languages,
  Search,
  SearchCheck,
  Sparkles,
  X,
} from "lucide-react";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { GlobalAnalysisPanel } from "@/components/sidebar/GlobalAnalysisPanel";
import { ModelSettingsCard } from "@/components/settings/ModelSettingsCard";
import { GeneralThreadsPanel } from "@/components/paper/GeneralThreadsPanel";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";
import { llmProviderCatalog } from "@/lib/ai/catalog";

const WORKSPACE_PANEL_SIZE_STORAGE_KEY = "paper-reading-assistant:workspace-panel-sizes";
const PANEL_TOP_OFFSET = 96;
const PANEL_RIGHT_OFFSET = 24;
const MIN_PANEL_WIDTH = 420;
const MAX_PANEL_WIDTH = 1200;
const MIN_PANEL_HEIGHT = 420;

const DEFAULT_PANEL_SIZES: Record<
  NonNullable<WorkspaceSidePanelProps["mode"]>,
  { width: number; height: number }
> = {
  translation: { width: 520, height: 720 },
  research: { width: 560, height: 760 },
  global: { width: 720, height: 780 },
  settings: { width: 760, height: 860 },
  chat: { width: 960, height: 820 },
  search: { width: 560, height: 760 },
};

type WorkspaceSidePanelProps = {
  paperId: string;
  mode: "translation" | "research" | "global" | "settings" | "chat" | "search" | null;
  onClose: () => void;
  threads: Thread[];
  highlights: Highlight[];
  activeHighlight: Highlight | null;
  excerptText: string;
  translatedExcerpt: string;
  searchQuery: string;
  searchResults: Array<{
    id: string;
    kind: "block" | "highlight" | "thread";
    title: string;
    snippet: string;
    highlightId?: string | null;
    pageNumber?: number;
  }>;
  selectedGeneralThreadId: string | null;
  onHighlightSelect: (highlightId: string) => void;
  onPageSelect: (pageNumber: number) => void;
  onThreadSelect: (threadId: string | null) => void;
  onThreadsChange?: (threads: Thread[]) => void;
  externalGlobalLoading?: boolean;
  externalGlobalError?: string;
};

async function readJsonSafely<T>(response: Response) {
  const text = await response.text();
  if (!text.trim()) {
    return null as T | null;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return null as T | null;
  }
}

type Thread = {
  id: string;
  type: "LOCAL" | "GLOBAL" | "GENERAL";
  title: string;
  saved?: boolean;
  isCollapsed?: boolean;
  archived?: boolean;
  messages: Array<{ id: string; role: string; content: string }>;
};

type Highlight = {
  id: string;
  color: string;
  quoteText: string;
  noteSummary?: string | null;
};

function reportChatPanelDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "C",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point chat-panel-load
  fetch("/api/debug/chat-panel-load", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "chat-panel-load",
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

export function WorkspaceSidePanel({
  paperId,
  mode,
  onClose,
  threads,
  highlights,
  activeHighlight,
  excerptText,
  translatedExcerpt,
  searchQuery,
  searchResults,
  selectedGeneralThreadId,
  onHighlightSelect,
  onPageSelect,
  onThreadSelect,
  onThreadsChange,
  externalGlobalLoading,
  externalGlobalError,
}: WorkspaceSidePanelProps) {
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [panelSizes, setPanelSizes] = useState(DEFAULT_PANEL_SIZES);
  const resizingWidthRef = useRef(false);
  const resizingHeightRef = useRef(false);
  const [generatedGlobalThread, setGeneratedGlobalThread] = useState<Thread | null>(
    threads.find((thread) => thread.type === "GLOBAL") ?? null,
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      const raw = window.localStorage.getItem(WORKSPACE_PANEL_SIZE_STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_PANEL_SIZES>;
      setPanelSizes((current) => {
        const next = { ...current };
        (Object.keys(DEFAULT_PANEL_SIZES) as Array<keyof typeof DEFAULT_PANEL_SIZES>).forEach((key) => {
          const candidate = parsed[key];
          if (!candidate?.width || !candidate?.height) {
            return;
          }
          next[key] = {
            width: Math.min(Math.max(candidate.width, MIN_PANEL_WIDTH), MAX_PANEL_WIDTH),
            height: Math.min(Math.max(candidate.height, MIN_PANEL_HEIGHT), window.innerHeight - 48),
          };
        });
        return next;
      });
    } catch {
      // ignore persisted size parse failure
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(WORKSPACE_PANEL_SIZE_STORAGE_KEY, JSON.stringify(panelSizes));
  }, [panelSizes]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!mode) {
        return;
      }

      if (!resizingWidthRef.current && !resizingHeightRef.current) {
        return;
      }

      setPanelSizes((current) => {
        const currentSize = current[mode];
        let width = currentSize.width;
        let height = currentSize.height;

        if (resizingWidthRef.current) {
          width = Math.min(
            Math.min(MAX_PANEL_WIDTH, window.innerWidth - 24),
            Math.max(MIN_PANEL_WIDTH, window.innerWidth - event.clientX - PANEL_RIGHT_OFFSET),
          );
        }

        if (resizingHeightRef.current) {
          height = Math.min(
            window.innerHeight - 48,
            Math.max(MIN_PANEL_HEIGHT, event.clientY - PANEL_TOP_OFFSET),
          );
        }

        return {
          ...current,
          [mode]: {
            width,
            height,
          },
        };
      });
    };

    const stopResize = () => {
      if (!resizingWidthRef.current && !resizingHeightRef.current) {
        return;
      }
      resizingWidthRef.current = false;
      resizingHeightRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResize);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResize);
    };
  }, [mode]);

  useMemo(() => {
    reportChatPanelDebug("WorkspaceSidePanel:render", "side panel render", {
      mode,
      threadsLength: threads.length,
      selectedGeneralThreadId,
    }, "C");
    return null;
  }, [mode, selectedGeneralThreadId, threads.length]);

  const globalThread = useMemo(
    () => generatedGlobalThread ?? threads.find((thread) => thread.type === "GLOBAL") ?? null,
    [generatedGlobalThread, threads],
  );
  const globalLoading = loadingGlobal || externalGlobalLoading;
  const runtimeSettings = loadLlmSettingsFromStorage();
  const providerMeta = llmProviderCatalog[runtimeSettings.provider];
  const globalStatusMeta = useMemo(
    () => ({
      providerLabel: providerMeta.label,
      model: runtimeSettings.model,
      baseUrl: runtimeSettings.baseUrl ?? providerMeta.defaultBaseUrl,
      hasModelConfig: Boolean(runtimeSettings.apiKey.trim()),
      hasSearchConfig: Boolean(runtimeSettings.searchApiKey?.trim() || runtimeSettings.searchBaseUrl?.trim()),
    }),
    [providerMeta, runtimeSettings],
  );

  if (!mode) {
    return null;
  }

  async function handleGenerateGlobalAnalysis() {
    setLoadingGlobal(true);
    setGlobalError("");
    try {
      const response = await fetch(`/api/papers/${paperId}/global-analysis`, {
        method: "POST",
        headers: buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
      });
      const payload = await readJsonSafely<Thread & { error?: string }>(response);
      if (!response.ok) {
        throw new Error(payload?.error || `全文赏析调用失败（HTTP ${response.status}）`);
      }
      if (!payload) {
        throw new Error("全文赏析接口返回为空，可能是模型网关没有正确返回 JSON");
      }
      setGeneratedGlobalThread(payload);
      setGlobalError("");
    } catch (error) {
      setGlobalError(error instanceof Error ? error.message : "全文赏析调用失败");
    } finally {
      setLoadingGlobal(false);
    }
  }

  const titleMap = {
    translation: "联动译文",
    research: "研究工具",
    global: "全局赏析",
    settings: "AI 设置",
    chat: "自由问答",
    search: "搜索结果",
  } as const;

  const activePanelSize = mode ? panelSizes[mode] : DEFAULT_PANEL_SIZES.global;

  return (
    <aside
      style={{
        width: `min(calc(100vw - 2rem), ${activePanelSize.width}px)`,
        height: `min(calc(100vh - 3rem), ${activePanelSize.height}px)`,
        minWidth: `${MIN_PANEL_WIDTH}px`,
        minHeight: `${MIN_PANEL_HEIGHT}px`,
      }}
      className="fixed right-4 top-24 z-30 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl md:right-6"
    >
      <div
        className="group absolute inset-y-0 left-0 z-10 hidden w-3 cursor-col-resize md:block"
        onPointerDown={() => {
          resizingWidthRef.current = true;
          document.body.style.cursor = "col-resize";
          document.body.style.userSelect = "none";
        }}
      >
        <div className="absolute left-1.5 top-1/2 h-12 w-1 -translate-y-1/2 rounded-full bg-slate-200 transition-colors group-hover:bg-slate-400" />
      </div>
      <div
        className="group absolute inset-x-0 bottom-0 z-10 hidden h-3 cursor-row-resize md:block"
        onPointerDown={() => {
          resizingHeightRef.current = true;
          document.body.style.cursor = "row-resize";
          document.body.style.userSelect = "none";
        }}
      >
        <div className="absolute bottom-1.5 left-1/2 h-1 w-12 -translate-x-1/2 rounded-full bg-slate-200 transition-colors group-hover:bg-slate-400" />
      </div>
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-slate-950">{titleMap[mode]}</p>
          <p className="mt-1 text-xs text-slate-500">左侧拖宽度，底部拖高度，尺寸会按面板分别记住。</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="h-[calc(100%-73px)] overflow-y-auto px-5 py-5 md:px-6 md:py-6">
        {mode === "translation" ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                <Languages className="h-3.5 w-3.5 text-blue-600" />
                当前片段
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-700">
                {excerptText || "在 PDF 中选中一段原文或点击已有高亮后，这里会显示当前片段。"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">译文</p>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-700">
                {translatedExcerpt || "如为英文论文，这里会显示与当前选区联动的译文；中文论文会保持原文。"}
              </p>
              {activeHighlight?.noteSummary ? (
                <div className="mt-5 rounded-md border border-blue-100 bg-blue-50 px-4 py-3 text-sm leading-relaxed text-blue-800">
                  我的总结：{activeHighlight.noteSummary}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {mode === "research" ? (
          <div className="space-y-5">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-base font-semibold text-slate-900">研究功能列表</p>
              <p className="mt-1 text-sm text-slate-500">围绕当前选区进行精细化研读。</p>
              <div className="mt-5 grid gap-3">
                {[
                  {
                    title: "原位 PDF 批注",
                    desc: "在原始 PDF 页面上高亮、批注并保留页坐标位置。",
                    icon: BookOpenText,
                  },
                  {
                    title: "AI 联网分析",
                    desc: "先写出你想了解的问题，再决定是否调用 AI 与联网搜索。",
                    icon: SearchCheck,
                  },
                  {
                    title: "回看与复盘",
                    desc: "点击已有高亮即可恢复历史对话和你自己的批注总结。",
                    icon: Globe2,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="group rounded-lg bg-slate-50 px-4 py-4 transition-colors hover:bg-slate-100">
                      <div className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900">
                        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white shadow-sm border border-slate-200">
                          <Icon className="h-3.5 w-3.5 text-blue-600" />
                        </div>
                        {item.title}
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-500">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-base font-semibold text-slate-900">批注列表</p>
              <p className="mt-1 text-sm text-slate-500">点击任意批注可快速回到 PDF 中对应位置。</p>
              <div className="mt-5 space-y-3">
                {highlights.length > 0 ? (
                  highlights.map((highlight) => (
                    <button
                      key={highlight.id}
                      type="button"
                      onClick={() => onHighlightSelect(highlight.id)}
                      className={`w-full rounded-lg border px-4 py-4 text-left transition-all ${
                        activeHighlight?.id === highlight.id
                          ? "border-blue-300 bg-blue-50 shadow-sm"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <span
                          className="mt-1.5 inline-flex h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
                          style={{ backgroundColor: highlight.color }}
                        />
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm leading-relaxed text-slate-700">
                            {highlight.quoteText}
                          </p>
                          {highlight.noteSummary ? (
                            <p className="mt-3 line-clamp-2 rounded-md bg-slate-50 px-3 py-2 text-xs leading-relaxed text-blue-700 border border-slate-100">
                              我的总结：{highlight.noteSummary}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-6 text-center text-sm text-slate-500">
                    还没有批注。先在 PDF 里选中一段文字并创建第一条批注。
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {mode === "global" ? (
          <div className="space-y-5">
            <button
              type="button"
              onClick={handleGenerateGlobalAnalysis}
              disabled={globalLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-transform hover:bg-blue-700 active:scale-[0.98] disabled:scale-100 disabled:bg-slate-400 disabled:shadow-none"
            >
              <Sparkles className="h-4 w-4" />
              {globalLoading ? "分析中..." : "重新生成全局赏析"}
            </button>
            {!globalThread && globalLoading ? (
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-5 py-4 text-sm leading-relaxed text-blue-800">
                正在自动进行首次全局赏析。局部分析会在这一步完成后再继续，以确保不会丢失全文上下文。
              </div>
            ) : null}
            <GlobalAnalysisPanel
              thread={globalThread}
              loading={globalLoading}
              statusMeta={globalStatusMeta}
              errorMessage={globalError || externalGlobalError}
            />
          </div>
        ) : null}

        {mode === "settings" ? <ModelSettingsCard compact /> : null}

        {mode === "chat" ? (
          <GeneralThreadsPanel
            paperId={paperId}
            threads={threads}
            selectedThreadId={selectedGeneralThreadId}
            onSelectThread={onThreadSelect}
            onThreadsChange={onThreadsChange}
          />
        ) : null}

        {mode === "search" ? (
          <div className="space-y-5">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="inline-flex items-center gap-2 text-base font-semibold text-slate-900">
                <Search className="h-4 w-4 text-blue-600" />
                搜索关键词：{searchQuery || "未输入"}
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                可检索论文正文关键词、人工总结、AI 回复和问答标题。
              </p>
            </div>
            <div className="space-y-3">
              {searchResults.length > 0 ? (
                searchResults.map((result) => (
                  <button
                    key={`${result.kind}-${result.id}`}
                    type="button"
                    onClick={() => {
                      if (result.highlightId) {
                        onHighlightSelect(result.highlightId);
                      } else if (result.kind === "thread") {
                        onThreadSelect(result.id);
                      } else if (result.pageNumber) {
                        onPageSelect(result.pageNumber);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-5 py-4 text-left shadow-sm transition hover:border-slate-300"
                  >
                    <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                      {result.kind === "block" ? "论文片段" : result.kind === "highlight" ? "批注" : "问答"}
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900">{result.title}</p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{result.snippet}</p>
                  </button>
                ))
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-6 text-center text-sm text-slate-500">
                  暂无匹配结果。可以尝试搜索论文术语、批注总结或 AI 问答中的关键词。
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
