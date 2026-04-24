import { HomeLibraryPanel } from "@/components/home/HomeLibraryPanel";
import { PdfUploader } from "@/components/upload/PdfUploader";
import { ModelSettingsCard } from "@/components/settings/ModelSettingsCard";
import { listRecentPapers, listTrashedPapers } from "@/lib/papers/service";

export default async function HomePage() {
  const papers = await listRecentPapers();
  const trashedPapers = await listTrashedPapers();

  return (
    <main className="academic-shell overflow-hidden">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col gap-8 px-6 py-8 lg:px-10 lg:py-10">
        <section className="academic-card grid gap-8 rounded-2xl p-8 lg:grid-cols-[1.15fr_0.85fr] lg:p-10">
          <div className="max-w-3xl">
            <p className="academic-section-title">Academic Reading Workspace</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 lg:text-5xl">
              为论文阅读、批注、对照翻译与分析而设计的研究工作台
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-8 text-slate-600 lg:text-base">
              这不是一个泛化的 AI 壳，而是围绕论文阅读场景建立的学术界面：上传 PDF，获得逐段阅读、页内批注、全文赏析、局部分析与持续问答。
            </p>
            <div className="mt-8 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">阅读模式</p>
                <p className="mt-2 font-medium text-slate-900">原文 + 联动译文 + 页内批注</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">分析结构</p>
                <p className="mt-2 font-medium text-slate-900">先全文赏析，再局部深读</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">配置方式</p>
                <p className="mt-2 font-medium text-slate-900">统一卡片切换模型与搜索</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-[var(--surface-subtle)] p-6">
            <p className="academic-section-title">Workspace Snapshot</p>
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                <p className="text-sm font-semibold text-slate-900">适合谁</p>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  研究生、博士生、教师、科研工程师，以及需要高频精读学术论文的知识工作者。
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                <p className="text-sm font-semibold text-slate-900">高频动作</p>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  上传论文、定位段落、页内批注、回看历史分析、围绕同一片段追问。
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
          <ModelSettingsCard />
          <PdfUploader />
        </section>
        <HomeLibraryPanel papers={papers} trashedPapers={trashedPapers} />
      </div>
    </main>
  );
}
