"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { FileUp, FileText } from "lucide-react";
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

      const payload = (await response.json()) as {
        paperId: string;
        status?: string;
        errorMessage?: string | null;
      };
      if (payload.status === "FAILED") {
        throw new Error(payload.errorMessage || "论文解析失败，请检查 PDF 是否包含可提取文本");
      }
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
    <div className="academic-card rounded-2xl p-6 lg:p-7">
      <div className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="academic-section-title">Document Intake</p>
            <p className="mt-3 text-2xl font-semibold text-slate-950">上传论文 PDF</p>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600">
              系统会提取论文正文、生成联动译文、建立页内批注与问答工作区。若当前卡片已配置模型，会直接使用对应模型完成翻译与分析。
            </p>
          </div>
          <div className="hidden rounded-xl border border-slate-200 bg-[var(--surface-subtle)] p-3 lg:block">
            <FileText className="h-5 w-5 text-slate-500" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">输入</p>
            <p className="mt-2 text-sm font-medium text-slate-900">论文 PDF 原文</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">输出</p>
            <p className="mt-2 text-sm font-medium text-slate-900">阅读工作台与批注线程</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[var(--surface-subtle)] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">适用</p>
            <p className="mt-2 text-sm font-medium text-slate-900">学术论文与技术文档</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm leading-7 text-slate-500">
            支持后续的全文赏析、局部分析、回看历史批注与跨段搜索。
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            <FileUp className="h-4 w-4" />
            {isUploading ? "上传处理中..." : "选择 PDF"}
          </button>
        </div>
      </div>
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="application/pdf"
        onChange={handleFileChange}
      />
      {error ? (
        <p className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
