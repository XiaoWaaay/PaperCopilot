"use client";

import {
  MonitoredHighlightContainer,
  TextHighlight,
  type Highlight as PdfLibHighlight,
  useHighlightContainerContext,
} from "@noxan/react-pdf-highlighter-extended";

type StoredPdfHighlight = PdfLibHighlight & {
  color?: string;
  comment?: string;
  quoteText?: string;
  noteSummary?: string | null;
};

export function PdfHighlightContainer({
  onOpen,
}: {
  onOpen: (highlightId: string) => void;
}) {
  const { highlight, isScrolledTo } = useHighlightContainerContext<StoredPdfHighlight>();

  return (
    <MonitoredHighlightContainer
      highlightTip={
        highlight.noteSummary || highlight.quoteText
          ? {
              position: highlight.position,
              content: (
                <div className="max-w-sm rounded-2xl border border-white/60 bg-white/95 px-4 py-3 text-sm leading-6 text-slate-700 shadow-[0_20px_80px_-35px_rgba(15,23,42,0.35)]">
                  <div className="font-medium text-slate-950">批注预览</div>
                  {highlight.noteSummary ? (
                    <div className="mt-2 text-violet-700">{highlight.noteSummary}</div>
                  ) : null}
                  {highlight.quoteText ? (
                    <div className="mt-2 text-slate-500">{highlight.quoteText}</div>
                  ) : null}
                </div>
              ),
            }
          : undefined
      }
    >
      <div>
        <TextHighlight
          highlight={highlight}
          isScrolledTo={isScrolledTo}
          onClick={() => onOpen(highlight.id)}
          style={{
            background: `${highlight.color || "#7c3aed"}55`,
            borderBottom: `2px solid ${highlight.color || "#7c3aed"}`,
            cursor: "pointer",
          }}
        />
        <div
          className="absolute z-[9] h-px"
          style={{
            left: `${highlight.position.boundingRect.left + highlight.position.boundingRect.width}px`,
            top: `${highlight.position.boundingRect.top + 12}px`,
            width: "14px",
            backgroundColor: highlight.color || "#7c3aed",
          }}
        />
        <button
          type="button"
          onClick={() => onOpen(highlight.id)}
          className="absolute z-10 flex min-h-8 min-w-8 items-center justify-center rounded-r-2xl rounded-tl-2xl border border-violet-200 bg-white px-2 text-[10px] font-semibold text-violet-700 shadow-[0_10px_30px_-12px_rgba(124,58,237,0.35)]"
          style={{
            left: `${highlight.position.boundingRect.left + highlight.position.boundingRect.width + 14}px`,
            top: `${highlight.position.boundingRect.top}px`,
          }}
        >
          注
        </button>
      </div>
    </MonitoredHighlightContainer>
  );
}
