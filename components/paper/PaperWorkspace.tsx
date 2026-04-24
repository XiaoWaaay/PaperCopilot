"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  BookOpenText,
  Languages,
  PanelRightOpen,
  Search,
  Settings2,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  MessageSquare,
} from "lucide-react";
import { LocalAnalysisDrawer } from "@/components/sidebar/LocalAnalysisDrawer";
import { WorkspaceSidePanel } from "@/components/paper/WorkspaceSidePanel";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";
import type { PaperSourceLanguage } from "@/types/domain";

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

const PdfAnnotationReader = dynamic(
  () =>
    import("@/components/pdf/PdfAnnotationReader").then(
      (module) => module.PdfAnnotationReader,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-13rem)] items-center justify-center rounded-[36px] border border-white/60 bg-white/80 text-sm text-slate-500 shadow-[0_32px_120px_-60px_rgba(15,23,42,0.4)]">
        PDF 阅读器加载中...
      </div>
    ),
  },
);

type Highlight = {
  id: string;
  color: string;
  quoteText: string;
  noteSummary?: string | null;
  anchorData: Record<string, unknown>;
  thread?: {
    id: string;
    title: string;
    type: "LOCAL" | "GLOBAL" | "GENERAL";
    messages: Array<{ id: string; role: string; content: string }>;
  } | null;
};

type Thread = {
  id: string;
  title: string;
  type: "LOCAL" | "GLOBAL" | "GENERAL";
  messages: Array<{ id: string; role: string; content: string }>;
  highlightId?: string | null;
  saved?: boolean;
  isCollapsed?: boolean;
  archived?: boolean;
};

function reportChatPanelDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "D",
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

function reportLocalAnalysisDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "B",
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
  hypothesisId = "A",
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

