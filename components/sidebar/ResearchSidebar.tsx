"use client";

import { useMemo, useState } from "react";
import { BookOpenText, Globe2, Languages, SearchCheck, Sparkles } from "lucide-react";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { GlobalAnalysisPanel } from "@/components/sidebar/GlobalAnalysisPanel";

type Thread = {
  id: string;
  type: "LOCAL" | "GLOBAL" | "GENERAL";
  title: string;
  messages: Array<{ id: string; role: string; content: string }>;
};

type Highlight = {
  id: string;
  color: string;
  quoteText: string;
  noteSummary?: string | null;
};

export function ResearchSidebar({
  paperId,
  threads,
  highlights,
  activeHighlight,
  excerptText,
  translatedExcerpt,
  onHighlightSelect,
}: {
  paperId: string;
  threads: Thread[];
  highlights: Highlight[];
  activeHighlight: Highlight | null;
  excerptText: string;
  translatedExcerpt: string;
  onHighlightSelect: (highlightId: string) => void;
}) {
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [generatedGlobalThread, setGeneratedGlobalThread] = useState<Thread | null>(
    threads.find((thread) => thread.type === "GLOBAL") ?? null,
  );

  const globalThread = useMemo(
    () => generatedGlobalThread ?? threads.find((thread) => thread.type === "GLOBAL") ?? null,
    [generatedGlobalThread, threads],
  );

  async function handleGenerateGlobalAnalysis() {
    setLoadingGlobal(true);
    try {
      const response = await fetch(`/api/papers/${paperId}/global-analysis`, {
        method: "POST",
        headers: buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
      });
      const payload = (await response.json()) as Thread;
      setGeneratedGlobalThread(payload);
    } finally {
      setLoadingGlobal(false);
    }
  }

  return (
    <aside className="flex h-[calc(100vh-13rem)] flex-col gap-4 rounded-[36px] border border-white/60 bg-white/80 p-5 shadow-[0_30px_120px_-55px_rgba(79,70,229,0.32)] backdrop-blur">
      <div className="rounded-3xl border border-violet-100 bg-violet-50/80 p-4">
        <p className="text-sm font-semibold text-violet-700">联动译文面板</p>
        <div className="mt-3 rounded-2xl bg-white/80 p-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            <Languages className="h-3.5 w-3.5 text-violet-500" />
            当前片段
          </div>
          <p className="mt-3 text-sm leading-7 text-slate-700">
            {excerptText || "在 PDF 中选中一段原文或点击已有高亮后，这里会显示当前片段。"}
          </p>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">译文</p>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {translatedExcerpt || "如为英文论文，这里会显示与当前选区联动的译文；中文论文会保持原文。"}
            </p>
          </div>
          {activeHighlight?.noteSummary ? (
            <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50 px-3 py-3 text-sm leading-6 text-violet-700">
              我的总结：{activeHighlight.noteSummary}
            </div>
          ) : null}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-950">研究功能列表</p>
            <p className="mt-1 text-sm text-slate-500">围绕当前选区进行精细化研读。</p>
          </div>
          <button
            type="button"
            onClick={handleGenerateGlobalAnalysis}
            disabled={loadingGlobal}
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] px-4 py-2 text-sm font-medium text-white disabled:bg-slate-400"
          >
            <Sparkles className="h-4 w-4" />
            {loadingGlobal ? "分析中..." : "全局赏析"}
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          {[
            {
              title: "原位 PDF 批注",
              desc: "在原始 PDF 页面上高亮、批注并保留页坐标位置。",
              icon: BookOpenText,
            },
            {
              title: "AI 联网分析",
              desc: "对当前选区调用大模型并结合联网搜索进行客观解析。",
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
              <div key={item.title} className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-slate-900">
                  <Icon className="h-4 w-4 text-violet-500" />
                  {item.title}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-950">批注列表</p>
        <p className="mt-1 text-sm text-slate-500">点击任意批注可快速回到 PDF 中对应位置。</p>
        <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
          {highlights.length > 0 ? (
            highlights.map((highlight) => (
              <button
                key={highlight.id}
                type="button"
                onClick={() => onHighlightSelect(highlight.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  activeHighlight?.id === highlight.id
                    ? "border-violet-200 bg-violet-50"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1 inline-flex h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: highlight.color }}
                  />
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm leading-6 text-slate-700">
                      {highlight.quoteText}
                    </p>
                    {highlight.noteSummary ? (
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-violet-700">
                        我的总结：{highlight.noteSummary}
                      </p>
                    ) : null}
                  </div>
                </div>
              </button>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500">
              还没有批注。先在 PDF 里选中一段文字并创建第一条 AI 批注。
            </div>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <GlobalAnalysisPanel thread={globalThread} />
      </div>
    </aside>
  );
}
