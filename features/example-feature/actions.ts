"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { createExampleSchema, type CreateExampleInput } from "./schema";

/**
 * Feature-Modul-Muster (siehe Stack-Doku "Architektur-Muster"):
 * Datenoperationen als serverseitige Funktionen statt selbstgebauter
 * API-Routen. Jedes Feature bekommt einen eigenen Ordner unter
 * features/<name>/ mit actions.ts (dieser Datei), schema.ts (Zod) und
 * ggf. types.ts. Kein zentrales api/-Verzeichnis für CRUD-Kram — das
 * bläht sich sonst zur unübersichtlichen Route-Sammlung auf.
 *
 * Rückgabetyp ist bewusst ein diskriminiertes Union-Ergebnis statt eines
 * geworfenen Fehlers: Server-Action-Fehler landen sonst als generisches
 * "An error occurred" im Client, ohne dass die eigentliche Zod-Meldung
 * ankommt.
 */
type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export async function createExample(
  input: CreateExampleInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createExampleSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" };
  }

  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Nicht angemeldet" };
  }

  const record = await prisma.exampleRecord.create({
    data: { clerkUserId: userId },
  });

  return { success: true, data: { id: record.id } };
}