export function PaperWorkspace({
  paper,
}: {
  paper: {
    id: string;
    title: string;
    status: string;
    sourceLanguage: PaperSourceLanguage;
    blocks: Array<{
      id: string;
      pageNumber: number;
      blockIndex: number;
      originalText: string;
      translatedText: string | null;
      sectionTitle: string | null;
    }>;
    highlights: Highlight[];
    threads: Thread[];
  };
}) {
  const router = useRouter();
  const storageKey = `paper-workspace:${paper.id}:active-highlight`;
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(() => {
    if (typeof window === "undefined") {
      return paper.highlights[0]?.id ?? null;
    }

    return window.sessionStorage.getItem(storageKey) ?? paper.highlights[0]?.id ?? null;
  });
  const [threads, setThreads] = useState<Thread[]>(paper.threads);
  const [highlights, setHighlights] = useState<Highlight[]>(paper.highlights);
  const [focusedExcerpt, setFocusedExcerpt] = useState("");
  const [translatedExcerpt, setTranslatedExcerpt] = useState("");
  const [refreshingPaper, setRefreshingPaper] = useState(false);
  const [activePanel, setActivePanel] = useState<
    "translation" | "research" | "global" | "settings" | "chat" | "search" | null
  >(paper.threads.some((thread) => thread.type === "GLOBAL") ? null : "global");
  const [autoGlobalLoading, setAutoGlobalLoading] = useState(false);
  const [autoGlobalStarted, setAutoGlobalStarted] = useState(false);
  const [autoGlobalError, setAutoGlobalError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGeneralThreadId, setSelectedGeneralThreadId] = useState<string | null>(
    paper.threads.find((thread) => thread.type === "GENERAL")?.id ?? null,
  );
  const [requestedPageNumber, setRequestedPageNumber] = useState<number | null>(null);

  const derivedThreads = useMemo(() => {
    const localThreadsFromHighlights = highlights
      .map((item) => item.thread)
      .filter(Boolean)
      .map(
        (thread) =>
          ({
            ...thread,
            highlightId: highlights.find((highlight) => highlight.thread?.id === thread?.id)?.id,
          }) as Thread,
      );

    const existing = new Map<string, Thread>();
    [...threads, ...localThreadsFromHighlights].forEach((thread) => {
      existing.set(thread.id, thread);
    });
    return [...existing.values()];
  }, [highlights, threads]);
  const activeHighlight = highlights.find((item) => item.id === activeHighlightId) ?? null;
  const globalThread = derivedThreads.find((thread) => thread.type === "GLOBAL") ?? null;
  const activeLocalThread =
    derivedThreads.find((thread) => thread.highlightId === activeHighlightId) ?? null;

  useEffect(() => {
    reportLocalAnalysisLayoutJump("PaperWorkspace:activeLocalThreadEffect", "active local thread effect", {
      activeHighlightId,
      activeLocalThreadId: activeLocalThread?.id ?? null,
      activeLocalThreadMessages: activeLocalThread?.messages.length ?? 0,
      requestedPageNumber,
    }, "A");
  }, [activeHighlightId, activeLocalThread?.id, activeLocalThread?.messages.length, requestedPageNumber]);

  useEffect(() => {
    if (paper.status === "PROCESSING" || paper.status === "FAILED") {
      return;
    }
    if (globalThread || autoGlobalStarted || autoGlobalLoading) {
      return;
    }

    let cancelled = false;
    setAutoGlobalStarted(true);
    setAutoGlobalLoading(true);
    setAutoGlobalError("");
    setActivePanel((current) => current ?? "global");

    void (async () => {
      try {
        const response = await fetch(`/api/papers/${paper.id}/global-analysis`, {
          method: "POST",
          headers: buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
        });
        const payload = await readJsonSafely<Thread & { error?: string }>(response);
        if (!response.ok) {
          throw new Error(payload?.error || `自动全局赏析失败（HTTP ${response.status}）`);
        }
        if (!payload) {
          throw new Error("自动全局赏析返回为空，可能是模型网关未返回 JSON");
        }
        if (cancelled) {
          return;
        }
        setAutoGlobalError("");
        setThreads((current) => [
          ...current.filter((thread) => thread.type !== "GLOBAL"),
          payload,
        ]);
      } catch (error) {
        if (!cancelled) {
          setAutoGlobalError(error instanceof Error ? error.message : "自动全局赏析失败");
          reportLocalAnalysisDebug("PaperWorkspace:autoGlobalAnalysis", "auto global analysis failed", {
            error: error instanceof Error ? error.message : "自动全局赏析失败",
          });
        }
      } finally {
        if (!cancelled) {
          setAutoGlobalLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [autoGlobalLoading, autoGlobalStarted, globalThread, paper.id, paper.status]);
  const displayedTranslatedExcerpt = focusedExcerpt.trim() ? translatedExcerpt : "";
  const searchResults = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) {
      return [];
    }

    const blockMatches = paper.blocks
      .filter(
        (block) =>
          block.originalText.toLowerCase().includes(keyword) ||
          (block.translatedText ?? "").toLowerCase().includes(keyword),
      )
      .slice(0, 8)
      .map((block) => ({
        id: block.id,
        kind: "block" as const,
        title: block.sectionTitle || `论文片段 ${block.blockIndex + 1}`,
        snippet: (block.translatedText || block.originalText).slice(0, 180),
        highlightId: null,
        pageNumber: block.pageNumber,
      }));

    const highlightMatches = highlights
      .filter(
        (highlight) =>
          highlight.quoteText.toLowerCase().includes(keyword) ||
          (highlight.noteSummary ?? "").toLowerCase().includes(keyword),
      )
      .slice(0, 8)
      .map((highlight) => ({
        id: highlight.id,
        kind: "highlight" as const,
        title: "批注匹配",
        snippet: highlight.noteSummary || highlight.quoteText,
        highlightId: highlight.id,
        pageNumber: undefined,
      }));

    const threadMatches = derivedThreads
      .filter(
        (thread) =>
          thread.title.toLowerCase().includes(keyword) ||
          thread.messages.some((message) => message.content.toLowerCase().includes(keyword)),
      )
      .slice(0, 8)
      .map((thread) => ({
        id: thread.id,
        kind: "thread" as const,
        title: thread.title,
        snippet:
          thread.messages.find((message) => message.content.toLowerCase().includes(keyword))
            ?.content.slice(0, 180) || "问答线程匹配",
        highlightId: thread.highlightId ?? null,
        pageNumber: undefined,
      }));

    return [...highlightMatches, ...threadMatches, ...blockMatches];
  }, [derivedThreads, highlights, paper.blocks, searchQuery]);

  function focusHighlightById(highlightId: string | null) {
    setActiveHighlightId(highlightId);
    if (!highlightId) {
      return;
    }

    const target = highlights.find((item) => item.id === highlightId);
    if (target?.quoteText) {
      setFocusedExcerpt(target.quoteText);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (activeHighlightId) {
      window.sessionStorage.setItem(storageKey, activeHighlightId);
    } else {
      window.sessionStorage.removeItem(storageKey);
    }
  }, [activeHighlightId, storageKey]);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      reportChatPanelDebug("PaperWorkspace:windowError", "window error", {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      reportChatPanelDebug("PaperWorkspace:unhandledRejection", "unhandled rejection", {
        reason:
          typeof event.reason === "object" && event.reason !== null
            ? JSON.stringify(event.reason)
            : String(event.reason),
      });
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  useEffect(() => {
    if (!focusedExcerpt.trim()) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/papers/${paper.id}/selection-translate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
          },
          body: JSON.stringify({ text: focusedExcerpt }),
          signal: controller.signal,
        });

        const payload = (await response.json()) as { translatedText?: string };
        if (!cancelled) {
          setTranslatedExcerpt(payload.translatedText || "");
        }
      } catch {
        if (!cancelled) {
          setTranslatedExcerpt("");
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [focusedExcerpt, paper.id]);

  async function handleManualRefresh() {
    setRefreshingPaper(true);
    router.refresh();
    window.setTimeout(() => {
      setRefreshingPaper(false);
    }, 900);
  }

  return (
    <div className="space-y-4 pt-20">
      <div className="fixed left-1/2 top-4 z-30 w-[min(1200px,calc(100vw-2rem))] -translate-x-1/2 rounded-[28px] border border-white/70 bg-white/92 px-4 py-3 shadow-[0_22px_80px_-45px_rgba(15,23,42,0.45)] backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
            返回首页
          </Link>
          {[
            { key: "translation", label: "联动译文", icon: Languages },
            { key: "research", label: "研究工具", icon: BookOpenText },
            { key: "global", label: "全局赏析", icon: Sparkles },
            { key: "chat", label: "自由问答", icon: MessageSquare },
            { key: "settings", label: "AI 设置", icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activePanel === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActivePanel(active ? null : (item.key as typeof activePanel))}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                  active
                    ? "border-violet-200 bg-violet-50 text-violet-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onFocus={() => setActivePanel("search")}
                placeholder="搜索论文关键词 / 问答 / 总结"
                className="w-56 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>
            <button
              type="button"
              onClick={() => setActivePanel("search")}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300"
            >
              <Search className="h-4 w-4" />
              搜索
            </button>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
            <PanelRightOpen className="h-3.5 w-3.5" />
            顶部工具条保持可见，右侧面板按需打开
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-[36px] border border-white/60 bg-white/80 p-6 shadow-[0_32px_120px_-60px_rgba(15,23,42,0.4)] backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" />
              论文工作台
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
              状态：{paper.status}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">{paper.title}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-500">
            在左侧阅读区选中文本后，可以为内容加彩色下划线并生成分析；右侧会保存局部分析和全局赏析，支持继续追问。
          </p>
          {paper.status === "PROCESSING" ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
              <div className="inline-flex items-center gap-2 font-medium">
                <RefreshCw className={`h-4 w-4 ${refreshingPaper ? "animate-spin" : ""}`} />
                论文正在后台处理中
              </div>
              <p className="mt-2">
                上传已经成功提交。系统正在解析 PDF、抽取文本并生成联动译文。处理完成后，你手动点下面按钮刷新即可。
              </p>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={refreshingPaper}
                  className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-amber-800 transition hover:border-amber-400 disabled:opacity-70"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshingPaper ? "animate-spin" : ""}`} />
                  {refreshingPaper ? "刷新中..." : "检查状态并刷新"}
                </button>
              </div>
            </div>
          ) : null}
          {paper.status === "FAILED" ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700">
              <div className="inline-flex items-center gap-2 font-medium">
                <TriangleAlert className="h-4 w-4" />
                论文处理失败
              </div>
              <p className="mt-2">
                这篇论文没有处理成功，你可以回到首页重新上传，或者稍后让我继续排查当前文件。
              </p>
            </div>
          ) : null}
        </div>
        <PdfAnnotationReader
          paperId={paper.id}
          sourceLanguage={paper.sourceLanguage}
          translatedExcerpt={displayedTranslatedExcerpt}
          requestedPageNumber={requestedPageNumber}
          onPageJumpHandled={() => setRequestedPageNumber(null)}
          highlights={highlights}
          activeHighlightId={activeHighlightId}
          onHighlightClick={setActiveHighlightId}
          onFocusExcerptChange={({ text, highlightId }) => {
            setFocusedExcerpt(text);
            if (highlightId) {
              focusHighlightById(highlightId);
            } else {
              setActiveHighlightId(null);
            }
          }}
          onHighlightCreated={(highlight) => {
            reportLocalAnalysisDebug("PaperWorkspace:onHighlightCreated", "highlight created", {
              highlightId: highlight.id,
              hasThread: Boolean(highlight.thread),
              threadId: highlight.thread?.id ?? null,
              threadMessages: highlight.thread?.messages.length ?? 0,
            });
            setHighlights((current) => [...current, highlight]);
            if (highlight.thread) {
              const threadId = highlight.thread.id;
              const nextThread: Thread = {
                id: threadId,
                title: highlight.thread.title,
                type: highlight.thread.type,
                messages: highlight.thread.messages,
                highlightId: highlight.id,
              };
              setThreads((current) => [
                ...current.filter((thread) => thread.id !== threadId),
                nextThread,
              ]);
            }
            focusHighlightById(highlight.id);
            setFocusedExcerpt(highlight.quoteText);
          }}
        />
      </div>
      <WorkspaceSidePanel
        paperId={paper.id}
        mode={activePanel}
        onClose={() => setActivePanel(null)}
        threads={derivedThreads}
        highlights={highlights}
        activeHighlight={activeHighlight}
        excerptText={focusedExcerpt}
        translatedExcerpt={displayedTranslatedExcerpt}
        searchQuery={searchQuery}
        searchResults={searchResults}
        selectedGeneralThreadId={selectedGeneralThreadId}
        onHighlightSelect={focusHighlightById}
        onPageSelect={(pageNumber) => {
          setRequestedPageNumber(pageNumber);
        }}
        onThreadSelect={(threadId) => {
          setSelectedGeneralThreadId(threadId);
          setActivePanel("chat");
        }}
        onThreadsChange={(nextThreads) => {
          const nonGeneralThreads = threads.filter((thread) => thread.type !== "GENERAL");
          setThreads([...nonGeneralThreads, ...nextThreads]);
          if (
            selectedGeneralThreadId &&
            !nextThreads.some((thread) => thread.id === selectedGeneralThreadId)
          ) {
            setSelectedGeneralThreadId(nextThreads[0]?.id ?? null);
          }
        }}
        externalGlobalLoading={autoGlobalLoading}
        externalGlobalError={autoGlobalError}
      />
      <LocalAnalysisDrawer
        key={activeHighlightId ?? "drawer-empty"}
        open={Boolean(activeHighlightId)}
        highlight={activeHighlight}
        thread={activeLocalThread}
        onClose={() => focusHighlightById(null)}
        onThreadMessagesChange={(threadId, messages) => {
          reportLocalAnalysisLayoutJump("PaperWorkspace:onThreadMessagesChange", "local thread messages changed", {
            threadId,
            messagesLength: messages.length,
            activeHighlightId,
            requestedPageNumber,
          });
          setThreads((current) =>
            current.map((thread) =>
              thread.id === threadId
                ? {
                    ...thread,
                    messages,
                  }
                : thread,
            ),
          );
        }}
        onNoteSaved={(highlightId, noteSummary) => {
          setHighlights((current) =>
            current.map((item) =>
              item.id === highlightId
                ? {
                    ...item,
                    noteSummary,
                  }
                : item,
            ),
          );
        }}
      />
    </div>
  );
}
