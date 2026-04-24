import { NextResponse } from "next/server";
import { createGeneralThread } from "@/lib/analysis/service";
import { createThreadSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  const { paperId } = await params;
  const json = await request.json();
  const parsed = createThreadSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const thread = await createGeneralThread({
    paperId,
    title: parsed.data.title,
  });

  return NextResponse.json({
    id: thread.id,
    title: thread.title,
    type: thread.type,
    messages: [],
  });
}
