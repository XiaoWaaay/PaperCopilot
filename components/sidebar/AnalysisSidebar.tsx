"use client";

import { useMemo, useState } from "react";
import { BookOpenText, Globe2, SearchCheck, Sparkles, Wand2 } from "lucide-react";
import { GlobalAnalysisPanel } from "@/components/sidebar/GlobalAnalysisPanel";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { cn } from "@/lib/utils";

type Thread = {
  id: string;
  type: "LOCAL" | "GLOBAL" | "GENERAL";
  title: string;
  messages: Array<{ id: string; role: string; content: string }>;
  highlightId?: string | null;
};

export function AnalysisSidebar({
  paperId,
  threads,
  activeHighlightId,
}: {
  paperId: string;
  threads: Thread[];
  activeHighlightId: string | null;
}) {
  const [tab, setTab] = useState<"local" | "global">("local");
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [generatedGlobalThread, setGeneratedGlobalThread] = useState<Thread | null>(
    threads.find((thread) => thread.type === "GLOBAL") ?? null,
  );
  const activeLocalThread = useMemo(
    () => threads.find((thread) => thread.highlightId === activeHighlightId) ?? null,
    [activeHighlightId, threads],
  );
  const globalThread = generatedGlobalThread ?? threads.find((thread) => thread.type === "GLOBAL") ?? null;

  async function handleGenerateGlobalAnalysis() {
    setLoadingGlobal(true);
    try {
      const response = await fetch(`/api/papers/${paperId}/global-analysis`, {
        method: "POST",
        headers: buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
      });
      const payload = (await response.json()) as Thread;
      setGeneratedGlobalThread(payload);
      setTab("global");
    } finally {
      setLoadingGlobal(false);
    }
  }

  return (
    <aside className="flex h-full flex-col rounded-[36px] border border-white/60 bg-white/78 p-5 shadow-[0_30px_120px_-55px_rgba(79,70,229,0.4)] backdrop-blur">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div>
          <p className="text-sm font-medium text-violet-600">分析中心</p>
          <h2 className="text-lg font-semibold text-slate-900">局部分析与全局赏析</h2>
        </div>
        <button
          type="button"
          onClick={handleGenerateGlobalAnalysis}
          disabled={loadingGlobal}
          className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] px-4 py-2 text-sm font-medium text-white shadow-lg shadow-violet-500/20 disabled:bg-slate-400"
        >
          <Sparkles className="h-4 w-4" />
          {loadingGlobal ? "分析中..." : "生成全局分析"}
        </button>
      </div>
      <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/80 px-4 py-3 text-sm leading-6 text-violet-700">
        <div className="inline-flex items-center gap-2 font-medium">
          <Wand2 className="h-4 w-4" />
          这里会根据你当前浏览器里填写的模型配置执行分析。
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {[
          { key: "local", label: "功能列表" },
          { key: "global", label: "全局赏析" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as "local" | "global")}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition",
              tab === item.key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex-1 overflow-y-auto pr-1">
        {tab === "local" ? (
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm font-semibold text-slate-950">精细研究功能列表</p>
              <div className="mt-4 grid gap-3">
                {[
                  {
                    title: "选中局部片段",
                    desc: "在原文或译文中选中一段内容，创建带颜色的批注和下划线。",
                    icon: BookOpenText,
                  },
                  {
                    title: "局部联网分析",
                    desc: "对选中内容触发大模型分析，并结合服务端联网搜索补充背景信息。",
                    icon: SearchCheck,
                  },
                  {
                    title: "复盘备注",
                    desc: "在段落旁边记录你自己的总结，下次点击同一高亮时可以回顾。",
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
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-5 text-sm leading-7 text-slate-500">
              {activeLocalThread
                ? "当前已有一条局部分析线程处于激活状态。你可以点击正文中的彩色高亮，右侧抽屉会立即展开。"
                : "当前还没有激活的局部分析。请先在正文中选中一段内容并创建彩色高亮。"}
            </div>
          </div>
        ) : (
          <GlobalAnalysisPanel thread={globalThread} />
        )}
      </div>
    </aside>
  );
}
