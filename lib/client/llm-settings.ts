import { llmProviderCatalog } from "@/lib/ai/catalog";
import type { LlmRuntimeConfig, SupportedLlmProvider } from "@/types/llm";

export const LLM_SETTINGS_STORAGE_KEY = "paper-reading-assistant:llm-settings";
export const LLM_PRESETS_STORAGE_KEY = "paper-reading-assistant:llm-presets";

export type LlmSettingsPreset = {
  id: string;
  name: string;
  settings: LlmRuntimeConfig;
  savedAt: string;
};

export const defaultLlmSettings: LlmRuntimeConfig = {
  provider: "openai",
  apiKey: "",
  model: llmProviderCatalog.openai.defaultModel,
  baseUrl: llmProviderCatalog.openai.defaultBaseUrl,
  allowInsecureTls: false,
  searchProvider: "groksearch",
  searchApiKey: "",
  searchBaseUrl: "",
  searchModel: "",
  searchAllowInsecureTls: false,
};

export function buildDefaultSettingsForProvider(
  provider: SupportedLlmProvider,
): LlmRuntimeConfig {
  const preset = llmProviderCatalog[provider];
  return {
    provider,
    apiKey: "",
    model: preset.defaultModel,
    baseUrl: preset.defaultBaseUrl,
    allowInsecureTls: false,
    searchProvider: defaultLlmSettings.searchProvider,
    searchApiKey: "",
    searchBaseUrl: "",
    searchModel: "",
    searchAllowInsecureTls: false,
  };
}

export function loadLlmSettingsFromStorage() {
  if (typeof window === "undefined") {
    return defaultLlmSettings;
  }

  try {
    const rawValue = window.localStorage.getItem(LLM_SETTINGS_STORAGE_KEY);
    if (!rawValue) {
      return defaultLlmSettings;
    }

    const parsed = JSON.parse(rawValue) as Partial<LlmRuntimeConfig>;
    const provider = parsed.provider ?? "openai";
    const preset = llmProviderCatalog[provider];

    return {
      provider,
      apiKey: parsed.apiKey ?? "",
      model: parsed.model || preset.defaultModel,
      baseUrl: parsed.baseUrl || preset.defaultBaseUrl,
      allowInsecureTls: Boolean(parsed.allowInsecureTls),
      searchProvider:
        parsed.searchProvider === "custom" || parsed.searchProvider === "groksearch"
          ? parsed.searchProvider
          : defaultLlmSettings.searchProvider,
      searchApiKey: parsed.searchApiKey ?? "",
      searchBaseUrl: parsed.searchBaseUrl ?? "",
      searchModel: parsed.searchModel ?? "",
      searchAllowInsecureTls: Boolean(parsed.searchAllowInsecureTls),
    };
  } catch {
    return defaultLlmSettings;
  }
}

export function saveLlmSettingsToStorage(settings: LlmRuntimeConfig) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(LLM_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function loadLlmPresetsFromStorage() {
  if (typeof window === "undefined") {
    return [] as LlmSettingsPreset[];
  }

  try {
    const rawValue = window.localStorage.getItem(LLM_PRESETS_STORAGE_KEY);
    if (!rawValue) {
      return [] as LlmSettingsPreset[];
    }

    const parsed = JSON.parse(rawValue) as LlmSettingsPreset[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as LlmSettingsPreset[];
  }
}

export function saveLlmPresetsToStorage(presets: LlmSettingsPreset[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(LLM_PRESETS_STORAGE_KEY, JSON.stringify(presets));
}

export function createLlmPreset(name: string, settings: LlmRuntimeConfig): LlmSettingsPreset {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    settings,
    savedAt: new Date().toISOString(),
  };
}

export function buildLlmRequestHeaders(settings: LlmRuntimeConfig) {
  const headers: Record<string, string> = {};

  if (settings.apiKey.trim()) {
    headers["x-llm-provider"] = settings.provider;
    headers["x-llm-api-key"] = settings.apiKey.trim();
    headers["x-llm-model"] = settings.model.trim();
    headers["x-llm-base-url"] = settings.baseUrl?.trim() || "";
    headers["x-llm-allow-insecure-tls"] = settings.allowInsecureTls ? "1" : "0";
  }

  if (settings.searchProvider) {
    headers["x-search-provider"] = settings.searchProvider;
  }
  if (settings.searchApiKey?.trim()) {
    headers["x-search-api-key"] = settings.searchApiKey.trim();
  }
  if (settings.searchBaseUrl?.trim()) {
    headers["x-search-base-url"] = settings.searchBaseUrl.trim();
  }
  if (settings.searchModel?.trim()) {
    headers["x-search-model"] = settings.searchModel.trim();
  }
  headers["x-search-allow-insecure-tls"] = settings.searchAllowInsecureTls ? "1" : "0";

  return headers;
}
