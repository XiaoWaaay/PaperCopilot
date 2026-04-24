"use client";

import { useEffect, useState } from "react";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";

function reportPdfDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "B",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point pdf-scroll-jump
  fetch("/api/debug/pdf-scroll-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "pdf-scroll-jump",
      runId: "post-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

type PdfDocumentLike = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<{
    getViewport: (args: { scale: number }) => {
      width: number;
      height: number;
    } & Record<string, unknown>;
    render: (args: {
      canvasContext: CanvasRenderingContext2D;
      viewport: Record<string, unknown>;
    }) => { promise: Promise<unknown> };
  }>;
};

function ThumbnailItem({
  pdfDocument,
  pageNumber,
  active,
  onSelect,
}: {
  pdfDocument: PdfDocumentLike;
  pageNumber: number;
  active: boolean;
  onSelect: (pageNumber: number) => void;
}) {
  const [thumbnailUrl, setThumbnailUrl] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function renderThumbnail() {
      try {
        const page = await pdfDocument.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 0.22 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
          return;
        }

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({
          canvasContext: context,
          viewport,
        }).promise;

        if (!cancelled) {
          setThumbnailUrl(canvas.toDataURL("image/png"));
        }
      } catch {
        if (!cancelled) {
          setThumbnailUrl("");
        }
      }
    }

    void renderThumbnail();

    return () => {
      cancelled = true;
    };
  }, [pageNumber, pdfDocument]);

  return (
    <button
      type="button"
      onClick={() => {
        reportPdfDebug("PdfThumbnailRail:click", "thumbnail click", {
          pageNumber,
          active,
        });
        onSelect(pageNumber);
      }}
      className={`group rounded-2xl border p-2 text-left transition ${
        active
          ? "border-violet-200 bg-violet-50 shadow-[0_14px_40px_-24px_rgba(124,58,237,0.45)]"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500">第 {pageNumber} 页</span>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnailUrl}
            alt={`第 ${pageNumber} 页缩略图`}
            className="block w-full"
          />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center text-xs text-slate-400">
            生成中...
          </div>
        )}
      </div>
    </button>
  );
}

export function PdfThumbnailRail({
  pdfDocument,
  currentPageNumber,
  onSelectPage,
}: {
  pdfDocument: PdfDocumentLike;
  currentPageNumber: number;
  onSelectPage: (pageNumber: number) => void;
}) {
  const pages = Array.from({ length: pdfDocument.numPages }, (_, index) => index + 1);

  return (
    <aside className="flex h-full w-full flex-col bg-white/95 p-3">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {pages.map((pageNumber) => (
          <ThumbnailItem
            key={pageNumber}
            pdfDocument={pdfDocument}
            pageNumber={pageNumber}
            active={currentPageNumber === pageNumber}
            onSelect={onSelectPage}
          />
        ))}
      </div>
    </aside>
  );
}
