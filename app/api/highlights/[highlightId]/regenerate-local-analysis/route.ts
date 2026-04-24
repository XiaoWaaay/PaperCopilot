import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { regenerateLocalAnalysis } from "@/lib/analysis/service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ highlightId: string }> },
) {
  try {
    const { highlightId } = await params;
    const llmConfig = extractLlmConfigFromRequest(request);
    const thread = await regenerateLocalAnalysis({
      highlightId,
      llmConfig,
    });

    return NextResponse.json({
      thread: {
        id: thread.id,
        title: thread.title,
        messages: thread.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content,
        })),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "重新生成失败" },
      { status: 500 },
    );
  }
}
