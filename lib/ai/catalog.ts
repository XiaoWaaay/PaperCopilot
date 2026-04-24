import type { SupportedLlmProvider } from "@/types/llm";

export const llmProviderCatalog: Record<
  SupportedLlmProvider,
  {
    label: string;
    defaultModel: string;
    defaultBaseUrl: string;
    supportsCustomBaseUrl: boolean;
  }
> = {
  openai: {
    label: "ChatGPT / OpenAI",
    defaultModel: "gpt-4.1-mini",
    defaultBaseUrl: "https://api.openai.com/v1",
    supportsCustomBaseUrl: true,
  },
  newapi: {
    label: "NewAPI 兼容网关",
    defaultModel: "gpt-4.1-mini",
    defaultBaseUrl: "https://your-newapi-endpoint/v1",
    supportsCustomBaseUrl: true,
  },
  deepseek: {
    label: "DeepSeek",
    defaultModel: "deepseek-chat",
    defaultBaseUrl: "https://api.deepseek.com",
    supportsCustomBaseUrl: true,
  },
  claude: {
    label: "Claude",
    defaultModel: "claude-3-7-sonnet-latest",
    defaultBaseUrl: "https://api.anthropic.com/v1/messages",
    supportsCustomBaseUrl: true,
  },
  claude_compat: {
    label: "Claude 兼容网关",
    defaultModel: "claude-3-7-sonnet-latest",
    defaultBaseUrl: "https://your-compatible-endpoint",
    supportsCustomBaseUrl: true,
  },
  gemini: {
    label: "Gemini",
    defaultModel: "gemini-2.5-pro",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    supportsCustomBaseUrl: true,
  },
  custom: {
    label: "自定义兼容接口",
    defaultModel: "gpt-4.1-mini",
    defaultBaseUrl: "https://api.openai.com/v1",
    supportsCustomBaseUrl: true,
  },
};
