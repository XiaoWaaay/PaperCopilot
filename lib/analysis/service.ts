import { MessageRole, ThreadStatus, ThreadType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { searchAcademicContext } from "@/lib/search/provider";
import {
  continueThreadConversation,
  generateGlobalAnalysis,
  generateLocalAnalysis,
} from "@/lib/ai/provider";
import {
  buildFollowupPrompt,
  buildGlobalAnalysisPrompt,
  buildLocalAnalysisPrompt,
} from "@/lib/ai/prompts";
import { GLOBAL_ANALYSIS_TITLE, LOCAL_ANALYSIS_TITLE } from "@/lib/constants";
import type { LlmRuntimeConfig } from "@/types/llm";

async function safeSearchAcademicContext(
  query: string,
  llmConfig?: LlmRuntimeConfig | null,
) {
  try {
    return await searchAcademicContext(query, llmConfig);
  } catch {
    return [];
  }
}

async function ensureGlobalAnalysisReady(
  paperId: string,
  llmConfig?: LlmRuntimeConfig | null,
) {
  const existing = await prisma.analysisThread.findFirst({
    where: {
      paperId,
      type: ThreadType.GLOBAL,
    },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const existingAssistant = existing?.messages.find((message) => message.role === MessageRole.ASSISTANT);
  if (existing && existingAssistant) {
    return existing;
  }

  return createOrRefreshGlobalAnalysis(paperId, llmConfig);
}

export async function createLocalAnalysis(args: {
  paperId: string;
  highlightId: string;
  title: string;
  selectedText: string;
  userQuestion?: string;
  llmConfig?: LlmRuntimeConfig | null;
}) {
  const globalThread = await ensureGlobalAnalysisReady(args.paperId, args.llmConfig);
  const globalContext =
    globalThread.messages.find((message) => message.role === MessageRole.ASSISTANT)?.content ?? "";

  const paper = await prisma.paper.findUniqueOrThrow({
    where: { id: args.paperId },
    include: {
      blocks: { orderBy: { blockIndex: "asc" } },
    },
  });

  const searchResults = await safeSearchAcademicContext(
    `${paper.title} ${args.selectedText} ${args.userQuestion ?? ""}`,
    args.llmConfig,
  );
  const searchContext = searchResults.map((item) => `${item.title}: ${item.snippet}`).filter(Boolean);
  const prompt = buildLocalAnalysisPrompt({
    paperTitle: paper.title,
    selectedText: args.selectedText,
    searchContext: searchContext.join("\n"),
    userQuestion: args.userQuestion,
    globalContext,
  });
  const analysis = await generateLocalAnalysis(
    prompt,
    args.selectedText,
    searchContext,
    args.llmConfig,
  );

  const thread = await prisma.analysisThread.create({
    data: {
      paperId: args.paperId,
      highlightId: args.highlightId,
      type: ThreadType.LOCAL,
      title: args.title || LOCAL_ANALYSIS_TITLE,
      status: ThreadStatus.READY,
      messages: {
        create: [
          ...(args.userQuestion
            ? [
                {
                  role: MessageRole.USER,
                  content: args.userQuestion,
                },
              ]
            : []),
          {
            role: MessageRole.ASSISTANT,
            content: JSON.stringify(analysis, null, 2),
            searchContext: searchResults,
          },
        ],
      },
    },
    include: {
      messages: true,
      highlight: true,
    },
  });

  return thread;
}

export async function regenerateLocalAnalysis(args: {
  highlightId: string;
  llmConfig?: LlmRuntimeConfig | null;
}) {
  const highlight = await prisma.highlight.findUniqueOrThrow({
    where: { id: args.highlightId },
    include: {
      paper: {
        include: {
          blocks: { orderBy: { blockIndex: "asc" } },
          threads: {
            where: { type: ThreadType.GLOBAL },
            include: { messages: { orderBy: { createdAt: "asc" } } },
          },
        },
      },
      thread: {
        include: {
          messages: { orderBy: { createdAt: "asc" } },
        },
      },
    },
  });

  const thread = highlight.thread;
  if (!thread) {
    throw new Error("当前批注还没有局部分析线程");
  }

  const globalThread = await ensureGlobalAnalysisReady(highlight.paper.id, args.llmConfig);
  const globalContext =
    globalThread.messages.find((message) => message.role === MessageRole.ASSISTANT)?.content ?? "";
  const firstUserQuestion =
    thread.messages.find((message) => message.role === MessageRole.USER)?.content ?? "";
  const searchResults = await safeSearchAcademicContext(
    `${highlight.paper.title} ${highlight.quoteText} ${firstUserQuestion}`,
    args.llmConfig,
  );
  const searchContext = searchResults.map((item) => `${item.title}: ${item.snippet}`).filter(Boolean);
  const prompt = buildLocalAnalysisPrompt({
    paperTitle: highlight.paper.title,
    selectedText: highlight.quoteText,
    searchContext: searchContext.join("\n"),
    userQuestion: firstUserQuestion,
    globalContext,
  });
  const analysis = await generateLocalAnalysis(
    prompt,
    highlight.quoteText,
    searchContext,
    args.llmConfig,
  );

  const firstAssistant = thread.messages.find((message) => message.role === MessageRole.ASSISTANT);
  if (firstAssistant) {
    await prisma.analysisMessage.update({
      where: { id: firstAssistant.id },
      data: {
        content: JSON.stringify(analysis, null, 2),
        searchContext: searchResults,
      },
    });
  } else {
    await prisma.analysisMessage.create({
      data: {
        threadId: thread.id,
        role: MessageRole.ASSISTANT,
        content: JSON.stringify(analysis, null, 2),
        searchContext: searchResults,
      },
    });
  }

  return prisma.analysisThread.findUniqueOrThrow({
    where: { id: thread.id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      highlight: true,
    },
  });
}

export async function createGeneralThread(args: {
  paperId: string;
  title: string;
}) {
  return prisma.analysisThread.create({
    data: {
      paperId: args.paperId,
      type: ThreadType.GENERAL,
      title: args.title,
      status: ThreadStatus.READY,
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function createOrRefreshGlobalAnalysis(
  paperId: string,
  llmConfig?: LlmRuntimeConfig | null,
) {
  const paper = await prisma.paper.findUniqueOrThrow({
    where: { id: paperId },
    include: {
      blocks: {
        orderBy: { blockIndex: "asc" },
        take: 12,
      },
      threads: {
        where: { type: ThreadType.GLOBAL },
      },
    },
  });

  if (paper.status !== "READY") {
    throw new Error("论文仍在处理中或解析失败，暂时无法生成全文赏析");
  }

  if (paper.blocks.length === 0) {
    throw new Error("论文正文尚未成功解析，当前没有可供赏析的正文内容。请重新上传 PDF，或先检查该文件是否能被正常提取文本。");
  }

  const searchResults = await safeSearchAcademicContext(
    `${paper.title} paper contributions writing analysis`,
    llmConfig,
  );
  const prompt = buildGlobalAnalysisPrompt({
    paperTitle: paper.title,
    blocks: paper.blocks.map((block) => block.originalText),
    searchContext: searchResults.map((item) => `${item.title}: ${item.snippet}`).join("\n"),
  });
  const analysis = await generateGlobalAnalysis(prompt, paper.title, llmConfig);

  const existing = paper.threads[0];
  if (existing) {
    await prisma.analysisMessage.deleteMany({ where: { threadId: existing.id } });
    return prisma.analysisThread.update({
      where: { id: existing.id },
      data: {
        title: GLOBAL_ANALYSIS_TITLE,
        status: ThreadStatus.READY,
        messages: {
          create: {
            role: MessageRole.ASSISTANT,
            content: JSON.stringify(analysis, null, 2),
            searchContext: searchResults,
          },
        },
      },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
  }

  return prisma.analysisThread.create({
    data: {
      paperId,
      type: ThreadType.GLOBAL,
      title: GLOBAL_ANALYSIS_TITLE,
      status: ThreadStatus.READY,
      messages: {
        create: {
          role: MessageRole.ASSISTANT,
          content: JSON.stringify(analysis, null, 2),
          searchContext: searchResults,
        },
      },
    },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function appendThreadMessage(
  threadId: string,
  content: string,
  useSearch = true,
  llmConfig?: LlmRuntimeConfig | null,
) {
  const thread = await prisma.analysisThread.findUniqueOrThrow({
    where: { id: threadId },
    include: {
      paper: {
        include: {
          blocks: {
            orderBy: { blockIndex: "asc" },
            take: 8,
          },
        },
      },
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const globalThread = await ensureGlobalAnalysisReady(thread.paperId, llmConfig);
  const globalContext =
    globalThread.messages.find((message) => message.role === MessageRole.ASSISTANT)?.content ?? "";

  const searchResults = useSearch
    ? await safeSearchAcademicContext(`${thread.paper.title} ${content}`, llmConfig)
    : [];
  const history: Array<{ role: "user" | "assistant"; content: string }> = thread.messages.map(
    (message) => ({
      role: message.role === MessageRole.USER ? "user" : "assistant",
      content: message.content,
    }),
  );
  const normalizedHistory: Array<{ role: "user" | "assistant"; content: string }> = globalContext
    ? [
        {
          role: "assistant" as const,
          content: `全文全局赏析摘要：${globalContext}`,
        },
        ...history,
      ]
    : history;
  const prompt = buildFollowupPrompt({
    paperTitle: thread.paper.title,
    history: normalizedHistory,
    question: content,
    searchContext: searchResults.map((item) => `${item.title}: ${item.snippet}`).join("\n"),
  });
  const fallback = `围绕问题“${content}”的追问回复已生成。当前环境如果未配置模型，将返回示例性答复。`;
  const answer = await continueThreadConversation(prompt, fallback, llmConfig);

  await prisma.analysisMessage.create({
    data: {
      threadId,
      role: MessageRole.USER,
      content,
    },
  });

  const assistantMessage = await prisma.analysisMessage.create({
    data: {
      threadId,
      role: MessageRole.ASSISTANT,
      content: answer,
      searchContext: searchResults,
    },
  });

  return assistantMessage;
}

export async function deleteThreadMessage(threadId: string, messageId: string) {
  const message = await prisma.analysisMessage.findFirst({
    where: {
      id: messageId,
      threadId,
      role: {
        not: MessageRole.SYSTEM,
      },
    },
  });

  if (!message) {
    throw new Error("仅支持删除非系统消息");
  }

  await prisma.analysisMessage.delete({
    where: { id: messageId },
  });

  return { success: true };
}

export async function deleteThreadMessages(threadId: string, messageIds: string[]) {
  if (!messageIds.length) {
    return { success: true };
  }

  await prisma.analysisMessage.deleteMany({
    where: {
      threadId,
      id: { in: messageIds },
      role: {
        not: MessageRole.SYSTEM,
      },
    },
  });

  return { success: true };
}
