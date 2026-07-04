import { z } from "zod";

/**
 * Zod validiert eingehende Daten, bevor etwas damit passiert — der
 * explizite Ersatz für ein "Formular-Plugin" (siehe Stack-Doku). Schema
 * hier definieren, in actions.ts importieren, NICHT in der Action selbst
 * ad-hoc validieren.
 */
export const createExampleSchema = z.object({
  title: z.string().min(1, "Titel darf nicht leer sein").max(200),
  note: z.string().max(2000).optional(),
});

export type CreateExampleInput = z.infer<typeof createExampleSchema>;
