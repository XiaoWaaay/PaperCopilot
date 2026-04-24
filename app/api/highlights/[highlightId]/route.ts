import { NextResponse } from "next/server";
import { patchHighlightSchema } from "@/lib/validation/schemas";
import { updateHighlight } from "@/lib/highlights/service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ highlightId: string }> },
) {
  const { highlightId } = await params;
  const json = await request.json();
  const parsed = patchHighlightSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: "无效参数" }, { status: 400 });
  }

  const highlight = await updateHighlight(highlightId, parsed.data);
  return NextResponse.json(highlight);
}
