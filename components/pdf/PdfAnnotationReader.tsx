"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileStack,
  Search,
  StickyNote,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  PdfHighlighter,
  PdfLoader,
  type Highlight as PdfLibHighlight,
  type HighlightType,
  type PdfScaleValue,
  type PdfHighlighterUtils,
  type PdfSelection,
  type ScaledPosition,
} from "@noxan/react-pdf-highlighter-extended";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";
import { PdfHighlightContainer } from "@/components/pdf/PdfHighlightContainer";
import { PdfSelectionTip } from "@/components/pdf/PdfSelectionTip";
import { PdfThumbnailRail } from "@/components/pdf/PdfThumbnailRail";
import { isRuntimeDebugEnabled } from "@/lib/debug/runtime";
import type { PaperSourceLanguage } from "@/types/domain";

type PaperHighlight = {
  id: string;
  color: string;
  quoteText: string;
  noteSummary?: string | null;
  anchorData: Record<string, unknown>;
  thread?: {
    id: string;
    title: string;
    type: "LOCAL" | "GLOBAL" | "GENERAL";
    messages: Array<{ id: string; role: string; content: string }>;
  } | null;
};

type StoredPdfHighlight = PdfLibHighlight & {
  color: string;
  quoteText: string;
  noteSummary?: string | null;
};

const PdfHighlighterPane = memo(function PdfHighlighterPane({
  containerClassName,
  viewerContainerRef,
  pdfDocument,
  pdfHighlights,
  onSelection,
  onUtilsRef,
  scaleValue,
  onOpenHighlight,
}: {
  containerClassName: string;
  viewerContainerRef: React.RefObject<HTMLDivElement | null>;
  pdfDocument: Parameters<typeof PdfHighlighter>[0]["pdfDocument"];
  pdfHighlights: StoredPdfHighlight[];
  onSelection: (selection: PdfSelection) => void;
  onUtilsRef: (utils: PdfHighlighterUtils) => void;
  scaleValue: PdfScaleValue;
  onOpenHighlight: (highlightId: string) => void;
}) {
  const stablePdfDocumentRef = useRef(pdfDocument);

  return (
    <div ref={viewerContainerRef} className={containerClassName}>
      <PdfHighlighter
        pdfDocument={stablePdfDocumentRef.current}
        highlights={pdfHighlights}
        onSelection={onSelection}
        utilsRef={onUtilsRef}
        enableAreaSelection={(event) => event.altKey}
        pdfScaleValue={scaleValue}
        textSelectionColor="rgba(124, 58, 237, 0.25)"
        style={{ minHeight: "78vh", height: "auto" }}
      >
        <PdfHighlightContainer onOpen={onOpenHighlight} />
      </PdfHighlighter>
    </div>
  );
});

function reportPdfDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "A",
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

