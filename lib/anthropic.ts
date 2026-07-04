import Anthropic from "@anthropic-ai/sdk";

/**
 * Bewusst eine Funktion, kein Modul-Level-Singleton.
 * Grund: Next.js baut `route.ts`-Dateien beim `next build` einmal durch
 * (Static Analysis), und falls ANTHROPIC_API_KEY zu dem Zeitpunkt fehlt
 * (z.B. CI ohne Secrets), wirft ein Modul-Level `new Anthropic()` den
 * Build sofort um. Instanziierung erst beim tatsächlichen Aufruf (innerhalb
 * des Handlers) umgeht das.
 */
export function getAnthropicClient() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

/**
 * Extrahiert Text aus einer Anthropic-Response robust.
 * NICHT `response.content[0].text` annehmen — bei Tool-Use-Antworten oder
 * mehrteiligem Content ist Index 0 nicht garantiert der Text-Block.
 */
export function extractText(content: Anthropic.Messages.ContentBlock[]): string {
  return content
    .filter((block): block is Anthropic.Messages.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

/**
 * Erzwingt schema-valides JSON über Tool-Use statt freiem Text-Parsing:
 * ein einzelnes Tool mit `input_schema` + `tool_choice` zwingt das Modell,
 * ausschließlich mit passendem JSON zu antworten. Zuverlässiger als
 * "antworte NUR mit JSON" im Prompt und dann hoffen.
 *
 * Modellwahl: siehe apps.vjordan.dev-Stack-Doku — Sonnet für
 * qualitätskritische Aufgaben, Haiku wo günstiger reicht. Aktuelle
 * Modell-Strings vor Produktiveinsatz in der Anthropic-Doku prüfen,
 * die ändern sich schneller als dieses Boilerplate.
 */
export async function getStructuredOutput<T>(params: {
  model: string;
  system: string;
  userMessage: string;
  toolName: string;
  description: string;
  inputSchema: Anthropic.Messages.Tool.InputSchema;
  maxTokens?: number;
}): Promise<T> {
  const client = getAnthropicClient();

  const response = await client.messages.create({
    model: params.model,
    max_tokens: params.maxTokens ?? 2048,
    system: params.system,
    messages: [{ role: "user", content: params.userMessage }],
    tools: [
      {
        name: params.toolName,
        description: params.description,
        input_schema: params.inputSchema,
      },
    ],
    tool_choice: { type: "tool", name: params.toolName },
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.Messages.ToolUseBlock => block.type === "tool_use"
  );

  if (!toolUse) {
    throw new Error("Anthropic-Response enthielt keinen tool_use-Block");
  }

  return toolUse.input as T;
}
