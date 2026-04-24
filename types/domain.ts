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
  innovationPoints: string[];
  technicalNotes: string[];
  relatedContextFromSearch: string[];
  limitationsOrCautions: string[];
};

export type GlobalAnalysisPayload = {
  paperOverview: string;
  problemsSolved: string[];
  majorInnovations: string[];
  writingStrengths: string[];
  writingTechniques: string[];
  sectionBreakdown: string[];
  sectionCoherence: string[];
  possibleWeaknesses: string[];
};
