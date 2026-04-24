import { prisma } from "@/lib/db/prisma";

export async function updateHighlight(highlightId: string, data: { color?: string; noteSummary?: string }) {
  return prisma.highlight.update({
    where: { id: highlightId },
    data,
  });
}
