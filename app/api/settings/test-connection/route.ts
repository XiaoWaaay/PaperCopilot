import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { testLlmConnection } from "@/lib/ai/provider";
import { testSearchConnection } from "@/lib/search/provider";

export async function POST(request: Request) {
  try {
    const llmConfig = extractLlmConfigFromRequest(request);
    const [llm, search] = await Promise.all([
      testLlmConnection(llmConfig),
      testSearchConnection(llmConfig),
    ]);

    return NextResponse.json({
      llm,
      search,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "连接测试失败",
      },
      { status: 500 },
    );
  }
}
