import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { translateParagraph } from "@/lib/ai/provider";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const blocks = await prisma.paperBlock.findMany({ where: { paperId } });

  for (const block of blocks) {
    const translatedText = await translateParagraph(block.originalText);
    await prisma.paperBlock.update({
      where: { id: block.id },
      data: { translatedText },
    });
  }

  return NextResponse.json({ status: "ok" });
}
