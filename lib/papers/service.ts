import { PaperStatus, ParseSource } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { parsePdfDocument } from "@/lib/pdf/parser";
import { persistPdfFile } from "@/lib/storage";
import { translateParagraph } from "@/lib/ai/provider";
import { createOrRefreshGlobalAnalysis } from "@/lib/analysis/service";
import type { LlmRuntimeConfig } from "@/types/llm";

export async function listRecentPapers() {
  return prisma.paper.findMany({
    where: {
      deletedAt: null,
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
    include: {
      _count: {
        select: {
          blocks: true,
          highlights: true,
          threads: true,
        },
      },
    },
  });
}

export async function listTrashedPapers() {
  return prisma.paper.findMany({
    where: {
      deletedAt: {
        not: null,
      },
    },
    orderBy: { deletedAt: "desc" },
    take: 20,
    include: {
      _count: {
        select: {
          blocks: true,
          highlights: true,
          threads: true,
        },
      },
    },
  });
}

export async function getPaperDetail(paperId: string) {
  return prisma.paper.findFirst({
    where: {
      id: paperId,
      deletedAt: null,
    },
    include: {
      blocks: {
        orderBy: { blockIndex: "asc" },
      },
      highlights: {
        orderBy: { createdAt: "asc" },
        include: {
          thread: {
            include: {
              messages: {
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
      threads: {
        orderBy: { createdAt: "asc" },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
          highlight: true,
        },
      },
    },
  });
}

export async function movePaperToTrash(paperId: string) {
  const now = new Date();
  const purgeAfterAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return prisma.paper.update({
    where: { id: paperId },
    data: {
      deletedAt: now,
      purgeAfterAt,
    },
  });
}

export async function restorePaperFromTrash(paperId: string) {
  return prisma.paper.update({
    where: { id: paperId },
    data: {
      deletedAt: null,
      purgeAfterAt: null,
    },
  });
}

export async function permanentlyDeletePaper(paperId: string) {
  return prisma.paper.delete({
    where: { id: paperId },
  });
}

export async function createPaperFromUpload(
  file: File,
  llmConfig?: LlmRuntimeConfig | null,
) {
  const filePath = await persistPdfFile(file);
  const paper = await prisma.paper.create({
    data: {
      title: file.name.replace(/\.pdf$/i, ""),
      sourceFileName: file.name,
      filePath,
      status: PaperStatus.PROCESSING,
    },
  });

  await processPaperUpload(paper.id, file.name, filePath, llmConfig);

  const finalPaper = await prisma.paper.findUniqueOrThrow({
    where: { id: paper.id },
    select: {
      id: true,
      status: true,
      errorMessage: true,
    },
  });

  return {
    paperId: finalPaper.id,
    status: finalPaper.status,
    errorMessage: finalPaper.errorMessage,
  };
}

export async function processPaperUpload(
  paperId: string,
  fileName: string,
  filePath: string,
  llmConfig?: LlmRuntimeConfig | null,
) {
  try {
    const parsed = await parsePdfDocument(filePath, fileName);

    if (parsed.pages.length === 0 || parsed.blocks.length === 0) {
      throw new Error("未能从该 PDF 中提取到可用正文内容");
    }

    const translatedBlocks: Array<{
      paperId: string;
      pageNumber: number;
      blockIndex: number;
      originalText: string;
      translatedText: string | null;
      charStart: number;
      charEnd: number;
      sectionTitle?: string;
    }> = [];
    for (const block of parsed.blocks) {
      let translatedText: string | null = null;
      if (parsed.sourceLanguage !== "ZH") {
        translatedText = `示例译文：${block.originalText}`;
        try {
          translatedText = await translateParagraph(block.originalText, llmConfig);
        } catch {
          translatedText = block.originalText;
        }
      }
      translatedBlocks.push({
        ...block,
        paperId,
        translatedText,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.paperPage.deleteMany({
        where: { paperId },
      });
      await tx.paperBlock.deleteMany({
        where: { paperId },
      });

      await tx.paper.update({
        where: { id: paperId },
        data: {
          title: parsed.title,
          sourceLanguage: parsed.sourceLanguage,
          pageCount: parsed.pageCount,
          status: PaperStatus.PROCESSING,
        },
      });

      await tx.paperPage.createMany({
        data: parsed.pages.map((page) => ({
          paperId,
          pageNumber: page.pageNumber,
          textContent: page.textContent,
          ocrTextContent: page.ocrTextContent,
          parseSource: page.parseSource || ParseSource.TEXT,
        })),
      });

      await tx.paperBlock.createMany({
        data: translatedBlocks.map((block) => ({
          ...block,
          paperId,
        })),
      });

      await tx.paper.update({
        where: { id: paperId },
        data: { status: PaperStatus.READY },
      });
    });

    await createOrRefreshGlobalAnalysis(paperId, llmConfig);
  } catch (error) {
    await prisma.paper.update({
      where: { id: paperId },
      data: {
        status: PaperStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : "解析失败",
      },
    });
  }
}
