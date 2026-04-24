import { z } from "zod";

export const uploadResponseSchema = z.object({
  paperId: z.string(),
  status: z.string(),
});

export const createHighlightSchema = z.object({
  blockId: z.string().optional(),
  blockIndex: z.number().int().nonnegative().optional(),
  startOffset: z.number().int().nonnegative().optional(),
  endOffset: z.number().int().positive().optional(),
  quoteText: z.string().min(1),
  color: z.string().min(4),
  noteSummary: z.string().max(2000).optional(),
  userQuestion: z.string().max(2000).optional(),
  invokeAi: z.boolean().optional(),
  type: z.enum(["text", "area"]).optional(),
  position: z
    .object({
      boundingRect: z.object({
        x1: z.number(),
        y1: z.number(),
        x2: z.number(),
        y2: z.number(),
        width: z.number(),
        height: z.number(),
        pageNumber: z.number(),
      }),
      rects: z.array(
        z.object({
          x1: z.number(),
          y1: z.number(),
          x2: z.number(),
          y2: z.number(),
          width: z.number(),
          height: z.number(),
          pageNumber: z.number(),
        }),
      ),
      usePdfCoordinates: z.boolean().optional(),
    })
    .optional(),
});

export const threadMessageSchema = z.object({
  content: z.string().min(1),
  useSearch: z.boolean().optional().default(true),
});

export const createThreadSchema = z.object({
  title: z.string().min(1).max(120),
  type: z.enum(["GENERAL"]),
});

export const patchThreadSchema = z.object({
  isCollapsed: z.boolean().optional(),
  saved: z.boolean().optional(),
  archived: z.boolean().optional(),
  title: z.string().min(1).max(120).optional(),
});

export const patchHighlightSchema = z.object({
  color: z.string().min(4).optional(),
  noteSummary: z.string().max(2000).optional(),
});
