"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, KeyRound, RefreshCcw, Save, Sparkles, Trash2, Wifi } from "lucide-react";
import { llmProviderCatalog } from "@/lib/ai/catalog";
import {
  buildDefaultSettingsForProvider,
  buildLlmRequestHeaders,
  createLlmPreset,
  loadLlmSettingsFromStorage,
  loadLlmPresetsFromStorage,
  saveLlmPresetsToStorage,
  saveLlmSettingsToStorage,
} from "@/lib/client/llm-settings";
import type {
  LlmRuntimeConfig,
  SupportedLlmProvider,
  SupportedSearchProvider,
} from "@/types/llm";

function areSettingsEqual(left: LlmRuntimeConfig, right: LlmRuntimeConfig) {
  return (
    left.provider === right.provider &&
    left.apiKey === right.apiKey &&
    left.model === right.model &&
    (left.baseUrl ?? "") === (right.baseUrl ?? "") &&
    Boolean(left.allowInsecureTls) === Boolean(right.allowInsecureTls) &&
    (left.searchProvider ?? "") === (right.searchProvider ?? "") &&
    (left.searchApiKey ?? "") === (right.searchApiKey ?? "") &&
    (left.searchBaseUrl ?? "") === (right.searchBaseUrl ?? "") &&
    (left.searchModel ?? "") === (right.searchModel ?? "") &&
    Boolean(left.searchAllowInsecureTls) === Boolean(right.searchAllowInsecureTls)
  );
}

