import { NextResponse } from "next/server";
import {
  getPaperDetail,
  movePaperToTrash,
  permanentlyDeletePaper,
  restorePaperFromTrash,
} from "@/lib/papers/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const paper = await getPaperDetail(paperId);

  if (!paper) {
    return NextResponse.json({ error: "论文不存在" }, { status: 404 });
  }

  return NextResponse.json(paper);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const { action } = (await request.json()) as { action?: "restore" | "trash" };

  if (action === "restore") {
    const paper = await restorePaperFromTrash(paperId);
    return NextResponse.json(paper);
  }

  if (action === "trash") {
    const paper = await movePaperToTrash(paperId);
    return NextResponse.json(paper);
  }

  return NextResponse.json({ error: "无效操作" }, { status: 400 });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  await permanentlyDeletePaper(paperId);
  return NextResponse.json({ success: true });
}
