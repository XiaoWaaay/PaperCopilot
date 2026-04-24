"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckSquare,
  Loader2,
  MessageSquarePlus,
  PencilLine,
  Save,
  Search,
  Square,
  Star,
  Trash2,
  UnfoldVertical,
} from "lucide-react";
import { ThreadChat } from "@/components/chat/ThreadChat";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";
import { createClientId } from "@/lib/utils";

type Thread = {
  id: string;
  type: "LOCAL" | "GLOBAL" | "GENERAL";
  title: string;
  saved?: boolean;
  isCollapsed?: boolean;
  archived?: boolean;
  messages: Array<{ id: string; role: string; content: string }>;
};

type LocalThread = Thread & {
  optimistic?: boolean;
};

function reportChatPanelDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "A",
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

export function GeneralThreadsPanel({
  paperId,
  threads,
  selectedThreadId,
  onSelectThread,
  onThreadsChange,
}: {
  paperId: string;
  threads: Thread[];
  selectedThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onThreadsChange?: (threads: Thread[]) => void;
}) {
  const router = useRouter();
  const generalThreads = useMemo(
    () => threads.filter((thread) => thread.type === "GENERAL"),
    [threads],
  );
  const [localThreads, setLocalThreads] = useState<LocalThread[]>(generalThreads);
  const [draftTitle, setDraftTitle] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedThreadIds, setSelectedThreadIds] = useState<string[]>([]);
  const [localSelectedThreadId, setLocalSelectedThreadId] = useState<string | null>(selectedThreadId);

  useEffect(() => {
    reportChatPanelDebug("GeneralThreadsPanel:syncGeneralThreads", "sync general threads", {
      incomingCount: generalThreads.length,
      localCount: localThreads.length,
      selectedThreadId,
    }, "A");
    setLocalThreads((current) => {
      const optimisticThreads = current.filter((thread) => thread.optimistic);
      const merged = [...generalThreads];
      optimisticThreads.forEach((thread) => {
        if (!merged.some((item) => item.id === thread.id)) {
          merged.unshift(thread);
        }
      });
      return merged;
    });
  }, [generalThreads]);

  useEffect(() => {
    reportChatPanelDebug("GeneralThreadsPanel:syncSelectedThread", "sync selected thread", {
      selectedThreadId,
    }, "A");
    setLocalSelectedThreadId(selectedThreadId);
  }, [selectedThreadId]);

  useEffect(() => {
    reportChatPanelDebug("GeneralThreadsPanel:autoDraftEffect", "auto draft effect", {
      localThreadsLength: localThreads.length,
      busy,
    }, "A");
    if (localThreads.length === 0 && !busy) {
      const tempId = createClientId("temp");
      const draftThread: LocalThread = {
        id: tempId,
        type: "GENERAL",
        title: buildDefaultThreadTitle(),
        saved: true,
        archived: false,
        isCollapsed: false,
        messages: [],
        optimistic: true,
      };
      reportChatPanelDebug("GeneralThreadsPanel:autoDraftEffect", "create auto draft", {
        tempId,
        draftTitle: draftThread.title,
      }, "A");
      setLocalThreads([draftThread]);
      emitThreads([draftThread]);
      setLocalSelectedThreadId(tempId);
      onSelectThread(tempId);
    }
  }, [busy, localThreads.length, onSelectThread]);

  const sortedThreads = useMemo(
    () =>
      [...localThreads].sort((a, b) => {
        if (Boolean(a.archived) !== Boolean(b.archived)) {
          return Number(Boolean(a.archived)) - Number(Boolean(b.archived));
        }
        if (Boolean(a.saved) !== Boolean(b.saved)) {
          return Number(Boolean(b.saved)) - Number(Boolean(a.saved));
        }
        return 0;
      }),
    [localThreads],
  );
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredThreads = useMemo(() => {
    if (!normalizedQuery) {
      return sortedThreads;
    }
    return sortedThreads.filter(
      (thread) =>
        thread.title.toLowerCase().includes(normalizedQuery) ||
        thread.messages.some((message) => message.content.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery, sortedThreads]);
  const activeLocalThreads = filteredThreads.filter((thread) => !thread.archived);
  const archivedLocalThreads = filteredThreads.filter((thread) => thread.archived);

  const selectedThread =
    localThreads.find((thread) => thread.id === localSelectedThreadId) ?? activeLocalThreads[0] ?? null;

  useEffect(() => {
    reportChatPanelDebug("GeneralThreadsPanel:selectedThreadResolved", "selected thread resolved", {
      localSelectedThreadId,
      selectedThreadId,
      resolvedThreadId: selectedThread?.id ?? null,
      localThreadsLength: localThreads.length,
      activeLocalThreadsLength: activeLocalThreads.length,
    }, "C");
    if (selectedThread && !renameValue) {
      setRenameValue(selectedThread.title);
    }
  }, [activeLocalThreads.length, localSelectedThreadId, localThreads.length, renameValue, selectedThread, selectedThreadId]);

  function updateLocalThreads(updater: (current: LocalThread[]) => LocalThread[]) {
    setLocalThreads((current) => updater(current as LocalThread[]));
  }

  function emitThreads(nextThreads: LocalThread[]) {
    reportChatPanelDebug("GeneralThreadsPanel:emitThreads", "emit threads", {
      nextCount: nextThreads.length,
      optimisticCount: nextThreads.filter((thread) => thread.optimistic).length,
    }, "A");
    onThreadsChange?.(nextThreads.map(({ optimistic: _optimistic, ...thread }) => thread));
  }

  function selectThread(threadId: string | null) {
    reportChatPanelDebug("GeneralThreadsPanel:selectThread", "select thread", {
      threadId,
    }, "C");
    setLocalSelectedThreadId(threadId);
    onSelectThread(threadId);
  }

  function toggleThreadSelection(threadId: string) {
    setSelectedThreadIds((current) =>
      current.includes(threadId)
        ? current.filter((id) => id !== threadId)
        : [...current, threadId],
    );
  }

  function buildDefaultThreadTitle() {
    const nextIndex = localThreads.filter((thread) => thread.type === "GENERAL").length + 1;
    return `新对话 ${nextIndex}`;
  }

  async function persistThread(threadId: string) {
    reportChatPanelDebug("GeneralThreadsPanel:persistThread:start", "persist thread start", {
      threadId,
    }, "B");
    const currentThread = localThreads.find((thread) => thread.id === threadId);
    if (!currentThread) {
      reportChatPanelDebug("GeneralThreadsPanel:persistThread:missing", "persist thread missing", {
        threadId,
      }, "B");
      throw new Error("当前对话不存在");
    }
    if (!threadId.startsWith("temp-") && !currentThread.optimistic) {
      reportChatPanelDebug("GeneralThreadsPanel:persistThread:skip", "persist thread skipped", {
        threadId,
      }, "B");
      return currentThread.id;
    }

    const response = await fetch(`/api/papers/${paperId}/threads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: currentThread.title,
        type: "GENERAL",
      }),
    });

    const payload = (await response.json()) as Thread & { error?: string };
    if (!response.ok) {
      reportChatPanelDebug("GeneralThreadsPanel:persistThread:error", "persist thread error", {
        threadId,
        error: payload.error ?? "创建对话失败",
      }, "B");
      throw new Error(payload.error || "创建对话失败");
    }

    reportChatPanelDebug("GeneralThreadsPanel:persistThread:success", "persist thread success", {
      tempThreadId: threadId,
      persistedThreadId: payload.id,
    }, "B");
    const nextThreads = localThreads.map((thread) =>
      thread.id === threadId
        ? { ...payload, messages: currentThread.messages, optimistic: false }
        : thread,
    );
    setLocalThreads(nextThreads);
    emitThreads(nextThreads);
    selectThread(payload.id);
    router.refresh();
    return payload.id;
  }

  async function patchThread(threadId: string, patch: Record<string, unknown>) {
    const snapshot = localThreads as LocalThread[];
    setErrorMessage(null);
    const nextThreads = snapshot.map((thread) =>
      thread.id === threadId ? { ...thread, ...patch } : thread,
    );
    setLocalThreads(nextThreads);
    emitThreads(nextThreads);
    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(patch),
      });

      if (!response.ok) {
        throw new Error("线程更新失败");
      }

      router.refresh();
    } catch (error) {
      setLocalThreads(snapshot);
      setErrorMessage(error instanceof Error ? error.message : "线程更新失败");
      throw error;
    }
  }

  async function handleCreateThread() {
    const nextTitle = draftTitle.trim() || buildDefaultThreadTitle();
    const tempId = createClientId("temp");
    reportChatPanelDebug("GeneralThreadsPanel:handleCreateThread", "manual create draft", {
      tempId,
      nextTitle,
      localThreadsLength: localThreads.length,
    }, "A");
    const optimisticThread: LocalThread = {
      id: tempId,
      type: "GENERAL",
      title: nextTitle,
      saved: true,
      archived: false,
      isCollapsed: false,
      messages: [],
      optimistic: true,
    };

    setErrorMessage(null);
    const optimisticThreads = [optimisticThread, ...localThreads];
    setLocalThreads(optimisticThreads);
    emitThreads(optimisticThreads);
    setDraftTitle("");
    setRenameValue(nextTitle);
    selectThread(tempId);
  }

  async function handleDeleteThread(threadId: string) {
    const snapshot = localThreads as LocalThread[];
    const targetThread = snapshot.find((thread) => thread.id === threadId);
    const nextSelection =
      sortedThreads.find((thread) => thread.id !== threadId)?.id ??
      null;

    setErrorMessage(null);
    setSelectedThreadIds((current) => current.filter((id) => id !== threadId));
    const nextThreads = snapshot.filter((thread) => thread.id !== threadId);
    setLocalThreads(nextThreads);
    emitThreads(nextThreads);
    selectThread(nextSelection);

    if (threadId.startsWith("temp-") || targetThread?.optimistic) {
      return;
    }

    try {
      const response = await fetch(`/api/threads/${threadId}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "删除问答失败");
      }
      router.refresh();
    } catch (error) {
      setLocalThreads(snapshot);
      emitThreads(snapshot);
      if (selectedThreadId) {
        selectThread(selectedThreadId);
      }
      setErrorMessage(error instanceof Error ? error.message : "删除问答失败");
    }
  }

  async function handleBatchArchive() {
    if (!selectedThreadIds.length) {
      return;
    }
    const targetThreads = localThreads.filter((thread) => selectedThreadIds.includes(thread.id));
    const shouldArchive = targetThreads.some((thread) => !thread.archived);
    await Promise.all(
      targetThreads
        .filter((thread) => !thread.optimistic && !thread.id.startsWith("temp-"))
        .map((thread) => patchThread(thread.id, { archived: shouldArchive })),
    );
    const nextThreads = localThreads.map((thread) =>
      selectedThreadIds.includes(thread.id)
        ? { ...thread, archived: shouldArchive }
        : thread,
    );
    setLocalThreads(nextThreads);
    emitThreads(nextThreads);
    setSelectedThreadIds([]);
  }

  async function handleBatchDelete() {
    if (!selectedThreadIds.length) {
      return;
    }
    const ids = [...selectedThreadIds];
    for (const id of ids) {
      // eslint-disable-next-line no-await-in-loop
      await handleDeleteThread(id);
    }
    setSelectedThreadIds([]);
  }

  async function handleRename() {
    if (!selectedThread || !renameValue.trim()) {
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/threads/${selectedThread.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: renameValue,
        }),
      });

      if (!response.ok) {
        throw new Error("重命名失败");
      }

      const nextThreads = localThreads.map((thread) =>
        thread.id === selectedThread.id ? { ...thread, title: renameValue.trim() } : thread,
      );
      setLocalThreads(nextThreads);
      emitThreads(nextThreads);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="space-y-4"
      ref={(node) => {
        if (node) {
          reportChatPanelDebug("GeneralThreadsPanel:render", "panel render", {
            localThreadsLength: localThreads.length,
            selectedThreadId,
            localSelectedThreadId,
            hasSelectedThread: Boolean(selectedThread),
          }, "C");
        }
      }}
    >
      <div className="rounded-3xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-950">新建自由对话</p>
        <p className="mt-1 text-sm text-slate-500">点一下立刻新开对话，内容存数据库，后面可以继续追问和回看。</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            placeholder="可选：给这次问答起个名字，例如：实验设计追问"
            className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-violet-400"
          />
          <button
            type="button"
            onClick={handleCreateThread}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-medium text-white disabled:bg-slate-400 sm:min-w-28"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquarePlus className="h-4 w-4" />}
            {busy ? "创建中" : "新建"}
          </button>
        </div>
        {errorMessage ? (
          <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {errorMessage}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
        <div className="space-y-2 xl:max-h-[calc(100vh-19rem)] xl:overflow-y-auto xl:pr-1">
          <div className="rounded-3xl border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="搜索对话标题或历史问答"
                className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const visibleIds = filteredThreads.map((thread) => thread.id);
                  setSelectedThreadIds((current) =>
                    current.length === visibleIds.length ? [] : visibleIds,
                  );
                }}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
              >
                {selectedThreadIds.length === filteredThreads.length && filteredThreads.length > 0 ? (
                  <CheckSquare className="h-3.5 w-3.5" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
                全选可见
              </button>
              <button
                type="button"
                onClick={() => void handleBatchArchive()}
                disabled={!selectedThreadIds.length}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5" />
                批量归档
              </button>
              <button
                type="button"
                onClick={() => void handleBatchDelete()}
                disabled={!selectedThreadIds.length}
                className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                批量删除
              </button>
            </div>
          </div>
          {activeLocalThreads.length > 0 ? (
            activeLocalThreads.map((thread) => (
              <div
                key={thread.id}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  selectedThread?.id === thread.id
                    ? "border-violet-200 bg-violet-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleThreadSelection(thread.id)}
                    className="mt-1 rounded-full p-1 text-slate-400 transition hover:bg-white hover:text-slate-700"
                    aria-label="选择对话"
                  >
                    {selectedThreadIds.includes(thread.id) ? (
                      <CheckSquare className="h-4 w-4 text-violet-600" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      selectThread(thread.id);
                      setRenameValue(thread.title);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{thread.title}</p>
                      {thread.optimistic ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                          同步中
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{thread.messages.length} 条消息</p>
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleDeleteThread(thread.id);
                    }}
                    className="rounded-full p-2 text-slate-400 transition hover:bg-white hover:text-rose-600"
                    aria-label="删除对话"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500">
              还没有自由对话。
            </div>
          )}
          {archivedLocalThreads.length > 0 ? (
            <div className="pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                已归档
              </p>
              <div className="space-y-2">
                {archivedLocalThreads.map((thread) => (
                  <div
                    key={thread.id}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleThreadSelection(thread.id)}
                        className="mt-1 rounded-full p-1 text-slate-400 transition hover:bg-white hover:text-slate-700"
                        aria-label="选择线程"
                      >
                        {selectedThreadIds.includes(thread.id) ? (
                          <CheckSquare className="h-4 w-4 text-violet-600" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          selectThread(thread.id);
                          setRenameValue(thread.title);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-slate-900">{thread.title}</p>
                          {thread.optimistic ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                              同步中
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{thread.messages.length} 条消息</p>
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleDeleteThread(thread.id);
                        }}
                        className="rounded-full p-2 text-slate-400 transition hover:bg-white hover:text-rose-600"
                        aria-label="删除对话"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          {selectedThread ? (
            <>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <div className="flex gap-2">
                  <input
                    value={renameValue || selectedThread.title}
                    onChange={(event) => setRenameValue(event.target.value)}
                    className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-violet-400"
                  />
                  <button
                    type="button"
                    onClick={handleRename}
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
                  >
                    <PencilLine className="h-4 w-4" />
                    重命名
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => patchThread(selectedThread.id, { saved: !selectedThread.saved })}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs ${
                      selectedThread.saved
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" />
                    {selectedThread.saved ? "已收藏" : "收藏"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchThread(selectedThread.id, { archived: !selectedThread.archived })
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {selectedThread.archived ? "取消归档" : "归档"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteThread(selectedThread.id)}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除对话
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchThread(selectedThread.id, {
                        isCollapsed: !selectedThread.isCollapsed,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
                  >
                    <UnfoldVertical className="h-3.5 w-3.5" />
                    {selectedThread.isCollapsed ? "展开" : "折叠"}
                  </button>
                </div>
                <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500">
                  <Save className="h-3.5 w-3.5" />
                  对话会长期保存在数据库里，方便后续继续追问、收藏、归档和回看。
                </p>
              </div>
              {selectedThread.isCollapsed ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  该线程当前处于折叠状态，点击上方“展开”即可继续查看与追问。
                </div>
              ) : (
                <ThreadChat
                  key={selectedThread.id}
                  threadId={selectedThread.id}
                  initialMessages={selectedThread.messages}
                  onEnsureThread={() => persistThread(selectedThread.id)}
                  onMessagesChange={(targetThreadId, messages) => {
                    setLocalThreads((current) => {
                      const nextThreads = current.map((thread) =>
                        thread.id === targetThreadId ? { ...thread, messages } : thread,
                      );
                      emitThreads(nextThreads);
                      return nextThreads;
                    });
                  }}
                />
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
