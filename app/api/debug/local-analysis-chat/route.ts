import { appendFile, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const debugDir = path.join(process.cwd(), ".dbg");
const debugFile = path.join(debugDir, "trae-debug-log-local-analysis-chat.ndjson");

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);

  await mkdir(debugDir, { recursive: true });
  await appendFile(debugFile, `${JSON.stringify(payload ?? {})}\n`, "utf8");

  return NextResponse.json({ ok: true });
}

export async function GET() {
  const raw = await readFile(debugFile, "utf8").catch(() => "");
  const lines = raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line) as Record<string, unknown>;
      } catch {
        return { parseError: true, raw: line };
      }
    });

  return NextResponse.json({ logs: lines });
}

export async function DELETE() {
  await rm(debugFile, { force: true });
  return NextResponse.json({ ok: true });
}
