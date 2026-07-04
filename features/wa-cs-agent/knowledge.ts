import { prisma } from "@/lib/prisma";

const STOPWORDS = new Set([
  "der", "die", "das", "und", "oder", "ist", "ich", "du", "wie", "was",
  "wann", "wo", "kann", "meine", "mein", "für", "mit", "von", "bei", "ein",
  "eine", "einen", "auf", "im", "in", "zu", "es", "sie", "wir",
]);

function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((word) => word.length > 2 && !STOPWORDS.has(word))
    )
  );
}

/**
 * Einfache Keyword-Suche statt Atlas Vector Search — Entscheidung laut
 * PROJEKT-BRIEF: kein bestätigter Vector-Search-Index/Cluster-Tier
 * vorhanden, und diese Variante läuft ohne jedes zusätzliche Atlas-Setup
 * (auch auf einem kostenlosen M0-Cluster), im Gegensatz zu `$text`, das
 * erst einen manuell angelegten Text-Index braucht.
 *
 * Kein natives MongoDB-Ranking nötig für die paar Dutzend KnowledgeChunks,
 * die hier realistisch anfallen — Scoring (Anzahl treffender Keywords)
 * passiert bewusst in der Anwendung statt in einer Aggregation-Pipeline.
 */
export async function searchKnowledge(query: string, limit = 3): Promise<string[]> {
  const keywords = extractKeywords(query);
  if (keywords.length === 0) return [];

  const candidates = await prisma.knowledgeChunk.findMany({
    where: {
      OR: keywords.map((keyword) => ({
        content: { contains: keyword, mode: "insensitive" as const },
      })),
    },
    take: 50,
  });

  const scored = candidates
    .map((chunk) => {
      const lowerContent = chunk.content.toLowerCase();
      const score = keywords.reduce(
        (count, keyword) => count + (lowerContent.includes(keyword) ? 1 : 0),
        0
      );
      return { chunk, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ chunk }) => chunk.content);
}
