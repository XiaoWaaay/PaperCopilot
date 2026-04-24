"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2, XCircle } from "lucide-react";

function reportSelectionTrashLagDebug(args: {
  hypothesisId: string;
  location: string;
  msg: string;
  data?: Record<string, unknown>;
}) {
  // #region debug-point B:selection-trash-lag-report
  fetch("http://127.0.0.1:7777/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "selection-trash-lag",
      runId: "pre-fix",
      hypothesisId: args.hypothesisId,
      location: args.location,
      msg: `[DEBUG] ${args.msg}`,
      data: args.data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

type PaperItem = {
  id: string;
  title: string;
  sourceFileName: string;
  status: string;
  updatedAt: string | Date;
  deletedAt?: string | Date | null;
  purgeAfterAt?: string | Date | null;
};

export function PaperManagementList({
  papers,
  mode,
}: {
  papers: PaperItem[];
  mode: "active" | "trash";
}) {
  const router = useRouter();
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const items = useMemo(
    () => papers.filter((paper) => !hiddenIds.includes(paper.id)),
    [papers, hiddenIds],
  );

  async function trashPaper(paperId: string) {
    reportSelectionTrashLagDebug({
      hypothesisId: "D",
      location: "PaperManagementList:trashPaper",
      msg: "trash started",
      data: {
        paperId,
        mode,
      },
    });
    setHiddenIds((current) => [...current, paperId]);
    const response = await fetch(`/api/papers/${paperId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "trash" }),
    });
    if (!response.ok) {
      setHiddenIds((current) => current.filter((id) => id !== paperId));
      return;
    }
    reportSelectionTrashLagDebug({
      hypothesisId: "E",
      location: "PaperManagementList:trashPaper",
      msg: "trash request resolved",
      data: {
        paperId,
      },
    });
    router.refresh();
  }

  async function restorePaper(paperId: string) {
    setHiddenIds((current) => [...current, paperId]);
    const response = await fetch(`/api/papers/${paperId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "restore" }),
    });
    if (!response.ok) {
      setHiddenIds((current) => current.filter((id) => id !== paperId));
      return;
    }
    reportSelectionTrashLagDebug({
      hypothesisId: "E",
      location: "PaperManagementList:restorePaper",
      msg: "restore request resolved",
      data: {
        paperId,
      },
    });
    router.refresh();
  }

  async function permanentlyDeletePaper(paperId: string) {
    setHiddenIds((current) => [...current, paperId]);
    const response = await fetch(`/api/papers/${paperId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setHiddenIds((current) => current.filter((id) => id !== paperId));
      return;
    }
    reportSelectionTrashLagDebug({
      hypothesisId: "E",
      location: "PaperManagementList:permanentDelete",
      msg: "permanent delete resolved",
      data: {
        paperId,
      },
    });
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      {items.map((paper) => (
        <div
          key={paper.id}
          className="academic-card flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4"
        >
          <div className="min-w-0">
            <a
              href={mode === "active" ? `/papers/${paper.id}` : undefined}
              className="block text-[15px] font-semibold text-slate-950"
            >
              {paper.title}
            </a>
            <p className="mt-1 text-sm text-slate-500">{paper.sourceFileName}</p>
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-400">
              状态：{paper.status}
            </p>
            {mode === "trash" && paper.purgeAfterAt ? (
              <p className="mt-2 text-xs text-rose-600">
                将在 {new Date(paper.purgeAfterAt).toLocaleDateString()} 后自动清理
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {mode === "active" ? (
              <button
                type="button"
                onClick={() => trashPaper(paper.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <Trash2 className="h-4 w-4" />
                删除
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => restorePaper(paper.id)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  恢复
                </button>
                <button
                  type="button"
                  onClick={() => permanentlyDeletePaper(paper.id)}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 transition hover:border-rose-300 hover:bg-rose-100"
                >
                  <XCircle className="h-4 w-4" />
                  彻底删除
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
