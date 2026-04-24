import Link from "next/link";
import { FileText, MessageSquareMore, Sparkles } from "lucide-react";
import type { AwaitedReturn } from "@/types/helpers";
import { listRecentPapers } from "@/lib/papers/service";

export function PaperList({ papers }: { papers: AwaitedReturn<typeof listRecentPapers> }) {
  if (papers.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-8 text-center text-sm text-slate-500">
        还没有上传论文，先添加第一篇 PDF 来体验双语阅读和分析功能。
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {papers.map((paper) => (
        <Link
          key={paper.id}
          href={`/papers/${paper.id}`}
          className="rounded-[30px] border border-white/60 bg-white/85 p-5 shadow-[0_24px_100px_-50px_rgba(15,23,42,0.3)] transition hover:-translate-y-1 hover:shadow-[0_30px_120px_-50px_rgba(79,70,229,0.3)]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <FileText className="h-4 w-4" />
                <span>{paper.sourceFileName}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900">{paper.title}</h3>
              <p className="text-sm text-slate-500">状态：{paper.status}</p>
            </div>
            <div className="grid min-w-36 gap-2 rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                {paper._count.blocks} 个段落
              </span>
              <span className="inline-flex items-center gap-2">
                <MessageSquareMore className="h-4 w-4 text-emerald-500" />
                {paper._count.threads} 条分析线程
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
