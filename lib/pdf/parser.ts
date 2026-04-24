import fs from "node:fs/promises";
import path from "node:path";
import { PDFParse } from "pdf-parse";
import { ParseSource } from "@prisma/client";
import type { PaperSourceLanguage } from "@/types/domain";

export type ParsedPaper = {
  title: string;
  sourceLanguage: PaperSourceLanguage;
  pageCount: number;
  pages: Array<{
    pageNumber: number;
    textContent: string;
    ocrTextContent?: string;
    parseSource: ParseSource;
  }>;
  blocks: Array<{
    pageNumber: number;
    blockIndex: number;
    originalText: string;
    charStart: number;
    charEnd: number;
    sectionTitle?: string;
  }>;
};

export function splitIntoBlocks(rawText: string) {
  return rawText
    .split(/\n\s*\n/g)
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 0);
}

export function detectSourceLanguage(rawText: string): PaperSourceLanguage {
  const sample = rawText.slice(0, 3000);
  const chineseMatches = sample.match(/[\u4e00-\u9fff]/g) ?? [];
  const latinMatches = sample.match(/[A-Za-z]/g) ?? [];

  if (chineseMatches.length === 0 && latinMatches.length === 0) {
    return "UNKNOWN";
  }

  if (chineseMatches.length > latinMatches.length * 0.6) {
    return "ZH";
  }

  if (latinMatches.length > chineseMatches.length * 2) {
    return "EN";
  }

  return "MIXED";
}

async function runOcrFallback(filePath: string) {
  void filePath;
  if (!process.env.OCR_API_URL) {
    return { text: "", available: false };
  }

  return { text: "", available: true };
}

function createPdfParser(buffer: Buffer) {
  // Force the worker path in production to avoid pdfjs resolving it inside `.next` chunks.
  PDFParse.setWorker(
    path.resolve(
      process.cwd(),
      "node_modules/pdf-parse/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
    ),
  );

  return new PDFParse({ data: buffer });
}

export async function parsePdfDocument(filePath: string, fileName: string): Promise<ParsedPaper> {
  const buffer = await fs.readFile(filePath);
  const parser = createPdfParser(buffer);
  try {
    const result = await parser.getText();
    const text = result.text?.trim() ?? "";
    const title =
      text
        .split("\n")
        .map((line) => line.trim())
        .find(Boolean) ?? fileName.replace(/\.pdf$/i, "");

    let pageText = text;
    let parseSource: ParseSource = ParseSource.TEXT;
    let ocrTextContent: string | undefined;

    if (text.length < 80) {
      const ocr = await runOcrFallback(filePath);
      ocrTextContent = ocr.text;
      pageText = ocr.text || text || "未能从该 PDF 中提取足够文本。请配置 OCR 服务后重试。";
      parseSource = ocr.available ? ParseSource.OCR : ParseSource.OCR_UNAVAILABLE;
    }

    const blocks = splitIntoBlocks(pageText).slice(0, 80);
    let cursor = 0;

    const normalizedBlocks = blocks.map((block, index) => {
      const start = pageText.indexOf(block, cursor);
      const charStart = start >= 0 ? start : cursor;
      const charEnd = charStart + block.length;
      cursor = charEnd;

      return {
        pageNumber: 1,
        blockIndex: index,
        originalText: block,
        charStart,
        charEnd,
        sectionTitle: index === 0 ? "摘要与导言" : undefined,
      };
    });

    return {
      title,
      sourceLanguage: detectSourceLanguage(text),
      pageCount: Math.max(result.total ?? 1, 1),
      pages: [
        {
          pageNumber: 1,
          textContent: pageText,
          ocrTextContent,
          parseSource,
        },
      ],
      blocks: normalizedBlocks,
    };
  } finally {
    await parser.destroy();
  }
}
