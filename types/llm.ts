export type SupportedLlmProvider =
  | "openai"
  | "newapi"
  | "deepseek"
  | "claude"
  | "claude_compat"
  | "gemini"
  | "custom";

export type SupportedSearchProvider = "groksearch" | "custom";

export type LlmRuntimeConfig = {
  provider: SupportedLlmProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  allowInsecureTls?: boolean;
  searchProvider?: SupportedSearchProvider;
  searchApiKey?: string;
  searchBaseUrl?: string;
  searchModel?: string;
  searchAllowInsecureTls?: boolean;
};
