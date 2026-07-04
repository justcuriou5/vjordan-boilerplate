import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { test, expect } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * next dev lädt .env.local automatisch für den Server-Prozess, aber der
 * Playwright-Testprozess läuft separat davon — weder WHATSAPP_APP_SECRET
 * (für die Signatur) noch DATABASE_URL (für den Prisma-Client hier im
 * Test, der die Persistenz verifiziert) sind darin automatisch gesetzt.
 * Bewusst ein simpler Parser statt einer dotenv-Abhängigkeit — einziger
 * Anwendungsfall ist genau diese eine Datei.
 */
function loadEnvLocal(): Record<string, string> {
  const filePath = path.resolve(__dirname, "../../.env.local");
  const content = readFileSync(filePath, "utf8");
  const values: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    const key = match?.[1];
    const rawValue = match?.[2];
    if (!key || rawValue === undefined) continue;
    values[key] = rawValue.trim().replace(/^"(.*)"$/, "$1");
  }
  return values;
}

const env = loadEnvLocal();
for (const [key, value] of Object.entries(env)) {
  process.env[key] ??= value;
}
const appSecret = env.WHATSAPP_APP_SECRET;

function signPayload(rawBody: string, secret: string): string {
  return "sha256=" + createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

test.describe("WhatsApp Webhook — Happy Path", () => {
  test("eingehende Nachricht → Intent erkannt → Antwort generiert → Message in DB persistiert", async ({
    request,
  }) => {
    test.skip(!appSecret, "WHATSAPP_APP_SECRET fehlt in .env.local");

    const prisma = new PrismaClient();
    const whatsappMessageId = `wamid.e2e-${Date.now()}`;
    const customerPhone = "+491701110000";
    const customerMessage = "Wo ist meine Bestellung 12345?";

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "entry-e2e",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: env.WHATSAPP_PHONE_NUMBER_ID },
                messages: [
                  {
                    from: customerPhone,
                    id: whatsappMessageId,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: "text",
                    text: { body: customerMessage },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const rawBody = JSON.stringify(payload);
    const signature = signPayload(rawBody, appSecret!);

    try {
      const response = await request.post("/api/webhooks/whatsapp", {
        data: rawBody,
        headers: {
          "Content-Type": "application/json",
          "x-hub-signature-256": signature,
        },
      });

      expect(response.ok()).toBe(true);
      expect(await response.json()).toEqual({ ok: true });

      const userMessage = await prisma.message.findUnique({
        where: { whatsappMessageId },
      });
      expect(userMessage).not.toBeNull();
      expect(userMessage?.role).toBe("user");
      expect(userMessage?.content).toBe(customerMessage);

      const conversation = await prisma.conversation.findUnique({
        where: { customerPhone },
      });
      expect(conversation).not.toBeNull();

      const assistantMessage = await prisma.message.findFirst({
        where: { conversationId: conversation!.id, role: "assistant" },
        orderBy: { timestamp: "desc" },
      });
      expect(assistantMessage).not.toBeNull();
      expect(assistantMessage?.content.length).toBeGreaterThan(0);
      expect(assistantMessage?.intent).toBeTruthy();
    } finally {
      const conversation = await prisma.conversation.findUnique({ where: { customerPhone } });
      if (conversation) {
        await prisma.message.deleteMany({ where: { conversationId: conversation.id } });
        await prisma.conversation.delete({ where: { customerPhone } });
      }
      await prisma.$disconnect();
    }
  });
});
