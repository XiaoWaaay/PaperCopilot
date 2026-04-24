import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { appendThreadMessage, deleteThreadMessage, deleteThreadMessages } from "@/lib/analysis/service";
import { threadMessageSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  try {
    const { threadId } = await params;
    const json = await request.json();
    const llmConfig = extractLlmConfigFromRequest(request);
    const parsed = threadMessageSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const message = await appendThreadMessage(
      threadId,
      parsed.data.content,
      parsed.data.useSearch,
      llmConfig,
    );
    return NextResponse.json({
      id: message.id,
      role: message.role,
      content: message.content,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "追问失败" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  const { threadId } = await params;
  const { messageId, messageIds } = (await request.json()) as {
    messageId?: string;
    messageIds?: string[];
  };

  if (!messageId && (!messageIds || messageIds.length === 0)) {
    return NextResponse.json({ error: "缺少 messageId 或 messageIds" }, { status: 400 });
  }

  try {
    if (messageIds && messageIds.length > 0) {
      await deleteThreadMessages(threadId, messageIds);
    } else if (messageId) {
      await deleteThreadMessage(threadId, messageId);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "删除失败" },
      { status: 400 },
    );
  }
}