export function ModelSettingsCard({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [settings, setSettings] = useState<LlmRuntimeConfig>(() =>
    loadLlmSettingsFromStorage(),
  );
  const [savedAt, setSavedAt] = useState<string>("");
  const [presets, setPresets] = useState(() => loadLlmPresetsFromStorage());
  const [presetName, setPresetName] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    llm?: { ok: boolean; message: string };
    search?: { ok: boolean; message: string };
    error?: string;
  } | null>(null);

  const providerPreset = useMemo(
    () => llmProviderCatalog[settings.provider],
    [settings.provider],
  );
  const activePreset = useMemo(
    () => presets.find((preset) => areSettingsEqual(preset.settings, settings)) ?? null,
    [presets, settings],
  );

  useEffect(() => {
    setSelectedPresetId(activePreset?.id ?? "");
  }, [activePreset?.id]);

  function updateSettings(nextSettings: LlmRuntimeConfig) {
    setSettings(nextSettings);
    saveLlmSettingsToStorage(nextSettings);
    setSavedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
  }

  function handleSavePreset() {
    const nextName = presetName.trim() || `${llmProviderCatalog[settings.provider].label} ${settings.model}`;
    const nextPresets = [createLlmPreset(nextName, settings), ...presets];
    setPresets(nextPresets);
    saveLlmPresetsToStorage(nextPresets);
    setPresetName("");
  }

  function handleApplyPreset(presetId: string) {
    const matched = presets.find((item) => item.id === presetId);
    if (!matched) {
      return;
    }
    updateSettings(matched.settings);
    setSelectedPresetId(presetId);
  }

  function handleDeletePreset(presetId: string) {
    const nextPresets = presets.filter((item) => item.id !== presetId);
    setPresets(nextPresets);
    saveLlmPresetsToStorage(nextPresets);
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/settings/test-connection", {
        method: "POST",
        headers: {
          ...buildLlmRequestHeaders(settings),
        },
      });
      const payload = (await response.json()) as {
        llm?: { ok: boolean; message: string };
        search?: { ok: boolean; message: string };
        error?: string;
      };
      setTestResult(payload);
    } catch (error) {
      setTestResult({
        error: error instanceof Error ? error.message : "连接测试失败",
      });
    } finally {
      setTesting(false);
    }
  }

  function handleProviderChange(provider: SupportedLlmProvider) {
    const nextDefaults = buildDefaultSettingsForProvider(provider);
    updateSettings({
      ...nextDefaults,
      apiKey: settings.apiKey,
      allowInsecureTls: settings.allowInsecureTls,
      searchProvider: settings.searchProvider,
      searchApiKey: settings.searchApiKey,
      searchBaseUrl: settings.searchBaseUrl,
      searchModel: settings.searchModel,
      searchAllowInsecureTls: settings.searchAllowInsecureTls,
    });
  }

  return (
    <section
      className={
        compact
          ? "rounded-[28px] border border-white/60 bg-white/70 p-6 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.15)] backdrop-blur-2xl"
          : "rounded-[32px] border border-white/60 bg-white/70 p-8 shadow-[0_24px_100px_-40px_rgba(79,70,229,0.15)] backdrop-blur-2xl"
      }
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
            <Sparkles className="h-3.5 w-3.5" />
            统一配置卡片
          </div>
          <h3 className="mt-4 text-xl font-bold text-slate-900">
            {compact ? "当前浏览器的 AI / 搜索统一设置" : "编辑一张统一配置卡片"}
          </h3>
          <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
            一张卡片同时决定 AI 回复和搜索增强。保存后可一键切换，不需要把模型配置和搜索配置分开记。
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            如果你的网关能在 Claude Code 里用，但不是 Anthropic 官方地址，请优先试“Claude 兼容网关”；如果它走 OpenAI 协议，再选“NewAPI 兼容网关”。
          </p>
        </div>
        <button
          type="button"
          onClick={() => updateSettings(buildDefaultSettingsForProvider(settings.provider))}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200/60 bg-white/60 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur-sm transition-all hover:border-slate-300 hover:bg-white hover:text-slate-900 active:scale-95"
        >
          <RefreshCcw className="h-4 w-4" />
          重置
        </button>
      </div>

      {presets.length > 0 ? (
        <div className="mt-6 rounded-[28px] border border-slate-200/60 bg-slate-50/50 p-5 backdrop-blur-sm">
          <p className="text-base font-semibold text-slate-900">选择已保存卡片</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-500">
            当前选中的卡片会同时用于 AI 回复和搜索增强。
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedPresetId}
              onChange={(event) => {
                const nextId = event.target.value;
                setSelectedPresetId(nextId);
                if (nextId) {
                  handleApplyPreset(nextId);
                }
              }}
              className="flex-1 rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-[15px] text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
            >
              <option value="">选择一张配置卡片</option>
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => selectedPresetId && handleApplyPreset(selectedPresetId)}
              disabled={!selectedPresetId}
              className="inline-flex items-center justify-center rounded-[20px] border border-slate-200/80 bg-white px-6 py-3.5 text-[15px] font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:scale-100 disabled:opacity-50"
            >
              应用卡片
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="grid gap-2 text-[15px] font-medium text-slate-700">
          <span>模型提供商</span>
          <select
            value={settings.provider}
            onChange={(event) =>
              handleProviderChange(event.target.value as SupportedLlmProvider)
            }
            className="rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
          >
            {Object.entries(llmProviderCatalog).map(([provider, meta]) => (
              <option key={provider} value={provider}>
                {meta.label}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2 text-[15px] font-medium text-slate-700">
          <span>模型名</span>
          <input
            value={settings.model}
            onChange={(event) =>
              updateSettings({ ...settings, model: event.target.value })
            }
            placeholder={providerPreset.defaultModel}
            className="rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
          />
        </label>
      </div>

      <div className="mt-5 grid gap-5">
        <label className="grid gap-2 text-[15px] font-medium text-slate-700">
          <span className="inline-flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-violet-500" />
            API Key
          </span>
          <input
            type="password"
            value={settings.apiKey}
            onChange={(event) =>
              updateSettings({ ...settings, apiKey: event.target.value })
            }
            placeholder={`输入 ${providerPreset.label} 的 API Key`}
            className="rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
          />
        </label>

        <label className="grid gap-2 text-[15px] font-medium text-slate-700">
          <span>Base URL</span>
          <input
            value={settings.baseUrl ?? ""}
            onChange={(event) =>
              updateSettings({ ...settings, baseUrl: event.target.value })
            }
            placeholder={providerPreset.defaultBaseUrl}
            className="rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
          />
        </label>
      </div>
      {(settings.provider === "newapi" || settings.provider === "custom" || settings.provider === "claude_compat") ? (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[20px] border border-amber-200/60 bg-amber-50/50 px-5 py-4 text-[15px] text-amber-900 transition-colors hover:bg-amber-50/80">
          <input
            type="checkbox"
            checked={Boolean(settings.allowInsecureTls)}
            onChange={(event) =>
              updateSettings({ ...settings, allowInsecureTls: event.target.checked })
            }
            className="mt-1 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 focus:ring-offset-amber-50"
          />
          <span className="leading-relaxed">
            兼容网关证书校验宽松模式。仅当这类中转网关存在证书链问题、但你确认它是可信服务时再开启。
          </span>
        </label>
      ) : null}
      {settings.provider === "claude_compat" ? (
        <p className="mt-4 px-2 text-xs leading-relaxed text-slate-500">
          Claude 兼容网关可直接填写网关根地址，我会自动补齐到 `/v1/messages`；如果你的平台文档给了完整接口地址，也可以直接填完整地址。
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-4">
        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing}
          className="inline-flex min-w-[140px] items-center justify-center gap-2 rounded-[20px] border border-slate-200/80 bg-white px-6 py-3.5 text-[15px] font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:scale-100 disabled:opacity-50"
        >
          <Wifi className="h-4 w-4" />
          {testing ? "测试中..." : "测试连接"}
        </button>
        <div className="flex min-w-[280px] flex-1 gap-3">
          <input
            value={presetName}
            onChange={(event) => setPresetName(event.target.value)}
            placeholder="给当前配置起个名字，例如 newapi-主力"
            className="flex-1 rounded-[20px] border border-slate-200/80 bg-white px-5 py-3.5 text-[15px] text-slate-900 shadow-sm outline-none transition-all hover:border-slate-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
          />
          <button
            type="button"
            onClick={handleSavePreset}
            className="inline-flex items-center justify-center gap-2 rounded-[20px] bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] px-6 py-3.5 text-[15px] font-semibold text-white shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Save className="h-4 w-4" />
            保存卡片
          </button>
        </div>
      </div>

      {testResult ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm leading-6 text-slate-600">
          {testResult.error ? <p className="text-rose-600">连接测试失败：{testResult.error}</p> : null}
          {testResult.llm ? (
            <p>
              模型连接：
              <span className={testResult.llm.ok ? "text-emerald-600" : "text-rose-600"}>
                {testResult.llm.ok ? " 可用" : " 不可用"}
              </span>
              ，{testResult.llm.message}
            </p>
          ) : null}
          {testResult.search ? (
            <p>
              搜索连接：
              <span className={testResult.search.ok ? "text-emerald-600" : "text-amber-600"}>
                {testResult.search.ok ? " 可用" : " 未就绪"}
              </span>
              ，{testResult.search.message}
            </p>
          ) : null}
        </div>
      ) : null}

      {presets.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-slate-900">已保存配置卡片</p>
            <p className="mt-1 text-xs leading-6 text-slate-500">
              点击即可切换使用，适合保存不同的 newapi / OpenAI / 搜索配置组合。
            </p>
          </div>
          <div className="space-y-3">
            {presets.map((preset) => (
              <div
                key={preset.id}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{preset.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {llmProviderCatalog[preset.settings.provider].label} · {preset.settings.model}
                    </p>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                      {preset.settings.baseUrl || "未填写 Base URL"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      搜索：{preset.settings.searchProvider || "未配置"} · {preset.settings.searchModel || "默认模式"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      TLS：模型{preset.settings.allowInsecureTls ? "宽松" : "严格"} / 搜索{preset.settings.searchAllowInsecureTls ? "宽松" : "严格"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(preset.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      使用
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(preset.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="mb-4">
          <p className="text-sm font-semibold text-slate-900">当前卡片里的搜索增强</p>
          <p className="mt-1 text-xs leading-6 text-slate-500">
            这部分不是第二套独立配置，而是当前卡片中附带的搜索能力。AI 回复与全文/局部赏析会一起使用它。
          </p>
          <p className="mt-1 text-xs leading-6 text-slate-400">
            搜索 Base URL 必须填写真实搜索 API 地址，不能填写网站首页。
          </p>
        </div>
        {presets.length > 0 ? (
          <div className="mb-4 rounded-2xl border border-violet-100 bg-violet-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  当前搜索使用卡片：{activePreset?.name ?? "未命中已保存卡片"}
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-500">
                  在这里切换卡片，模型回复和搜索增强会一起切换，不需要再单独重填搜索配置。
                </p>
              </div>
              <button
                type="button"
                onClick={() => activePreset?.id && handleApplyPreset(activePreset.id)}
                disabled={!activePreset?.id}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-300 disabled:opacity-50"
              >
                重新应用当前卡片
              </button>
            </div>
            <div className="mt-3 flex gap-3">
              <select
                value={selectedPresetId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  setSelectedPresetId(nextId);
                  if (nextId) {
                    handleApplyPreset(nextId);
                  }
                }}
                className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-violet-400"
              >
                <option value="">选择一张配置卡片</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => selectedPresetId && handleApplyPreset(selectedPresetId)}
                disabled={!selectedPresetId}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 disabled:opacity-50"
              >
                切换卡片
              </button>
            </div>
          </div>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2 text-sm text-slate-600">
            <span>搜索提供商</span>
            <select
              value={settings.searchProvider ?? "groksearch"}
              onChange={(event) =>
                updateSettings({
                  ...settings,
                  searchProvider: event.target.value as SupportedSearchProvider,
                })
              }
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400"
            >
              <option value="groksearch">GrokSearch</option>
              <option value="custom">自定义兼容搜索接口</option>
            </select>
          </label>

          <label className="grid gap-2 text-sm text-slate-600">
            <span>搜索模型 / 模式</span>
            <input
              value={settings.searchModel ?? ""}
              onChange={(event) =>
                updateSettings({ ...settings, searchModel: event.target.value })
              }
              placeholder="可选，如 grok-4 / web-search"
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400"
            />
          </label>
        </div>

        <div className="mt-4 grid gap-4">
          <label className="grid gap-2 text-sm text-slate-600">
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-violet-500" />
              搜索 API Key
            </span>
            <input
              type="password"
              value={settings.searchApiKey ?? ""}
              onChange={(event) =>
                updateSettings({ ...settings, searchApiKey: event.target.value })
              }
              placeholder="输入 GrokSearch 或自定义搜索服务的 API Key"
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400"
            />
          </label>

          <label className="grid gap-2 text-sm text-slate-600">
            <span>搜索 Base URL</span>
            <input
              value={settings.searchBaseUrl ?? ""}
              onChange={(event) =>
                updateSettings({ ...settings, searchBaseUrl: event.target.value })
              }
              placeholder="例如 http://localhost:8000/search"
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400"
            />
          </label>
        </div>
        <label className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-800">
          <input
            type="checkbox"
            checked={Boolean(settings.searchAllowInsecureTls)}
            onChange={(event) =>
              updateSettings({ ...settings, searchAllowInsecureTls: event.target.checked })
            }
            className="mt-1 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
          />
          <span className="leading-6">
            搜索接口 TLS 证书校验宽松模式。若搜索服务是中转网关且证书链不完整，可开启此项。保存卡片时会一并保存。
          </span>
        </label>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs leading-6 text-slate-500">
        <p>
          当前默认模型：<span className="font-medium text-slate-700">{providerPreset.defaultModel}</span>
        </p>
        <p>
          若未填写 API Key，系统会回退到示例翻译与示例分析结果，方便先体验流程。
        </p>
        <p>
          若未配置搜索接口，系统会回退到服务端已有搜索能力；如服务端也未配置，则只能依赖模型本身的联网/已有知识。
        </p>
        <p>
          已保存时间：<span className="font-medium text-slate-700">{savedAt || "尚未修改"}</span>
        </p>
      </div>
    </section>
  );
}
