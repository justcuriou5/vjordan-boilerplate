import { getStructuredOutput } from "@/lib/anthropic";
import { intentSchema, type Intent } from "./schema";

interface ClassifiedIntent {
  intent: Intent;
  /** Vom Modell erkannte Bestellnummer, falls im Text erwähnt — sonst null. */
  extractedOrderId: string | null;
}

const CLASSIFY_SYSTEM_PROMPT = `Du bist die Intent-Klassifikation für den WhatsApp-Kundenservice eines
E-Commerce-Shops. Ordne die Kundennachricht GENAU einer Kategorie zu:

- order_status: Frage zum Status/Versand/Lieferung einer bestehenden Bestellung.
- product_question: Frage zu einem Produkt (Verfügbarkeit, Eigenschaften, Größe, Material o.ä.), noch keine Bestellung betroffen.
- return_request: Kunde möchte etwas zurückgeben, umtauschen oder reklamieren.
- handoff_needed: Alles andere — Beschwerde, aggressive/verwirrte Nachricht, Anfrage außerhalb des Supportbereichs, oder wenn keine der anderen Kategorien eindeutig passt.

Extrahiere zusätzlich eine Bestellnummer, falls die Nachricht eine erwähnt (z.B. "Bestellung #12345", "Order 12345"). Sonst null.`;

export async function classifyIntent(customerMessage: string): Promise<ClassifiedIntent> {
  const result = await getStructuredOutput<{ intent: string; extractedOrderId: string | null }>({
    model: "claude-haiku-4-5-20251001",
    system: CLASSIFY_SYSTEM_PROMPT,
    userMessage: customerMessage,
    toolName: "classify_customer_message",
    description: "Klassifiziert eine WhatsApp-Kundennachricht in eine Support-Kategorie.",
    inputSchema: {
      type: "object",
      properties: {
        intent: {
          type: "string",
          enum: intentSchema.options as unknown as string[],
        },
        extractedOrderId: {
          type: ["string", "null"],
          description: "Erwähnte Bestellnummer, sonst null.",
        },
      },
      required: ["intent", "extractedOrderId"],
    },
    maxTokens: 256,
  });

  const parsedIntent = intentSchema.safeParse(result.intent);

  return {
    intent: parsedIntent.success ? parsedIntent.data : "handoff_needed",
    extractedOrderId: result.extractedOrderId ?? null,
  };
}
