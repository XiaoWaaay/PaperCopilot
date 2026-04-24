import http from "node:http";
import https from "node:https";
import type { SearchResult } from "@/types/domain";
import type { LlmRuntimeConfig } from "@/types/llm";

type SearchRuntimeConfig = Pick<
  LlmRuntimeConfig,
  "searchProvider" | "searchApiKey" | "searchBaseUrl" | "searchModel" | "searchAllowInsecureTls"
>;

function normalizeApiUrl(value?: string | null) {
  return (value ?? "").trim().replace(/[`'"]/g, "").replace(/\s+/g, "").replace(/\/+$/, "");
}

function looksLikeHtml(text: string) {
  return /^\s*<!DOCTYPE html>|^\s*<html/i.test(text);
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

function normalizeSearchConfig(config?: SearchRuntimeConfig | null) {
  const apiKey = config?.searchApiKey?.trim() || process.env.SEARCH_API_KEY || "";
  const apiUrl = normalizeApiUrl(config?.searchBaseUrl) || process.env.SEARCH_API_URL || "";
  const provider = config?.searchProvider || ((process.env.SEARCH_PROVIDER as "groksearch" | "custom" | undefined) ?? "custom");
  const model = config?.searchModel?.trim() || process.env.SEARCH_MODEL || "";
  const allowInsecureTls = Boolean(config?.searchAllowInsecureTls);

  if (!apiKey || !apiUrl) {
    return null;
  }

  return {
    provider,
    apiKey,
    apiUrl,
    model,
    allowInsecureTls,
  };
}

function extractResults(payload: unknown): SearchResult[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const objectPayload = payload as Record<string, unknown>;
  const candidates = [
    objectPayload.results,
    objectPayload.data,
    objectPayload.items,
    objectPayload.search_results,
  ];

  for (const candidate of candidates) {
    if (!Array.isArray(candidate)) {
      continue;
    }

    const mapped = candidate
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null;
        }
        const record = item as Record<string, unknown>;
        const title =
          (typeof record.title === "string" && record.title) ||
          (typeof record.name === "string" && record.name) ||
          "相关资料";
        const url =
          (typeof record.url === "string" && record.url) ||
          (typeof record.link === "string" && record.link) ||
          "";
        const snippet =
          (typeof record.content === "string" && record.content) ||
          (typeof record.snippet === "string" && record.snippet) ||
          (typeof record.description === "string" && record.description) ||
          "";

        return { title, url, snippet };
      })
      .filter((item): item is SearchResult => Boolean(item));

    if (mapped.length > 0) {
      return mapped.slice(0, 5);
    }
  }

  return [];
}

async function requestSearch(
  apiUrl: string,
  apiKey: string,
  query: string,
  provider: string,
  model: string,
  allowInsecureTls?: boolean,
) {
  const response = await postJson(
    apiUrl,
    {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "x-api-key": apiKey,
    },
    {
      query,
      max_results: 5,
      search_depth: "advanced",
      provider,
      model: model || undefined,
    },
    allowInsecureTls,
  );

  if (response.status < 200 || response.status >= 300) {
    throw new Error(response.text || `搜索接口请求失败（HTTP ${response.status}）`);
  }

  const rawText = response.text;
  if (looksLikeHtml(rawText)) {
    throw new Error("当前搜索 Base URL 返回的是网页 HTML，不是搜索 API。请填写实际的搜索接口地址，而不是网站首页。");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawText);
  } catch {
    throw new Error("搜索接口返回的不是合法 JSON，请检查搜索 Base URL 是否为真实 API 端点。");
  }

  return extractResults(payload);
}

export async function searchAcademicContext(
  query: string,
  config?: SearchRuntimeConfig | null,
): Promise<SearchResult[]> {
  const runtime = normalizeSearchConfig(config);

  if (!runtime) {
    return [];
  }

  return requestSearch(
    runtime.apiUrl,
    runtime.apiKey,
    query,
    runtime.provider,
    runtime.model,
    runtime.allowInsecureTls,
  );
}

export async function testSearchConnection(config?: SearchRuntimeConfig | null) {
  const runtime = normalizeSearchConfig(config);

  if (!runtime) {
    return {
      ok: false,
      message: "未配置独立搜索接口，将回退到服务端默认搜索或模型自身能力",
    };
  }

  try {
    const results = await requestSearch(
      runtime.apiUrl,
      runtime.apiKey,
      "latest AI research paper analysis",
      runtime.provider,
      runtime.model,
      runtime.allowInsecureTls,
    );

    return {
      ok: results.length > 0,
      message:
        results.length > 0
          ? `搜索连接成功，返回 ${results.length} 条结果`
          : "搜索接口可访问，但没有返回结果",
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "搜索连接失败",
    };
  }
}
