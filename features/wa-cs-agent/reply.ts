import { getAnthropicClient, extractText } from "@/lib/anthropic";
import type { Intent } from "./schema";

const BASE_SYSTEM_PROMPT = `Du bist der WhatsApp-Kundenservice-Assistent eines E-Commerce-Shops.
Antworte kurz (max. 3-4 Sätze), freundlich und direkt auf Deutsch, passend für eine
WhatsApp-Nachricht (kein Markdown, keine Anrede-Floskeln wie "Sehr geehrte/r").
Nutze NUR die bereitgestellten Kontext-Informationen für Fakten (Bestellstatus,
Policy) — erfinde keine Details, die dort nicht stehen.`;

const INTENT_GUIDANCE: Record<Intent, string> = {
  order_status:
    "Der Kunde fragt nach dem Status einer Bestellung. Nutze die Bestelldaten im Kontext. Falls keine Bestellung gefunden wurde, bitte höflich um die Bestellnummer.",
  product_question:
    "Der Kunde hat eine Produktfrage. Nutze die Wissensbasis im Kontext. Falls dort keine passende Antwort steht, sag ehrlich, dass du das nachschauen musst.",
  return_request:
    "Der Kunde möchte etwas zurückgeben/reklamieren. Erkläre kurz den Rückgabeprozess anhand der Wissensbasis im Kontext.",
  handoff_needed:
    "Diese Anfrage wird an einen Menschen weitergeleitet. Bestätige das kurz und freundlich, ohne die eigentliche Frage inhaltlich zu beantworten.",
};

export async function generateReply(params: {
  intent: Intent;
  customerMessage: string;
  context: string[];
}): Promise<string> {
  const client = getAnthropicClient();

  const contextBlock =
    params.context.length > 0
      ? `Kontext:\n${params.context.map((c, i) => `[${i + 1}] ${c}`).join("\n")}`
      : "Kontext: (keine passenden Informationen gefunden)";

  const response = await client.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 512,
    system: `${BASE_SYSTEM_PROMPT}\n\n${INTENT_GUIDANCE[params.intent]}`,
    messages: [
      {
        role: "user",
        content: `${contextBlock}\n\nKundennachricht: ${params.customerMessage}`,
      },
    ],
  });

  return extractText(response.content);
}
