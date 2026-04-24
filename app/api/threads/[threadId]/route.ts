import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { patchThreadSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await params;
  const thread = await prisma.analysisThread.findUnique({
    where: { id: threadId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!thread) {
    return NextResponse.json({ error: "线程不存在" }, { status: 404 });
  }

  return NextResponse.json(thread);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await params;
  const json = await request.json();
  const parsed = patchThreadSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const thread = await prisma.analysisThread.update({
    where: { id: threadId },
    data: parsed.data,
  });

  return NextResponse.json(thread);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await params;

  const existing = await prisma.analysisThread.findUnique({
    where: { id: threadId },
  });

  if (!existing) {
    return NextResponse.json({ error: "线程不存在" }, { status: 404 });
  }

  await prisma.analysisThread.delete({
    where: { id: threadId },
  });

  return NextResponse.json({ success: true });
}
