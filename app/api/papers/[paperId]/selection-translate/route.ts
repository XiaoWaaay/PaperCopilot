import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { translateParagraph } from "@/lib/ai/provider";
import { prisma } from "@/lib/db/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const { text } = (await request.json()) as { text?: string };

  if (!text?.trim()) {
    return NextResponse.json({ error: "缺少待翻译文本" }, { status: 400 });
  }

  const paper = await prisma.paper.findUnique({
    where: { id: paperId },
    select: {
      sourceLanguage: true,
    },
  });

  if (!paper) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }

  if (paper.sourceLanguage === "ZH") {
    return NextResponse.json({
      text,
      translatedText: text,
      sourceLanguage: paper.sourceLanguage,
    });
  }

  const llmConfig = extractLlmConfigFromRequest(request);
  const translatedText = await translateParagraph(text, llmConfig);

  return NextResponse.json({
    text,
    translatedText,
    sourceLanguage: paper.sourceLanguage,
  });
}
