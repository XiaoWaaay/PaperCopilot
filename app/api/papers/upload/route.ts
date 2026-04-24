import { NextResponse } from "next/server";
import { extractLlmConfigFromRequest } from "@/lib/ai/config";
import { createPaperFromUpload } from "@/lib/papers/service";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const llmConfig = extractLlmConfigFromRequest(request);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "缺少 PDF 文件" }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "仅支持 PDF 文件" }, { status: 400 });
    }

    const result = await createPaperFromUpload(file, llmConfig);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "上传失败，请检查 PDF 或模型配置",
      },
      { status: 500 },
    );
  }
}
