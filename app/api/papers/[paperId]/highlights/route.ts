import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { prisma } from "@/lib/db/prisma";
import { createLocalAnalysis } from "@/lib/analysis/service";
import { buildHighlightAnchor } from "@/lib/highlights/anchors";
import { createHighlightSchema } from "@/lib/validation/schemas";

async function reportLocalAnalysisDebug(
  location: string,
  msg: string,
  data?: Record<string, unknown>,
  hypothesisId = "A",
) {
  // #region debug-point local-analysis-chat
  await fetch("http://127.0.0.1:4554/api/debug/local-analysis-chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "local-analysis-chat",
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const highlights = await prisma.highlight.findMany({
    where: { paperId },
    include: { thread: { include: { messages: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(highlights);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const json = await request.json();
  const llmConfig = extractLlmConfigFromRequest(request);
  const parsed = createHighlightSchema.safeParse(json);

  await reportLocalAnalysisDebug("highlights:post:start", "highlight create start", {
    paperId,
    invokeAi: parsed.success ? parsed.data.invokeAi : null,
    quoteLength: parsed.success ? parsed.data.quoteText.length : null,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const block = parsed.data.blockId
    ? await prisma.paperBlock.findUnique({
        where: { id: parsed.data.blockId },
      })
    : null;

  if (!block) {
    if (!parsed.data.position) {
      return NextResponse.json({ error: "段落不存在" }, { status: 404 });
    }
  }

  const anchor = block
    ? buildHighlightAnchor({
        quoteText: parsed.data.quoteText,
        startOffset: parsed.data.startOffset ?? 0,
        endOffset: parsed.data.endOffset ?? parsed.data.quoteText.length,
        blockId: parsed.data.blockId ?? block.id,
        blockIndex: parsed.data.blockIndex ?? block.blockIndex,
        sourceText: block.originalText,
      })
    : {
        kind: "pdf",
        quoteText: parsed.data.quoteText,
        type: parsed.data.type ?? "text",
        position: parsed.data.position,
      };

  const highlight = await prisma.highlight.create({
    data: {
      paperId,
      color: parsed.data.color,
      quoteText: parsed.data.quoteText,
      noteSummary: parsed.data.noteSummary,
      anchorData: anchor,
    },
  });

  const thread = parsed.data.invokeAi
    ? await createLocalAnalysis({
        paperId,
        highlightId: highlight.id,
        title: `局部分析 ${parsed.data.blockIndex !== undefined ? parsed.data.blockIndex + 1 : ""}`.trim(),
        selectedText: parsed.data.quoteText,
        userQuestion: parsed.data.userQuestion,
        llmConfig,
      })
    : null;

  await reportLocalAnalysisDebug("highlights:post:done", "highlight create done", {
    highlightId: highlight.id,
    hasThread: Boolean(thread),
    threadId: thread?.id ?? null,
    threadMessages: thread?.messages.length ?? 0,
  });

  return NextResponse.json({
    highlight: {
      ...highlight,
      anchorData: highlight.anchorData,
      thread,
    },
  });
}
