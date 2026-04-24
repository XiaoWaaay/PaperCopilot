"use client";

import { useMemo, useState } from "react";
import { Archive, Clock3, Search } from "lucide-react";
import { PaperManagementList } from "@/components/home/PaperManagementList";

type PaperItem = {
  id: string;
  title: string;
  sourceFileName: string;
  status: string;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  purgeAfterAt?: string | Date | null;
};

export function HomeLibraryPanel({
  papers,
  trashedPapers,
}: {
  papers: PaperItem[];
  trashedPapers: PaperItem[];
}) {
  const [query, setQuery] = useState("");

  const keyword = query.trim().toLowerCase();
  const filteredPapers = useMemo(
    () =>
      keyword
        ? papers.filter((paper) => paper.title.toLowerCase().includes(keyword))
        : papers,
    [papers, keyword],
  );
  const filteredTrash = useMemo(
    () =>
      keyword
        ? trashedPapers.filter((paper) => paper.title.toLowerCase().includes(keyword))
        : trashedPapers,
    [trashedPapers, keyword],
  );

  return (
    <section className="space-y-6">
      <div className="academic-card rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="academic-section-title">Library</p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">论文资料库</h2>
            <p className="mt-2 text-[15px] leading-8 text-slate-600">
              统一管理已上传论文、持续阅读中的项目，以及已移入回收站的历史资料。
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索论文标题"
              className="w-64 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <Clock3 className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-950">历史论文</h3>
              <p className="text-sm text-slate-500">用于持续阅读、回看批注和追问的主工作区。</p>
            </div>
          </div>
          <PaperManagementList papers={filteredPapers} mode="active" />
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <Archive className="h-4 w-4 text-slate-700" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-950">回收站</h3>
              <p className="text-sm text-slate-500">保留最近删除的论文，支持恢复或彻底清理。</p>
            </div>
          </div>
          <PaperManagementList papers={filteredTrash} mode="trash" />
        </div>
      </div>
    </section>
  );
}
