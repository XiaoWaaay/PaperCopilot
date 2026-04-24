import http from "node:http";
import https from "node:https";
import { z } from "zod";
import { llmProviderCatalog } from "@/lib/ai/catalog";
import type { GlobalAnalysisPayload, LocalAnalysisPayload } from "@/types/domain";
import type { LlmRuntimeConfig } from "@/types/llm";
import { safeJsonParse, truncate } from "@/lib/utils";

function normalizeBaseUrl(value?: string | null) {
  return (value ?? "").trim().replace(/[`'"]/g, "").replace(/\s+/g, "").replace(/\/+$/, "");
}

function looksLikeHtml(text: string) {
  return /^\s*<!DOCTYPE html>|^\s*<html/i.test(text);
}

function ensureClaudeMessagesUrl(value: string) {
  if (value.endsWith("/v1/messages")) {
    return value;
  }
  if (value.endsWith("/v1")) {
    return `${value}/messages`;
  }
  return `${value}/v1/messages`;
}

function postJson(
  urlString: string,
  headers: Record<string, string>,
  body: unknown,
  allowInsecureTls?: boolean,
) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const url = new URL(urlString);
    const transport = url.protocol === "http:" ? http : https;
    const request = transport.request(
      url,
      {
        method: "POST",
        headers,
        rejectUnauthorized: allowInsecureTls ? false : true,
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        response.on("end", () => {
          resolve({
            status: response.statusCode ?? 0,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );

    request.on("error", reject);
    request.write(JSON.stringify(body));
    request.end();
  });
}

function extractOpenAiCompatibleText(response: unknown) {
  if (!response || typeof response !== "object") {
    return null;
  }

  const payload = response as Record<string, unknown>;
  const choices = Array.isArray(payload.choices)
    ? payload.choices
    : payload.data && typeof payload.data === "object" && Array.isArray((payload.data as Record<string, unknown>).choices)
      ? ((payload.data as Record<string, unknown>).choices as unknown[])
      : [];

  const firstChoice =
    choices.length > 0 && choices[0] && typeof choices[0] === "object"
      ? (choices[0] as Record<string, unknown>)
      : null;
  const message =
    firstChoice?.message && typeof firstChoice.message === "object"
      ? (firstChoice.message as Record<string, unknown>)
      : null;

  const content = message?.content;
  if (typeof content === "string" && content.trim()) {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const text = content
      .map((item) =>
        item && typeof item === "object" && typeof (item as Record<string, unknown>).text === "string"
          ? String((item as Record<string, unknown>).text)
          : "",
      )
      .join("")
      .trim();
    if (text) {
      return text;
    }
  }

  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  return null;
}

const localSchema = z.object({
  summary: z.string(),
  meaning: z.string(),
  strengths: z.array(z.string()),
  writingAndStylisticLessons: z.array(z.string()),
  innovationPoints: z.array(z.string()),
  technicalNotes: z.array(z.string()),
  limitationsOrCautions: z.array(z.string()),
});

const globalSchema = z.object({
  paperOverview: z.string(),
  problemsSolved: z.array(z.string()),
  majorStrengths: z.array(z.string()),
  majorInnovations: z.array(z.string()),
  narrativeStrategy: z.array(z.string()),
  learnableTemplates: z.array(z.string()),
  sectionCoherence: z.array(z.string()),
  possibleWeaknesses: z.array(z.string()),
});

async function callOpenAiCompatibleText(args: {
  systemPrompt: string;
  userPrompt: string;
  config: LlmRuntimeConfig;
}) {
  const apiKey = args.config.apiKey || process.env.LLM_API_KEY;
  if (!apiKey) {
    return null;
  }

  const provider = args.config.provider ?? "openai";
  const preset = llmProviderCatalog[provider];
  const baseUrl =
    normalizeBaseUrl(args.config.baseUrl) || process.env.LLM_BASE_URL || preset.defaultBaseUrl;
  const targetUrl = `${baseUrl}/chat/completions`.replace(/\/+chat\/completions$/, "/chat/completions");

  const response = await postJson(
    targetUrl,
    {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    {
      model: args.config.model || process.env.LLM_MODEL || "gpt-4.1-mini",
      messages: [
        { role: "system", content: args.systemPrompt },
        { role: "user", content: args.userPrompt },
      ],
      temperature: 0.2,
    },
    args.config.allowInsecureTls,
  );

  if (response.status < 200 || response.status >= 300) {
    throw new Error(response.text || `OpenAI 兼容接口请求失败（HTTP ${response.status}）`);
  }

  const rawText = response.text;
  if (looksLikeHtml(rawText)) {
    throw new Error("当前 Base URL 返回的是网页 HTML，不是 OpenAI 兼容 API。请填写实际 API 地址，一般包含 /v1。");
  }

  const payload = safeJsonParse<unknown>(rawText, null);
  if (!payload) {
    throw new Error("OpenAI 兼容接口返回的不是合法 JSON，请检查 Base URL 是否为真实 API 端点。");
  }

  return extractOpenAiCompatibleText(payload);
}

async function callClaudeText(args: {
  systemPrompt: string;
  userPrompt: string;
  config: LlmRuntimeConfig;
}) {
  const normalizedBaseUrl = normalizeBaseUrl(args.config.baseUrl);
  const targetUrl =
    args.config.provider === "claude_compat"
      ? ensureClaudeMessagesUrl(normalizedBaseUrl || llmProviderCatalog.claude_compat.defaultBaseUrl)
      : normalizedBaseUrl || llmProviderCatalog.claude.defaultBaseUrl;
  const response = await postJson(
    targetUrl,
    {
      "Content-Type": "application/json",
      "x-api-key": args.config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    {
        model: args.config.model,
        max_tokens: 4096,
        system: args.systemPrompt,
        messages: [{ role: "user", content: args.userPrompt }],
    },
    args.config.allowInsecureTls,
  );

  if (response.status < 200 || response.status >= 300) {
    throw new Error(response.text || `Claude 接口请求失败（HTTP ${response.status}）`);
  }

  const rawText = response.text;
  if (looksLikeHtml(rawText)) {
    throw new Error("当前 Base URL 返回的是网页 HTML，不是 Claude API。若你使用 yunwu.ai / newapi 这类 OpenAI 兼容网关，请选择“NewAPI 兼容网关”或“自定义兼容接口”，不要选 Claude。");
  }

  const payload = safeJsonParse<{
    content?: Array<{ type?: string; text?: string }>;
    completion?: string;
    output?: string;
    message?: { content?: string };
  } | null>(rawText, null);

  if (!payload) {
    throw new Error("Claude 接口返回的不是合法 JSON，请检查 Base URL 是否填写为正确的 API 端点。");
  }

  const arrayText =
    payload.content
      ?.filter((item) => item.type === "text" && item.text)
      .map((item) => item.text)
      .join("\n")
      .trim() || null;

  if (arrayText) {
    return arrayText;
  }

  if (typeof payload.completion === "string" && payload.completion.trim()) {
    return payload.completion.trim();
  }

  if (typeof payload.output === "string" && payload.output.trim()) {
    return payload.output.trim();
  }

  if (typeof payload.message?.content === "string" && payload.message.content.trim()) {
    return payload.message.content.trim();
  }

  return extractOpenAiCompatibleText(payload);
}

async function callGeminiText(args: {
  systemPrompt: string;
  userPrompt: string;
  config: LlmRuntimeConfig;
}) {
  const baseUrl = args.config.baseUrl || llmProviderCatalog.gemini.defaultBaseUrl;
  const response = await postJson(
    `${baseUrl}/models/${encodeURIComponent(args.config.model)}:generateContent?key=${encodeURIComponent(args.config.apiKey)}`,
    {
      "Content-Type": "application/json",
    },
    {
        systemInstruction: {
          parts: [{ text: args.systemPrompt }],
        },
        contents: [
          {
            parts: [{ text: args.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
        },
    },
    args.config.allowInsecureTls,
  );

  if (response.status < 200 || response.status >= 300) {
    return null;
  }

  const payload = safeJsonParse<{
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  } | null>(response.text, null);

  if (!payload) {
    return null;
  }

  return (
    payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim() || null
  );
}

async function callTextPrompt(args: {
  systemPrompt: string;
  userPrompt: string;
  config?: LlmRuntimeConfig | null;
}) {
  const runtimeConfig = args.config;
  if (!runtimeConfig?.apiKey) {
    return null;
  }

  if (runtimeConfig.provider === "claude" || runtimeConfig.provider === "claude_compat") {
    return callClaudeText({ ...args, config: runtimeConfig });
  }

  if (runtimeConfig.provider === "gemini") {
    return callGeminiText({ ...args, config: runtimeConfig });
  }

  return callOpenAiCompatibleText({
    ...args,
    config: runtimeConfig,
  });
}

async function callJsonPrompt<T>(
  prompt: string,
  schema: z.ZodSchema<T>,
  config?: LlmRuntimeConfig | null,
): Promise<T | null> {
  const text = await callTextPrompt({
    systemPrompt: "请严格返回 JSON，不要添加 Markdown 代码块，不要输出额外说明。",
    userPrompt: prompt,
    config,
  });

  if (!text) {
    return null;
  }

  const parsed = safeJsonParse<T | null>(text, null);
  if (!parsed) {
    return null;
  }

  const checked = schema.safeParse(parsed);
  return checked.success ? checked.data : null;
}

export async function translateParagraph(text: string, config?: LlmRuntimeConfig | null) {
  const translated = await callTextPrompt({
    systemPrompt: "你是一名严谨的学术论文双语译者。请将用户输入翻译为专业中文，保留术语、公式符号和引用编号，只输出译文。",
    userPrompt: text,
    config,
  });

  return translated || `示例译文：${text}`;
}

export async function generateLocalAnalysis(
  prompt: string,
  selectedText: string,
  searchContext: string[],
  config?: LlmRuntimeConfig | null,
): Promise<LocalAnalysisPayload> {
  const generated = await callJsonPrompt(prompt, localSchema, config);
  if (generated) {
    return generated;
  }

  return {
    summary: `该片段主要讨论：${truncate(selectedText, 80)}`,
    meaning: "这段内容通常用于解释研究动机、方法设计或实验结论，适合结合上下文继续深读。",
    strengths: ["该片段可能包含值得学习的论证组织或表达策略，建议结合上下文继续确认。"],
    writingAndStylisticLessons: [
      "建议重点观察作者如何压缩信息密度、安排句间衔接，并思考哪些表达可迁移到自己的写作中。",
    ],
    innovationPoints: ["候选创新点需要结合全文问题设定与实验结果继续确认。"],
    technicalNotes: ["建议关注该片段中的任务定义、模型模块和评价指标。"],
    limitationsOrCautions: ["单独解读局部片段可能忽略论文整体设定与实验条件。"],
  };
}

export async function generateGlobalAnalysis(
  prompt: string,
  title: string,
  config?: LlmRuntimeConfig | null,
): Promise<GlobalAnalysisPayload> {
  const generated = await callJsonPrompt(prompt, globalSchema, config);
  if (generated) {
    return generated;
  }

  return {
    paperOverview: `${title} 的全局分析已生成示例结果，当前环境未配置真实模型时会返回占位内容。`,
    problemsSolved: ["识别论文要解决的核心问题和应用场景。"],
    majorStrengths: ["这篇论文最值得学习的地方通常在于问题定义、结构安排或实验组织方式。"],
    majorInnovations: ["梳理论文提出的方法、框架或实验设计的新意。"],
    narrativeStrategy: ["优先关注作者如何从研究缺口切入，再过渡到方法与实验验证。"],
    learnableTemplates: ["建议抽取摘要、导言和实验总结中的句式与章节组织模板。"],
    sectionCoherence: ["章节关系通常围绕问题提出、方案设计、实验验证和结论收束展开。"],
    possibleWeaknesses: ["需要结合实验设置、消融实验和相关工作比较判断论文不足。"],
  };
}

export async function continueThreadConversation(
  prompt: string,
  fallback: string,
  config?: LlmRuntimeConfig | null,
) {
  const text = await callTextPrompt({
    systemPrompt: "你是一名论文阅读助手，请基于已有上下文继续回答用户问题，保持严谨、清晰和一致。",
    userPrompt: prompt,
    config,
  });
  if (!text) {
    return fallback;
  }

  return text;
}

export async function testLlmConnection(config?: LlmRuntimeConfig | null) {
  if (!config?.apiKey) {
    return {
      ok: false,
      message: "未配置模型 API Key",
    };
  }

  try {
    const normalizedBaseUrl = normalizeBaseUrl(config.baseUrl);
    if (
      ["openai", "newapi", "custom"].includes(config.provider) &&
      normalizedBaseUrl &&
      !/\/v\d+($|\/)/.test(normalizedBaseUrl)
    ) {
      return {
        ok: false,
        message:
          "当前 Base URL 看起来不是标准 OpenAI 兼容 API 地址。像 yunwu.ai / newapi 这类网关通常应填写实际 API 端点，一般包含 /v1，而不是网站首页。",
      };
    }

    if (
      config.provider === "claude" &&
      normalizedBaseUrl &&
      !normalizedBaseUrl.includes("anthropic.com") &&
      !normalizedBaseUrl.endsWith("/v1/messages")
    ) {
      return {
        ok: false,
        message:
          "你当前选择的是 Claude 原生接口，但 Base URL 看起来像 OpenAI 兼容网关。像 yunwu.ai / newapi 这类网关，请改用“NewAPI 兼容网关”或“自定义兼容接口”。",
      };
    }

    if (config.provider === "claude_compat" && !normalizedBaseUrl) {
      return {
        ok: false,
        message:
          "Claude 兼容网关需要填写 Base URL。可以直接填网关根地址，我会自动补成 /v1/messages。",
      };
    }

    const text = await callTextPrompt({
      systemPrompt: "你是连接测试助手。请仅回复 OK。",
      userPrompt: "请只返回 OK",
      config,
    });

    if (!text) {
      return {
        ok: false,
        message: "模型接口无返回内容",
      };
    }

    return {
      ok: true,
      message: `模型连接成功，返回：${truncate(text, 60)}`,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "模型连接失败",
    };
  }
}
