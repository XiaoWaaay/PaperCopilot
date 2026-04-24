"use client";

import { useState } from "react";
import { FilePenLine, Save, X } from "lucide-react";

export function HighlightNoteCard({
  highlightId,
  color,
  noteSummary,
  onClose,
  onSaved,
}: {
  highlightId: string;
  color: string;
  noteSummary?: string | null;
  onClose: () => void;
  onSaved: (nextValue: string) => void;
}) {
  const [value, setValue] = useState(noteSummary ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const response = await fetch(`/api/highlights/${highlightId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteSummary: value }),
      });

      if (!response.ok) {
        throw new Error("保存失败");
      }

      onSaved(value);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="relative rounded-[24px] border bg-white/95 p-4 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.3)] backdrop-blur"
      style={{ borderColor: `${color}55` }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FilePenLine className="h-4 w-4" style={{ color }} />
          我的复盘备注
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="给这段内容写一个总结，方便下次复盘时快速回顾你的理解。"
        className="mt-3 min-h-28 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-700 outline-none transition focus:border-violet-400"
      />
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white disabled:bg-slate-400"
        >
          <Save className="h-4 w-4" />
          {saving ? "保存中..." : "保存总结"}
        </button>
      </div>
    </div>
  );
}
