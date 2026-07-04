import { PrismaClient } from "@prisma/client";

/**
 * Next.js Dev-Server lädt Module bei jedem Save neu. Ohne globalThis-Cache
 * würde das bei jedem Hot-Reload einen neuen PrismaClient (= neue MongoDB-
 * Verbindung) erzeugen, bis der Connection-Pool des Clusters voll ist.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
