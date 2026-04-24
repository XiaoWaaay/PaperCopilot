"use client";

import { safeJsonParse } from "@/lib/utils";

type LocalAnalysisShape = {
  summary?: string;
  meaning?: string;
  strengths?: string[];
  writingAndStylisticLessons?: string[];
  innovationPoints?: string[];
  technicalNotes?: string[];
  limitationsOrCautions?: string[];
};

function normalizeTextList(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\n|;|；|•|·|-\s+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function LocalAnalysisSummary({
  content,
}: {
  content: string;
}) {
  const parsed = safeJsonParse<LocalAnalysisShape | null>(content, null);

  const normalized = parsed
    ? {
        summary: normalizeText(parsed.summary),
        meaning: normalizeText(parsed.meaning),
        strengths: normalizeTextList(parsed.strengths),
        writingAndStylisticLessons: normalizeTextList(parsed.writingAndStylisticLessons),
        innovationPoints: normalizeTextList(parsed.innovationPoints),
        technicalNotes: normalizeTextList(parsed.technicalNotes),
        limitationsOrCautions: normalizeTextList(parsed.limitationsOrCautions),
      }
    : null;

  if (!normalized) {
    return (
      <div className="text-sm leading-7 text-slate-700">
        <p className="whitespace-pre-wrap">{content}</p>
      </div>
    );
  }

  const sections = [
    { title: "含义概述", body: normalized.summary || normalized.meaning },
    { title: "值得学习的优点", items: normalized.strengths },
    { title: "写作与表达借鉴", items: normalized.writingAndStylisticLessons },
    { title: "创新点", items: normalized.innovationPoints },
    { title: "技术要点", items: normalized.technicalNotes },
    { title: "局限与提醒", items: normalized.limitationsOrCautions },
  ];

  return (
    <div className="space-y-4 text-sm leading-7 text-slate-700">
      {sections.map((section) => {
        const visibleItems = section.items?.filter(Boolean) ?? [];

        if (!section.body && visibleItems.length === 0) {
          return null;
        }

        return (
          <div key={section.title}>
            <p className="font-semibold text-slate-900">{section.title}</p>
            {section.body ? (
              <p className="mt-2 whitespace-pre-wrap">{section.body}</p>
            ) : null}
            {visibleItems.length > 0 ? (
              <div className="mt-2 space-y-2">
                {visibleItems.map((item) => (
                  <p key={item} className="whitespace-pre-wrap">
                    - {item}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
