import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { createOrRefreshGlobalAnalysis } from "@/lib/analysis/service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  try {
    const { paperId } = await params;
    const llmConfig = extractLlmConfigFromRequest(request);
    const thread = await createOrRefreshGlobalAnalysis(paperId, llmConfig);
    return NextResponse.json({
      id: thread.id,
      title: thread.title,
      type: thread.type,
      messages: thread.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "全文赏析调用失败",
      },
      { status: 500 },
    );
  }
}