function reportLocalAnalysisLayoutJump(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "B",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point local-analysis-layout-jump
  fetch("/api/debug/local-analysis-layout-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "local-analysis-layout-jump",
      runId: "pre-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

function reportSelectJump(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "A",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point select-jump
  fetch("/api/debug/select-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "select-jump",
      runId: "pre-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

function reportPdfRandomJump(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "A",
) {
  if (!isRuntimeDebugEnabled()) {
    return;
  }
  // #region debug-point pdf-random-jump
  fetch("/api/debug/pdf-random-jump", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "pdf-random-jump",
      runId: "pre-fix",
      hypothesisId,
      location,
      msg,
      data: data ?? {},
      ts: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
}

function isPdfAnchor(
  anchorData: Record<string, unknown>,
): anchorData is {
  kind: "pdf";
  type?: HighlightType;
  position: ScaledPosition;
} {
  return anchorData.kind === "pdf" && Boolean(anchorData.position);
}

export function PdfAnnotationReader({
  paperId,
  sourceLanguage,
  highlights,
  activeHighlightId,
  translatedExcerpt,
  requestedPageNumber,
  onPageJumpHandled,
  onHighlightClick,
  onHighlightCreated,
  onFocusExcerptChange,
}: {
  paperId: string;
  sourceLanguage: PaperSourceLanguage;
  highlights: PaperHighlight[];
  activeHighlightId: string | null;
  translatedExcerpt: string;
  requestedPageNumber: number | null;
  onPageJumpHandled: () => void;
  onHighlightClick: (highlightId: string) => void;
  onHighlightCreated: (highlight: PaperHighlight) => void;
  onFocusExcerptChange: (payload: { text: string; highlightId?: string | null }) => void;
}) {
  const pageStorageKey = `paper-reader:${paperId}:page`;
  const scaleStorageKey = `paper-reader:${paperId}:scale`;
  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const highlighterUtilsRef = useRef<PdfHighlighterUtils | null>(null);
  const boundViewerContainerRef = useRef<HTMLElement | null>(null);
  const viewerScrollHandlerRef = useRef<(() => void) | null>(null);
  const pageSyncTimeoutRef = useRef<number | null>(null);
  const pendingPageRef = useRef<number | null>(null);
  const currentPageRef = useRef<number>(1);
  const selectionScrollTopRef = useRef<number | null>(null);
  const selectionLockedScrollTopRef = useRef<number | null>(null);
  const selectionGuardRef = useRef(false);
  const selectionPageRef = useRef<number | null>(null);
  const selectionGuardTimeoutRef = useRef<number | null>(null);
  const highlightGuardRef = useRef(false);
  const highlightPageRef = useRef<number | null>(null);
  const highlightLockedScrollTopRef = useRef<number | null>(null);
  const highlightGuardTimeoutRef = useRef<number | null>(null);
  const stabilityGuardUntilRef = useRef<number>(0);
  const stabilityPageRef = useRef<number | null>(null);
  const stabilityScrollTopRef = useRef<number | null>(null);
  const previousActiveHighlightIdRef = useRef<string | null>(activeHighlightId);
  const [viewerError, setViewerError] = useState<string>("");
  const [pendingSelection, setPendingSelection] = useState<PdfSelection | null>(null);
  const [selectionAnchor, setSelectionAnchor] = useState<{ left: number; top: number } | null>(null);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showPageAnnotations, setShowPageAnnotations] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [pageNumber, setPageNumber] = useState(() => {
    if (typeof window === "undefined") {
      return 1;
    }

    const stored = window.sessionStorage.getItem(pageStorageKey);
    return stored ? Number(stored) || 1 : 1;
  });
  const [scaleValue, setScaleValue] = useState<PdfScaleValue>(() => {
    if (typeof window === "undefined") {
      return "page-width";
    }

    const stored = window.sessionStorage.getItem(scaleStorageKey);
    if (stored === "page-width" || stored === "page-fit" || stored === "auto" || stored === "page-actual" || stored === "page-height") {
      return stored;
    }

    const numericValue = Number(stored);
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : "page-width";
  });

  const syncStoredPage = useCallback((nextPage: number) => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(pageStorageKey, String(nextPage));
    }
  }, [pageStorageKey]);

  const restoreViewerPosition = useCallback((reason: string) => {
    const viewer = highlighterUtilsRef.current?.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    const targetScrollTop =
      selectionLockedScrollTopRef.current ?? selectionScrollTopRef.current;
    const targetPage = selectionPageRef.current ?? currentPageRef.current;

    requestAnimationFrame(() => {
      if (viewer && targetPage) {
        viewer.scrollPageIntoView({ pageNumber: targetPage });
      }

      requestAnimationFrame(() => {
        if (container && targetScrollTop !== null) {
          container.scrollTop = targetScrollTop;
        }
        reportSelectJump("PdfAnnotationReader:restoreViewerPosition", "restore viewer position", {
          reason,
          targetPage,
          targetScrollTop,
          actualScrollTop: container?.scrollTop ?? null,
          viewerCurrentPage: viewer?.currentPageNumber ?? null,
          selectionGuard: selectionGuardRef.current,
        }, "C");
        reportPdfDebug("PdfAnnotationReader:restoreViewerPosition", "restore viewer position", {
          reason,
          targetPage,
          targetScrollTop,
          actualScrollTop: container?.scrollTop ?? null,
          viewerCurrentPage: viewer?.currentPageNumber ?? null,
        }, "C");
      });
    });
  }, []);

  const bindViewerScrollContainer = useCallback((utils: PdfHighlighterUtils) => {
    const viewer = utils.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    if (!container || boundViewerContainerRef.current === container) {
      return;
    }

    if (boundViewerContainerRef.current && viewerScrollHandlerRef.current) {
      boundViewerContainerRef.current.removeEventListener("scroll", viewerScrollHandlerRef.current);
    }

    const updatePageFromScroll = () => {
      const currentViewer = highlighterUtilsRef.current?.getViewer();
      const currentPage = currentViewer?.currentPageNumber;
      const nextScrollTop = container.scrollTop;
      reportPdfDebug("PdfAnnotationReader:viewerScroll", "viewer scroll", {
        currentPage: currentPage ?? null,
        previousPageRef: currentPageRef.current,
        containerScrollTop: nextScrollTop,
        windowScrollY: typeof window !== "undefined" ? window.scrollY : null,
      }, "A");
      reportSelectJump("PdfAnnotationReader:viewerScroll", "viewer scroll", {
        currentPage: currentPage ?? null,
        previousPageRef: currentPageRef.current,
        containerScrollTop: nextScrollTop,
        selectionGuard: selectionGuardRef.current,
        selectionPageRef: selectionPageRef.current,
        lockedScrollTop: selectionLockedScrollTopRef.current,
      }, "A");
      reportPdfRandomJump("PdfAnnotationReader:viewerScroll", "viewer scroll", {
        currentPage: currentPage ?? null,
        previousPageRef: currentPageRef.current,
        containerScrollTop: nextScrollTop,
        selectionGuard: selectionGuardRef.current,
        highlightGuard: highlightGuardRef.current,
        activeHighlightId,
        requestedPageNumber,
      }, "B");

      if (
        Date.now() < stabilityGuardUntilRef.current &&
        currentPage === 1 &&
        nextScrollTop <= 8 &&
        (stabilityPageRef.current ?? 1) > 1
      ) {
        reportPdfRandomJump("PdfAnnotationReader:stabilityGuard", "ignore reset-to-top during stability window", {
          currentPage,
          previousPageRef: currentPageRef.current,
          containerScrollTop: nextScrollTop,
          stabilityPage: stabilityPageRef.current,
          stabilityScrollTop: stabilityScrollTopRef.current,
          guardRemainingMs: Math.max(0, stabilityGuardUntilRef.current - Date.now()),
          activeHighlightId,
          requestedPageNumber,
        }, "A");
        requestAnimationFrame(() => {
          const targetViewer = highlighterUtilsRef.current?.getViewer();
          const targetContainer = targetViewer?.container as HTMLElement | undefined;
          if (targetViewer && stabilityPageRef.current) {
            targetViewer.scrollPageIntoView({ pageNumber: stabilityPageRef.current });
          }
          if (targetContainer && stabilityScrollTopRef.current !== null) {
            targetContainer.scrollTop = stabilityScrollTopRef.current;
          }
        });
        return;
      }

      if (
        selectionGuardRef.current &&
        currentPage === 1 &&
        nextScrollTop <= 8 &&
        (selectionPageRef.current ?? 1) > 1
      ) {
        reportPdfDebug("PdfAnnotationReader:selectionGuard", "ignore reset-to-top during selection", {
          currentPage,
          selectionPage: selectionPageRef.current,
          containerScrollTop: nextScrollTop,
          lockedScrollTop: selectionLockedScrollTopRef.current,
        }, "C");
        requestAnimationFrame(() => {
          const targetViewer = highlighterUtilsRef.current?.getViewer();
          const targetContainer = targetViewer?.container as HTMLElement | undefined;
          if (targetViewer && selectionPageRef.current) {
            targetViewer.scrollPageIntoView({ pageNumber: selectionPageRef.current });
          }
          if (targetContainer && selectionLockedScrollTopRef.current !== null) {
            targetContainer.scrollTop = selectionLockedScrollTopRef.current;
          }
        });
        return;
      }

      if (
        highlightGuardRef.current &&
        currentPage === 1 &&
        nextScrollTop <= 8 &&
        (highlightPageRef.current ?? 1) > 1
      ) {
        reportLocalAnalysisLayoutJump("PdfAnnotationReader:highlightGuard", "ignore reset-to-top during highlight open", {
          currentPage,
          highlightPage: highlightPageRef.current,
          containerScrollTop: nextScrollTop,
          lockedScrollTop: highlightLockedScrollTopRef.current,
        }, "A");
        requestAnimationFrame(() => {
          const targetViewer = highlighterUtilsRef.current?.getViewer();
          const targetContainer = targetViewer?.container as HTMLElement | undefined;
          if (targetViewer && highlightPageRef.current) {
            targetViewer.scrollPageIntoView({ pageNumber: highlightPageRef.current });
          }
          if (targetContainer && highlightLockedScrollTopRef.current !== null) {
            targetContainer.scrollTop = highlightLockedScrollTopRef.current;
          }
        });
        return;
      }

      selectionScrollTopRef.current = nextScrollTop;

      if (currentPage && currentPage !== currentPageRef.current) {
        currentPageRef.current = currentPage;
        if (pageSyncTimeoutRef.current) {
          window.clearTimeout(pageSyncTimeoutRef.current);
        }
        pageSyncTimeoutRef.current = window.setTimeout(() => {
          setPageNumber(currentPage);
          syncStoredPage(currentPage);
          pageSyncTimeoutRef.current = null;
          reportLocalAnalysisLayoutJump("PdfAnnotationReader:pageSyncCommit", "commit page sync", {
            currentPage,
            selectionGuard: selectionGuardRef.current,
            selectionPageRef: selectionPageRef.current,
            lockedScrollTop: selectionLockedScrollTopRef.current,
          }, "A");
          reportSelectJump("PdfAnnotationReader:pageSyncCommit", "commit page sync", {
            currentPage,
            selectionGuard: selectionGuardRef.current,
            selectionPageRef: selectionPageRef.current,
            lockedScrollTop: selectionLockedScrollTopRef.current,
          }, "A");
          reportPdfDebug("PdfAnnotationReader:pageSyncCommit", "commit page sync", {
            currentPage,
            containerScrollTop: container.scrollTop,
          }, "A");
          reportPdfRandomJump("PdfAnnotationReader:pageSyncCommit", "commit page sync", {
            currentPage,
            containerScrollTop: container.scrollTop,
            selectionGuard: selectionGuardRef.current,
            highlightGuard: highlightGuardRef.current,
            activeHighlightId,
            requestedPageNumber,
            pendingSelection: Boolean(pendingSelection),
          }, "B");
        }, 120);
      }
    };

    container.addEventListener("scroll", updatePageFromScroll, { passive: true });
    boundViewerContainerRef.current = container;
    viewerScrollHandlerRef.current = updatePageFromScroll;
    selectionScrollTopRef.current = container.scrollTop;
  }, [syncStoredPage]);

  useEffect(() => {
    currentPageRef.current = pageNumber;
  }, [pageNumber]);

  const pdfUrl = `/api/papers/${paperId}/file`;
  // Must match the pdfjs-dist version bundled inside react-pdf-highlighter-extended.
  const workerSrc =
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

  const pdfHighlights = useMemo<StoredPdfHighlight[]>(() => {
    return highlights
      .filter((item) => isPdfAnchor(item.anchorData))
      .map((item) => {
        const anchor = item.anchorData as {
          kind: "pdf";
          type?: HighlightType;
          position: ScaledPosition;
        };

        return {
          id: item.id,
          type: (anchor.type ?? "text") as HighlightType,
          position: anchor.position,
          content: {
            text: item.quoteText,
          },
          color: item.color,
          quoteText: item.quoteText,
          noteSummary: item.noteSummary,
        };
      });
  }, [highlights]);
  const currentPageHighlights = useMemo(
    () =>
      pdfHighlights.filter(
        (highlight) => highlight.position.boundingRect.pageNumber === pageNumber,
      ),
    [pageNumber, pdfHighlights],
  );

  const navigateToPage = useCallback((nextPage: number) => {
    const viewer = highlighterUtilsRef.current?.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    reportPdfDebug("PdfAnnotationReader:navigateToPage", "navigate request", {
      nextPage,
      currentPageState: currentPageRef.current,
      currentPageRef: currentPageRef.current,
      pendingPageRef: pendingPageRef.current,
      containerScrollTop: container?.scrollTop ?? null,
      viewerCurrentPage: viewer?.currentPageNumber ?? null,
    });
    setPageNumber(nextPage);
    currentPageRef.current = nextPage;
    syncStoredPage(nextPage);
    if (viewer) {
      viewer.scrollPageIntoView({ pageNumber: nextPage });
      selectionScrollTopRef.current = container?.scrollTop ?? selectionScrollTopRef.current;
      pendingPageRef.current = null;
    } else {
      pendingPageRef.current = nextPage;
    }
  }, [syncStoredPage]);

  const openHighlight = useCallback((highlightId: string) => {
    const highlight = highlights.find((item) => item.id === highlightId);
    const pdfHighlight = pdfHighlights.find((item) => item.id === highlightId);
    reportPdfDebug("PdfAnnotationReader:openHighlight", "open highlight", {
      highlightId,
      highlightPage: pdfHighlight?.position.boundingRect.pageNumber ?? null,
      activeHighlightId,
    });
    if (pdfHighlight) {
      navigateToPage(pdfHighlight.position.boundingRect.pageNumber);
    }
    if (highlight) {
      onFocusExcerptChange({
        text: highlight.quoteText,
        highlightId: highlight.id,
      });
    }
    onHighlightClick(highlightId);
  }, [activeHighlightId, highlights, onFocusExcerptChange, onHighlightClick, navigateToPage, pdfHighlights]);

  const armHighlightGuard = useCallback((targetPage: number) => {
    const viewer = highlighterUtilsRef.current?.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    highlightGuardRef.current = true;
    highlightPageRef.current = targetPage;
    highlightLockedScrollTopRef.current = container?.scrollTop ?? selectionScrollTopRef.current ?? null;
    if (highlightGuardTimeoutRef.current) {
      window.clearTimeout(highlightGuardTimeoutRef.current);
    }
    highlightGuardTimeoutRef.current = window.setTimeout(() => {
      highlightGuardRef.current = false;
      highlightPageRef.current = null;
      highlightLockedScrollTopRef.current = null;
      highlightGuardTimeoutRef.current = null;
    }, 1200);
  }, []);

  const armStabilityGuard = useCallback((targetPage: number, targetScrollTop: number | null, duration = 3000) => {
    stabilityGuardUntilRef.current = Date.now() + duration;
    stabilityPageRef.current = targetPage;
    stabilityScrollTopRef.current = targetScrollTop;
  }, []);

  const armSelectionGuard = useCallback((targetPage: number, targetScrollTop: number | null, duration = 1600) => {
    selectionGuardRef.current = true;
    selectionPageRef.current = targetPage;
    selectionLockedScrollTopRef.current = targetScrollTop;
    armStabilityGuard(targetPage, targetScrollTop, Math.max(duration, 3000));
    if (selectionGuardTimeoutRef.current) {
      window.clearTimeout(selectionGuardTimeoutRef.current);
    }
    selectionGuardTimeoutRef.current = window.setTimeout(() => {
      selectionGuardRef.current = false;
      selectionPageRef.current = null;
      selectionLockedScrollTopRef.current = null;
      selectionGuardTimeoutRef.current = null;
    }, duration);
  }, [armStabilityGuard]);

  useEffect(() => {
    const previousActiveHighlightId = previousActiveHighlightIdRef.current;
    previousActiveHighlightIdRef.current = activeHighlightId;

    if (previousActiveHighlightId && !activeHighlightId) {
      reportLocalAnalysisLayoutJump("PdfAnnotationReader:closeHighlightEffect", "arm highlight guard on close", {
        previousActiveHighlightId,
        currentPageRef: currentPageRef.current,
        selectionScrollTop: selectionScrollTopRef.current,
      }, "A");
      armStabilityGuard(currentPageRef.current, selectionScrollTopRef.current ?? null, 3000);
      armHighlightGuard(currentPageRef.current);
    }
  }, [activeHighlightId, armHighlightGuard, armStabilityGuard]);

  useEffect(() => {
    reportPdfRandomJump("PdfAnnotationReader:stateSnapshot", "state snapshot", {
      viewerReady,
      activeHighlightId,
      requestedPageNumber,
      pendingSelection: Boolean(pendingSelection),
      pageNumber,
      currentPageRef: currentPageRef.current,
      pdfHighlightsLength: pdfHighlights.length,
      selectionGuard: selectionGuardRef.current,
      highlightGuard: highlightGuardRef.current,
    }, "A");
  }, [
    viewerReady,
    activeHighlightId,
    requestedPageNumber,
    pendingSelection,
    pageNumber,
    pdfHighlights.length,
  ]);

  useEffect(() => {
    if (!activeHighlightId || !highlighterUtilsRef.current || !viewerReady || pendingSelection) {
      return;
    }

    const matched = pdfHighlights.find((item) => item.id === activeHighlightId);
    const targetPage = matched?.position.boundingRect.pageNumber ?? null;
    if (matched && targetPage) {
      reportPdfDebug("PdfAnnotationReader:activeHighlightEffect", "scroll to active highlight", {
        activeHighlightId,
        targetPage,
        currentPageRef: currentPageRef.current,
        pendingSelection: Boolean(pendingSelection),
      }, "D");
      reportLocalAnalysisLayoutJump("PdfAnnotationReader:activeHighlightEffect", "navigate to active highlight page", {
        activeHighlightId,
        targetPage,
        currentPageRef: currentPageRef.current,
      }, "A");
      armStabilityGuard(targetPage, selectionScrollTopRef.current ?? null, 3000);
      armHighlightGuard(targetPage);
      if (targetPage !== currentPageRef.current) {
        navigateToPage(targetPage);
      }
    }
  }, [activeHighlightId, armHighlightGuard, armStabilityGuard, navigateToPage, pdfHighlights, viewerReady, pendingSelection]);

  useEffect(() => {
    if (!requestedPageNumber) {
      return;
    }

    const viewer = highlighterUtilsRef.current?.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    reportPdfDebug("PdfAnnotationReader:requestedPageEffect", "requested page effect", {
      requestedPageNumber,
      viewerReady,
      containerScrollTop: container?.scrollTop ?? null,
      currentPageState: pageNumber,
    }, "D");
    if (viewer) {
      reportLocalAnalysisLayoutJump("PdfAnnotationReader:requestedPageEffect", "requested page effect", {
        requestedPageNumber,
        currentPageState: pageNumber,
        currentPageRef: currentPageRef.current,
        selectionGuard: selectionGuardRef.current,
        selectionPageRef: selectionPageRef.current,
      }, "A");
      viewer.scrollPageIntoView({ pageNumber: requestedPageNumber });
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(pageStorageKey, String(requestedPageNumber));
      }
    } else {
      pendingPageRef.current = requestedPageNumber;
    }
    onPageJumpHandled();
  }, [requestedPageNumber, onPageJumpHandled, pageStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.sessionStorage.setItem(pageStorageKey, String(pageNumber));
  }, [pageNumber, pageStorageKey]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.sessionStorage.setItem(scaleStorageKey, String(scaleValue));
  }, [scaleStorageKey, scaleValue]);

  useEffect(() => {
    return () => {
      if (pageSyncTimeoutRef.current) {
        window.clearTimeout(pageSyncTimeoutRef.current);
      }
      if (highlightGuardTimeoutRef.current) {
        window.clearTimeout(highlightGuardTimeoutRef.current);
      }
      if (selectionGuardTimeoutRef.current) {
        window.clearTimeout(selectionGuardTimeoutRef.current);
      }
      stabilityGuardUntilRef.current = 0;
      stabilityPageRef.current = null;
      stabilityScrollTopRef.current = null;
      if (boundViewerContainerRef.current && viewerScrollHandlerRef.current) {
        boundViewerContainerRef.current.removeEventListener("scroll", viewerScrollHandlerRef.current);
      }
    };
  }, []);

  async function handleCreateHighlight(args: {
    selection: PdfSelection;
    color: string;
    noteSummary: string;
    userQuestion: string;
    invokeAi: boolean;
  }) {
    reportPdfDebug("PdfAnnotationReader:handleCreateHighlight:start", "create highlight start", {
      selectionPage: args.selection.position.boundingRect.pageNumber,
      quoteLength: args.selection.content.text?.length ?? 0,
      invokeAi: args.invokeAi,
      containerScrollTop:
        ((highlighterUtilsRef.current?.getViewer()?.container as HTMLElement | undefined)
          ?.scrollTop ?? null),
    }, "C");
    const response = await fetch(`/api/papers/${paperId}/highlights`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildLlmRequestHeaders(loadLlmSettingsFromStorage()),
      },
      body: JSON.stringify({
        quoteText: args.selection.content.text || "选区内容",
        color: args.color,
        noteSummary: args.noteSummary,
        userQuestion: args.userQuestion,
        invokeAi: args.invokeAi,
        type: args.selection.type,
        position: args.selection.position,
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error || "创建批注失败");
    }

    const payload = (await response.json()) as {
      highlight: PaperHighlight;
    };

    reportPdfDebug("PdfAnnotationReader:handleCreateHighlight:success", "create highlight success", {
      createdHighlightId: payload.highlight.id,
      createdHighlightPage: isPdfAnchor(payload.highlight.anchorData)
        ? payload.highlight.anchorData.position.boundingRect.pageNumber
        : null,
      containerScrollTop:
        ((highlighterUtilsRef.current?.getViewer()?.container as HTMLElement | undefined)
          ?.scrollTop ?? null),
    }, "C");
    setPendingSelection(null);
    window.getSelection()?.removeAllRanges();
    armSelectionGuard(currentPageRef.current, selectionLockedScrollTopRef.current ?? selectionScrollTopRef.current);
    restoreViewerPosition("create-highlight");
    onHighlightCreated(payload.highlight);
    openHighlight(payload.highlight.id);
  }

  const handleSelection = useCallback((selection: PdfSelection) => {
    const viewer = highlighterUtilsRef.current?.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    const lockedScrollTop = container?.scrollTop ?? 0;
    const lockedWindowY = typeof window !== "undefined" ? window.scrollY : 0;
    selectionScrollTopRef.current = lockedScrollTop;
    selectionLockedScrollTopRef.current = lockedScrollTop;
    reportSelectJump("PdfAnnotationReader:onSelection:start", "selection start", {
      selectionPage: selection.position?.boundingRect?.pageNumber ?? null,
      containerScrollTop: lockedScrollTop,
      windowScrollY: lockedWindowY,
      activeHighlightId,
      requestedPageNumber,
    }, "B");
    reportPdfDebug("PdfAnnotationReader:onSelection:start", "selection start", {
      selectionPage: selection.position?.boundingRect?.pageNumber ?? null,
      containerScrollTop: lockedScrollTop,
      windowScrollY: lockedWindowY,
      activeHighlightId,
      requestedPageNumber,
    }, "C");

    const selectionPage =
      selection.position?.boundingRect?.pageNumber ??
      currentPageRef.current;
    selectionGuardRef.current = true;
    selectionPageRef.current = selectionPage;
    armStabilityGuard(selectionPage, lockedScrollTop, 3000);
    currentPageRef.current = selectionPage;
    setSelectionAnchor(null);
    const range = window.getSelection()?.rangeCount
      ? window.getSelection()?.getRangeAt(0)
      : null;
    const rect = range?.getBoundingClientRect();
    if (rect) {
      const panelWidth = 420;
      const panelHeight = 420;
      const viewportPadding = 16;
      const preferRight = rect.right + 12;
      const preferLeft = rect.left - panelWidth - 12;
      const preferBelow = rect.bottom + 12;
      const preferAbove = rect.top - panelHeight - 12;
      setSelectionAnchor({
        left:
          preferRight + panelWidth < window.innerWidth - viewportPadding
            ? preferRight
            : Math.max(viewportPadding, preferLeft),
        top:
          preferBelow + panelHeight < window.innerHeight - viewportPadding
            ? preferBelow
            : Math.max(viewportPadding, preferAbove),
      });
    }
    if (rect) {
      setPendingSelection(selection);
      const panelWidth = 420;
      const panelHeight = 420;
      const viewportPadding = 16;
      const preferRight = rect.right + 12;
      const preferLeft = rect.left - panelWidth - 12;
      const preferBelow = rect.bottom + 12;
      const preferAbove = rect.top - panelHeight - 12;
      reportPdfDebug("PdfAnnotationReader:onSelection:pending", "selection pending set", {
        selectionPage,
        anchorTop:
          preferBelow + panelHeight < window.innerHeight - viewportPadding
            ? preferBelow
            : Math.max(viewportPadding, preferAbove),
        anchorLeft:
          preferRight + panelWidth < window.innerWidth - viewportPadding
            ? preferRight
            : Math.max(viewportPadding, preferLeft),
        containerScrollTop: container?.scrollTop ?? null,
      }, "C");
      reportSelectJump("PdfAnnotationReader:onSelection:pending", "selection pending set", {
        selectionPage,
        containerScrollTop: container?.scrollTop ?? null,
        selectionGuard: selectionGuardRef.current,
        selectionPageRef: selectionPageRef.current,
      }, "B");
    }
    onFocusExcerptChange({
      text: selection.content.text || "",
      highlightId: null,
    });
  }, [activeHighlightId, armStabilityGuard, onFocusExcerptChange, requestedPageNumber]);

  const handleUtilsRef = useCallback((utils: PdfHighlighterUtils) => {
    highlighterUtilsRef.current = utils;
    bindViewerScrollContainer(utils);
    setViewerReady(true);
    const viewer = utils.getViewer();
    const container = viewer?.container as HTMLElement | undefined;
    reportPdfDebug("PdfAnnotationReader:utilsRef", "viewer utils ready", {
      pendingPageRef: pendingPageRef.current,
      containerScrollTop: container?.scrollTop ?? null,
      currentPage: viewer?.currentPageNumber ?? null,
    }, "A");
    if (pendingPageRef.current) {
      const nextPage = pendingPageRef.current;
      pendingPageRef.current = null;
      if (viewer) {
        viewer.scrollPageIntoView({ pageNumber: nextPage });
      }
    }
  }, [bindViewerScrollContainer]);

  return (
    <div ref={shellRef} className="pdf-reader-shell relative overflow-visible rounded-[36px] border border-white/60 bg-white/80 shadow-[0_32px_120px_-60px_rgba(15,23,42,0.45)] backdrop-blur">
      <div className="sticky top-24 z-10 flex items-center justify-between border-b border-slate-200/70 bg-white/90 px-5 py-4 backdrop-blur">
        <div>
          <p className="text-sm font-medium text-violet-600">原始 PDF 阅读视图</p>
          <p className="mt-1 text-sm text-slate-500">
            {sourceLanguage === "ZH"
              ? "中文论文保持原版式，直接在 PDF 原文上做批注。"
              : "英文论文保持原版式，翻译会显示在右侧联动面板中。"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowThumbnails((current) => !current)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm transition ${
              showThumbnails
                ? "border-violet-200 bg-violet-50 text-violet-700"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <FileStack className="h-4 w-4" />
            缩略图
          </button>
          <button
            type="button"
            onClick={() => setShowPageAnnotations((current) => !current)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm transition ${
              showPageAnnotations
                ? "border-violet-200 bg-violet-50 text-violet-700"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <StickyNote className="h-4 w-4" />
            页边批注
          </button>
        </div>
      </div>
      <div className="min-h-[78vh]">
        <PdfLoader
          document={pdfUrl}
          workerSrc={workerSrc}
          beforeLoad={() => (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              PDF 加载中...
            </div>
          )}
          onError={(error) => setViewerError(error.message)}
          errorMessage={(error) => (
            <div className="flex h-full items-center justify-center px-8 text-center text-sm text-rose-600">
              PDF 阅读器加载失败：{error.message}
            </div>
          )}
        >
          {(pdfDocument) => (
            <div className="relative flex min-h-[78vh] flex-col">
              <div className="sticky top-[10.5rem] z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 bg-white/88 px-5 py-3 backdrop-blur">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
                  <Search className="h-3.5 w-3.5 text-violet-500" />
                  选中 PDF 文本即可创建 AI 批注
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextPage = Math.max(1, pageNumber - 1);
                      navigateToPage(nextPage);
                    }}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700">
                    第 {pageNumber} / {pdfDocument.numPages} 页
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextPage = Math.min(pdfDocument.numPages, pageNumber + 1);
                      navigateToPage(nextPage);
                    }}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setScaleValue(1)}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setScaleValue("page-width")}
                    className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="relative px-5 py-5">
                {showThumbnails ? (
                  <div className="absolute left-5 top-5 z-20 flex h-[70vh] w-44 flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white/95 shadow-[0_28px_90px_-40px_rgba(15,23,42,0.35)] backdrop-blur">
                    <div className="flex items-center justify-between border-b border-slate-200/70 px-3 py-3">
                      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                        缩略图
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowThumbnails(false)}
                        className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <PdfThumbnailRail
                      pdfDocument={
                        pdfDocument as unknown as {
                          numPages: number;
                          getPage: (pageNumber: number) => Promise<{
                            getViewport: (args: { scale: number }) => {
                              width: number;
                              height: number;
                            };
                            render: (args: {
                              canvasContext: CanvasRenderingContext2D;
                              viewport: unknown;
                            }) => { promise: Promise<unknown> };
                          }>;
                        }
                      }
                      currentPageNumber={pageNumber}
                      onSelectPage={navigateToPage}
                    />
                  </div>
                ) : null}
                {showPageAnnotations ? (
                  <aside className="absolute right-5 top-5 z-20 max-h-[70vh] w-64 overflow-y-auto rounded-[24px] border border-white/70 bg-white/95 p-4 shadow-[0_28px_90px_-40px_rgba(15,23,42,0.35)] backdrop-blur">
                    <div className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                      第 {pageNumber} 页批注
                    </div>
                    <div className="space-y-3">
                      {currentPageHighlights.length > 0 ? (
                        currentPageHighlights.map((highlight) => (
                          <button
                            key={highlight.id}
                            type="button"
                            onClick={() => openHighlight(highlight.id)}
                            className={`w-full rounded-2xl border px-3 py-3 text-left transition ${
                              activeHighlightId === highlight.id
                                ? "border-violet-200 bg-violet-50"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className="mt-1 inline-flex h-3 w-3 shrink-0 rounded-full"
                                style={{ backgroundColor: highlight.color }}
                              />
                              <div className="min-w-0">
                                <p className="line-clamp-3 text-sm leading-6 text-slate-700">
                                  {highlight.quoteText}
                                </p>
                                {highlight.noteSummary ? (
                                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-violet-700">
                                    {highlight.noteSummary}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-3 py-4 text-sm leading-6 text-slate-500">
                          当前页还没有批注。可以直接在 PDF 中选中一段内容创建第一条 AI 批注。
                        </div>
                      )}
                    </div>
                  </aside>
                ) : null}
                <PdfHighlighterPane
                  containerClassName="relative mx-auto h-[78vh] max-w-5xl overflow-hidden transition-all"
                  viewerContainerRef={viewerContainerRef}
                  pdfDocument={pdfDocument}
                  pdfHighlights={pdfHighlights}
                  onSelection={handleSelection}
                  onUtilsRef={handleUtilsRef}
                  scaleValue={scaleValue}
                  onOpenHighlight={openHighlight}
                />
              </div>
            </div>
          )}
        </PdfLoader>
      </div>
      {pendingSelection && selectionAnchor ? (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            reportPdfDebug("PdfAnnotationReader:overlayClose", "selection overlay close", {
              containerScrollTop:
                ((highlighterUtilsRef.current?.getViewer()?.container as HTMLElement | undefined)
                  ?.scrollTop ?? null),
              currentPageState: pageNumber,
              currentPageRef: currentPageRef.current,
              pendingSelection: Boolean(pendingSelection),
            }, "C");
            setPendingSelection(null);
            setSelectionAnchor(null);
            window.getSelection()?.removeAllRanges();
            armSelectionGuard(currentPageRef.current, selectionLockedScrollTopRef.current ?? selectionScrollTopRef.current);
            reportSelectJump("PdfAnnotationReader:overlayClose", "overlay close", {
              currentPageRef: currentPageRef.current,
              selectionPageRef: selectionPageRef.current,
              lockedScrollTop: selectionLockedScrollTopRef.current,
            }, "D");
            restoreViewerPosition("overlay-close");
          }}
        >
          <div
            className="fixed max-w-xl"
            style={{
              left: `${selectionAnchor.left}px`,
              top: `${selectionAnchor.top}px`,
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <PdfSelectionTip
              selection={pendingSelection}
              translatedExcerpt={translatedExcerpt}
              onCreate={handleCreateHighlight}
              onClose={() => {
                reportPdfDebug("PdfAnnotationReader:tipClose", "selection tip close", {
                  containerScrollTop:
                    ((highlighterUtilsRef.current?.getViewer()?.container as HTMLElement | undefined)
                      ?.scrollTop ?? null),
                  currentPageState: pageNumber,
                  currentPageRef: currentPageRef.current,
                }, "C");
                setPendingSelection(null);
                setSelectionAnchor(null);
                window.getSelection()?.removeAllRanges();
                armSelectionGuard(currentPageRef.current, selectionLockedScrollTopRef.current ?? selectionScrollTopRef.current);
                reportSelectJump("PdfAnnotationReader:tipClose", "tip close", {
                  currentPageRef: currentPageRef.current,
                  selectionPageRef: selectionPageRef.current,
                  lockedScrollTop: selectionLockedScrollTopRef.current,
                }, "D");
                restoreViewerPosition("tip-close");
              }}
            />
          </div>
        </div>
      ) : null}
      {viewerError ? (
        <div className="border-t border-rose-100 bg-rose-50 px-5 py-3 text-sm text-rose-600">
          {viewerError}
        </div>
      ) : null}
    </div>
  );
}
