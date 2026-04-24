import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const blocks = await prisma.paperBlock.findMany({
    where: { paperId },
    orderBy: { blockIndex: "asc" },
  });
  return NextResponse.json(blocks);
}
