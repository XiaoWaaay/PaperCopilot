import { NextResponse } from "next/server";
import { listRecentPapers } from "@/lib/papers/service";

export async function GET() {
  const papers = await listRecentPapers();
  return NextResponse.json(papers);
}
