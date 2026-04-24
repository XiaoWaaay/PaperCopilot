import { z } from "zod";
import { llmProviderCatalog } from "@/lib/ai/catalog";
import type {
  LlmRuntimeConfig,
  SupportedLlmProvider,
  SupportedSearchProvider,
} from "@/types/llm";

const llmHeaderSchema = z.object({
  provider: z.enum(["openai", "newapi", "deepseek", "claude", "claude_compat", "gemini", "custom"]).optional(),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
  model: z.string().optional(),
  allowInsecureTls: z.string().optional(),
  searchProvider: z.enum(["groksearch", "custom"]).optional(),
  searchApiKey: z.string().optional(),
  searchBaseUrl: z.string().optional(),
  searchModel: z.string().optional(),
  searchAllowInsecureTls: z.string().optional(),
});

export function normalizeLlmConfig(
  input?:
    | {
        provider?: SupportedLlmProvider;
        apiKey?: string;
        baseUrl?: string;
        model?: string;
        allowInsecureTls?: string | boolean;
        searchProvider?: string;
        searchApiKey?: string;
        searchBaseUrl?: string;
        searchModel?: string;
        searchAllowInsecureTls?: string | boolean;
      }
    | null,
): LlmRuntimeConfig | null {
  const provider = (input?.provider ?? "openai") as SupportedLlmProvider;
  const preset = llmProviderCatalog[provider];
  const apiKey = input?.apiKey?.trim();

  if (!apiKey) {
    return null;
  }

  return {
    provider,
    apiKey,
    model: input?.model?.trim() || preset.defaultModel,
    baseUrl: input?.baseUrl?.trim() || preset.defaultBaseUrl,
    allowInsecureTls: normalizeAllowInsecureTls(input?.allowInsecureTls),
    searchProvider: normalizeSearchProvider(input?.searchProvider),
    searchApiKey: input?.searchApiKey?.trim() || "",
    searchBaseUrl: input?.searchBaseUrl?.trim() || "",
    searchModel: input?.searchModel?.trim() || "",
    searchAllowInsecureTls: normalizeAllowInsecureTls(input?.searchAllowInsecureTls),
  };
}

function normalizeSearchProvider(input?: string) {
  if (input === "custom" || input === "groksearch") {
    return input as SupportedSearchProvider;
  }

  return undefined;
}

function normalizeAllowInsecureTls(input?: string | boolean) {
  return input === true || input === "1";
}

export function extractLlmConfigFromRequest(request: Request) {
  const parsed = llmHeaderSchema.safeParse({
    provider: request.headers.get("x-llm-provider") ?? undefined,
    apiKey: request.headers.get("x-llm-api-key") ?? undefined,
    baseUrl: request.headers.get("x-llm-base-url") ?? undefined,
    model: request.headers.get("x-llm-model") ?? undefined,
    allowInsecureTls: request.headers.get("x-llm-allow-insecure-tls") ?? undefined,
    searchProvider: request.headers.get("x-search-provider") ?? undefined,
    searchApiKey: request.headers.get("x-search-api-key") ?? undefined,
    searchBaseUrl: request.headers.get("x-search-base-url") ?? undefined,
    searchModel: request.headers.get("x-search-model") ?? undefined,
    searchAllowInsecureTls: request.headers.get("x-search-allow-insecure-tls") ?? undefined,
  });

  if (!parsed.success) {
    return null;
  }

  return normalizeLlmConfig(parsed.data);
}
