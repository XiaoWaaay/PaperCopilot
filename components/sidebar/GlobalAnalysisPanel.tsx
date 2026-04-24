import { useEffect, useState } from "react";
import { Loader2, SearchCheck, Sparkles } from "lucide-react";
import { ThreadChat } from "@/components/chat/ThreadChat";
import { CollapsibleCard } from "@/components/common/CollapsibleCard";

export function GlobalAnalysisPanel({
  thread,
  loading = false,
  statusMeta,
  errorMessage,
}: {
  thread: {
    id: string;
    title: string;
    messages: Array<{ id: string; role: string; content: string }>;
  } | null;
  loading?: boolean;
  statusMeta?: {
    providerLabel: string;
    model: string;
    baseUrl: string;
    hasModelConfig: boolean;
    hasSearchConfig: boolean;
  };
  errorMessage?: string;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!loading) {
      setElapsedSeconds(0);
      return;
    }

    setElapsedSeconds(0);
    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [loading]);

  if (!thread && !loading && !errorMessage) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-[15px] leading-relaxed text-slate-500 shadow-sm">
        正文载入后会自动开始全文赏析。完成前，局部分析会等待这一步结束，以确保全文上下文不会丢失。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {loading ? (
        <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="mt-0.5 shrink-0 rounded-md bg-white p-2.5 text-blue-600 shadow-sm border border-slate-200">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-slate-900">全文赏析正在实时生成</p>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">
                已运行 {elapsedSeconds}s。当前会先完成全文级严谨审稿分析，再解锁局部分析。
              </p>
              {statusMeta ? (
                <div className="mt-4 grid gap-3 text-[13px] leading-relaxed text-slate-600 md:grid-cols-2">
                  <div className="rounded-lg bg-white px-4 py-2.5 shadow-sm border border-slate-200">
                    <span className="font-semibold text-slate-900">模型提供商：</span>
                    {statusMeta.providerLabel}
                  </div>
                  <div className="rounded-lg bg-white px-4 py-2.5 shadow-sm border border-slate-200">
                    <span className="font-semibold text-slate-900">模型：</span>
                    {statusMeta.model || "未填写"}
                  </div>
                  <div className="col-span-full rounded-lg bg-white px-4 py-2.5 shadow-sm border border-slate-200">
                    <span className="font-semibold text-slate-900">Base URL：</span>
                    <span className="break-all">{statusMeta.baseUrl || "未填写"}</span>
                  </div>
                  <div className="rounded-lg bg-white px-4 py-2.5 shadow-sm border border-slate-200">
                    <span className="font-semibold text-slate-900">模型配置：</span>
                    {statusMeta.hasModelConfig ? "已配置，将发起真实调用" : "未配置，可能回退到示例结果"}
                  </div>
                  <div className="rounded-lg bg-white px-4 py-2.5 shadow-sm border border-slate-200">
                    <span className="font-semibold text-slate-900">搜索增强：</span>
                    {statusMeta.hasSearchConfig ? "已配置独立搜索" : "未配置独立搜索，将回退到服务端默认搜索"}
                  </div>
                </div>
              ) : null}
              <div className="mt-5 flex flex-col gap-2.5 text-[13px] leading-relaxed text-slate-600">
                <div className="inline-flex items-center gap-2.5 rounded-lg bg-white px-4 py-2 shadow-sm border border-slate-200">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  正在汇总全文主问题、方法路线、实验证据链与写作结构
                </div>
                <div className="inline-flex items-center gap-2.5 rounded-lg bg-white px-4 py-2 shadow-sm border border-slate-200">
                  <SearchCheck className="h-4 w-4 text-blue-600" />
                  正在吸收搜索补充，避免只依赖模型内置知识
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {errorMessage ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-[15px] leading-relaxed text-rose-700 shadow-sm">
          全文赏析调用失败：{errorMessage}
        </div>
      ) : null}
      {thread ? (
        <CollapsibleCard title={thread.title}>
          <ThreadChat threadId={thread.id} initialMessages={thread.messages} />
        </CollapsibleCard>
      ) : null}
    </div>
  );
}
