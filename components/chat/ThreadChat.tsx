"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, SendHorizonal, Trash2 } from "lucide-react";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";
import { createClientId } from "@/lib/utils";

type Message = {
  id: string;
  role: string;
  content: string;
};

function reportChatPanelDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "B",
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

function reportPdfJumpRegression(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "C",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point pdf-jump-regression
  fetch("/api/debug/local-analysis-layout-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "pdf-jump-regression",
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

export function ThreadChat({
  threadId,
  initialMessages,
  onMessagesChange,
  onEnsureThread,
  emptyMessage,
  renderMessageContent,
}: {
  threadId: string;
  initialMessages: Message[];
  onMessagesChange?: (threadId: string, messages: Message[]) => void;
  onEnsureThread?: () => Promise<string>;
  emptyMessage?: string;
  renderMessageContent?: (message: Message) => React.ReactNode;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [collapsedMessageIds, setCollapsedMessageIds] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesLengthRef = useRef(messages.length);
  const submittingRef = useRef(submitting);
  const orderedMessages = useMemo(() => messages, [messages]);

  useEffect(() => {
    messagesLengthRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    reportChatPanelDebug("ThreadChat:syncMessages", "sync messages from props", {
      threadId,
      initialMessagesLength: initialMessages.length,
    });
    reportPdfJumpRegression("ThreadChat:syncMessages", "sync messages from props", {
      threadId,
      initialMessagesLength: initialMessages.length,
      currentMessagesLength: messagesLengthRef.current,
      submitting: submittingRef.current,
    }, "C");
    if (
      submittingRef.current &&
      initialMessages.length < messagesLengthRef.current
    ) {
      reportPdfJumpRegression("ThreadChat:syncMessages:skip", "skip stale prop sync while submitting", {
        threadId,
        initialMessagesLength: initialMessages.length,
        currentMessagesLength: messagesLengthRef.current,
      }, "C");
      return;
    }
    setMessages(initialMessages);
  }, [initialMessages, threadId]);

  useEffect(() => {
    reportChatPanelDebug("ThreadChat:focusTextarea", "focus textarea", {
      threadId,
    });
    textareaRef.current?.focus();
  }, [threadId]);

  function resizeTextarea(target: HTMLTextAreaElement) {
    target.style.height = "0px";
    target.style.height = `${Math.min(target.scrollHeight, 220)}px`;
  }

  function toggleMessageCollapse(messageId: string) {
    setCollapsedMessageIds((current) =>
      current.includes(messageId)
        ? current.filter((id) => id !== messageId)
        : [...current, messageId],
    );
  }

  function commitMessages(nextMessages: Message[], targetThreadId = threadId) {
    reportChatPanelDebug("ThreadChat:commitMessages", "commit messages", {
      threadId: targetThreadId,
      messagesLength: nextMessages.length,
    });
    reportPdfJumpRegression("ThreadChat:commitMessages", "commit messages", {
      threadId: targetThreadId,
      messagesLength: nextMessages.length,
      submitting,
    }, "C");
    setMessages(nextMessages);
    onMessagesChange?.(targetThreadId, nextMessages);
  }

  async function handleDelete(messageId: string) {
    try {
      const response = await fetch(`/api/threads/${threadId}/messages`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messageId }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "删除失败");
      }
      const nextMessages = messages.filter((message) => message.id !== messageId);
      commitMessages(nextMessages, threadId);
    } catch (error) {
      const nextMessages = [
        ...messages,
        {
          id: createClientId("system"),
          role: "SYSTEM",
          content: error instanceof Error ? error.message : "删除失败，请稍后再试",
        },
      ];
      commitMessages(nextMessages, threadId);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim()) {
      return;
    }

    setSubmitting(true);
    const question = content.trim();
    const optimisticUserMessage = {
      id: createClientId("user"),
      role: "USER",
      content: question,
    };
    const optimisticMessages = [...messages, optimisticUserMessage];
    reportPdfJumpRegression("ThreadChat:handleSubmit:optimistic", "append optimistic user message", {
      threadId,
      previousMessagesLength: messages.length,
      optimisticMessagesLength: optimisticMessages.length,
      questionLength: question.length,
    }, "C");
    commitMessages(optimisticMessages, threadId);
    setContent("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "96px";
    }
    let targetThreadId = threadId;

    try {
      targetThreadId =
        threadId.startsWith("temp-") && onEnsureThread
          ? await onEnsureThread()
          : threadId;
      reportChatPanelDebug("ThreadChat:handleSubmit:resolvedThread", "resolved thread for submit", {
        threadId,
        targetThreadId,
      });
      const response = await fetch(`/api/threads/${targetThreadId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
        },
        body: JSON.stringify({ content: question, useSearch: true }),
      });
      const payload = (await response.json()) as Message & { error?: string };
      if (!response.ok) {
        reportChatPanelDebug("ThreadChat:handleSubmit:error", "submit failed", {
          threadId: targetThreadId,
          error: payload.error ?? "追问失败",
        });
        throw new Error(payload.error || "追问失败");
      }
      reportChatPanelDebug("ThreadChat:handleSubmit:success", "submit success", {
        threadId: targetThreadId,
        messageId: payload.id,
      });
      commitMessages([...optimisticMessages, payload], targetThreadId);
    } catch (error) {
      reportChatPanelDebug("ThreadChat:handleSubmit:catch", "submit catch", {
        threadId,
        error: error instanceof Error ? error.message : "追问失败，请稍后再试",
      });
      commitMessages([
        ...optimisticMessages,
        {
          id: createClientId("system"),
          role: "SYSTEM",
          content: error instanceof Error ? error.message : "追问失败，请稍后再试",
        },
      ], targetThreadId);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[62vh] flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-6">
        {orderedMessages.length > 0 ? orderedMessages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === "USER"
                ? "ml-auto max-w-[92%] rounded-[28px] rounded-tr-sm bg-[linear-gradient(135deg,#6366f1,#8b5cf6)] px-5 py-4 text-[15px] leading-relaxed text-white shadow-sm md:max-w-[80%]"
                : message.role === "SYSTEM"
                  ? "max-w-[92%] rounded-[28px] rounded-tl-sm border border-rose-200 bg-rose-50 px-5 py-4 text-[15px] leading-relaxed text-rose-700 shadow-sm md:max-w-[80%]"
                  : "max-w-[92%] rounded-[28px] rounded-tl-sm border border-slate-100 bg-white px-5 py-4 text-[15px] leading-relaxed text-slate-800 shadow-sm md:max-w-[80%]"
            }
          >
            <div className="mb-1 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{message.role}</p>
              <div className="flex items-center gap-2">
                {message.role === "ASSISTANT" ? (
                  <button
                    type="button"
                    onClick={() => toggleMessageCollapse(message.id)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-slate-400 transition hover:bg-white/60 hover:text-slate-700"
                  >
                    {collapsedMessageIds.includes(message.id) ? "展开" : "折叠"}
                  </button>
                ) : null}
                {message.role !== "SYSTEM" ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(message.id)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-slate-400 transition hover:bg-white/60 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除
                  </button>
                ) : null}
              </div>
            </div>
            {collapsedMessageIds.includes(message.id) ? (
              <p className="text-sm text-slate-500">这条回答已折叠</p>
            ) : renderMessageContent ? (
              renderMessageContent(message)
            ) : (
              <p className="whitespace-pre-wrap leading-6">{message.content}</p>
            )}
          </div>
        )) : emptyMessage ? (
          <div className="flex h-full min-h-[280px] items-center justify-center rounded-[28px] border border-dashed border-slate-200 bg-slate-50/80 px-6 text-center text-sm leading-6 text-slate-500">
            {emptyMessage}
          </div>
        ) : null}
      </div>
      <div className="shrink-0 p-4">
        <form
          onSubmit={handleSubmit}
          className="relative flex items-end gap-3 rounded-[24px] border border-slate-200/80 bg-white/60 p-2 shadow-sm backdrop-blur-xl transition-all focus-within:border-violet-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-500/10"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              resizeTextarea(event.target);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={submitting ? "正在回复..." : "像 ChatGPT 一样直接输入你的问题... (Enter 发送, Shift+Enter 换行)"}
            disabled={submitting}
            className="max-h-[160px] min-h-[44px] flex-1 resize-none bg-transparent px-4 py-3 text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!content.trim() || submitting}
            className="mb-1 mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] text-white shadow-md transition-transform hover:scale-105 active:scale-95 disabled:scale-100 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizonal className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
}
