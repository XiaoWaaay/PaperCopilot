export type HighlightAnchor = {
  blockId: string;
  blockIndex: number;
  startOffset: number;
  endOffset: number;
  quoteText: string;
  contextBefore: string;
  contextAfter: string;
};

export type PaperSourceLanguage = "ZH" | "EN" | "MIXED" | "UNKNOWN";

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
};

export type LocalAnalysisPayload = {
  summary: string;
  meaning: string;
  strengths: string[];
  writingAndStylisticLessons: string[];
  innovationPoints: string[];
  technicalNotes: string[];
  limitationsOrCautions: string[];
};

export type GlobalAnalysisPayload = {
  paperOverview: string;
  problemsSolved: string[];
  majorStrengths: string[];
  majorInnovations: string[];
  narrativeStrategy: string[];
  learnableTemplates: string[];
  sectionCoherence: string[];
  possibleWeaknesses: string[];
};
