"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Sparkles } from "lucide-react";
import { buildLlmRequestHeaders, loadLlmSettingsFromStorage } from "@/lib/client/llm-settings";

export function PdfUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const llmSettings = loadLlmSettingsFromStorage();
      const response = await fetch("/api/papers/upload", {
        method: "POST",
        headers: buildLlmRequestHeaders(llmSettings),
        body: formData,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error || "上传失败，请稍后重试");
      }

      const payload = (await response.json()) as { paperId: string };
      router.push(`/papers/${payload.paperId}`);
      router.refresh();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "上传失败");
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className="rounded-[32px] border border-white/60 bg-white/80 p-6 shadow-[0_30px_120px_-50px_rgba(76,29,149,0.35)] backdrop-blur">
      <div className="flex flex-col gap-4">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
          <Sparkles className="h-3.5 w-3.5" />
          上传与解析
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xl font-semibold text-slate-950">上传论文 PDF</p>
          <p className="mt-2 max-w-xl text-sm leading-7 text-slate-500">
            支持论文原文解析、段落级双语对照、彩色下划线分析和后续追问。若已填写 API Key，将优先使用你选择的模型翻译与分析。
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#4f46e5,#7c3aed)] px-5 py-3 text-sm font-medium text-white shadow-lg shadow-violet-500/20 transition hover:scale-[1.01] hover:shadow-violet-500/30 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          <FileUp className="h-4 w-4" />
          {isUploading ? "上传处理中..." : "选择 PDF"}
        </button>
      </div>
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="application/pdf"
        onChange={handleFileChange}
      />
      {error ? (
        <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
