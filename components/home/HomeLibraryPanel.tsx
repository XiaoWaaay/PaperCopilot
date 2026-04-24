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
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索论文名"
            className="w-64 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock3 className="h-5 w-5 text-violet-500" />
            <h2 className="text-lg font-semibold text-slate-950">历史论文</h2>
          </div>
          <PaperManagementList papers={filteredPapers} mode="active" />
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Archive className="h-5 w-5 text-violet-500" />
            <h2 className="text-lg font-semibold text-slate-950">回收站</h2>
          </div>
          <PaperManagementList papers={filteredTrash} mode="trash" />
        </div>
      </div>
    </section>
  );
}
