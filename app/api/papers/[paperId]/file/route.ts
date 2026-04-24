import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const paper = await prisma.paper.findUnique({
    where: { id: paperId },
    select: {
      sourceFileName: true,
      filePath: true,
    },
  });

  if (!paper) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }

  const fileBuffer = await fs.readFile(paper.filePath);

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${encodeURIComponent(paper.sourceFileName)}"`,
      "Cache-Control": "private, max-age=60",
    },
  });
}
