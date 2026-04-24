import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PaperWorkspace } from "@/components/paper/PaperWorkspace";
import { getPaperDetail } from "@/lib/papers/service";

export default async function PaperPage({
  params,
}: {
  params: Promise<{ paperId: string }>;
}) {
  const { paperId } = await params;
  const paper = await getPaperDetail(paperId);

  if (!paper) {
    notFound();
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,#ddd6fe_0,transparent_24%),radial-gradient(circle_at_top_right,#bfdbfe_0,transparent_18%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_50%,#ffffff_100%)]" />
      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-6 px-6 py-8 lg:px-8">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/70 bg-white/80 px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Link>
        <PaperWorkspace
          paper={{
            id: paper.id,
            title: paper.title,
            status: paper.status,
            sourceLanguage: paper.sourceLanguage,
            blocks: paper.blocks,
            highlights: paper.highlights.map((item) => ({
              id: item.id,
              color: item.color,
              quoteText: item.quoteText,
              noteSummary: item.noteSummary,
              anchorData: item.anchorData as Record<string, unknown>,
              thread: item.thread
                ? {
                    id: item.thread.id,
                    title: item.thread.title,
                    type: item.thread.type,
                    messages: item.thread.messages.map((message) => ({
                      id: message.id,
                      role: message.role,
                      content: message.content,
                    })),
                  }
                : null,
            })),
            threads: paper.threads.map((thread) => ({
              id: thread.id,
              title: thread.title,
              type: thread.type,
              highlightId: thread.highlightId,
              saved: thread.saved,
              isCollapsed: thread.isCollapsed,
              archived: thread.archived,
              messages: thread.messages.map((message) => ({
                id: message.id,
                role: message.role,
                content: message.content,
              })),
            })),
          }}
        />
      </div>
    </main>
  );
}
