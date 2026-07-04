import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Meta signiert den rohen Request-Body (vor jedem JSON.parse) mit dem
 * App Secret als HMAC-SHA256-Key. Deshalb muss der Handler den Body als
 * Text lesen und GENAU diesen String hier reinreichen — nicht das re-
 * serialisierte JSON-Objekt, dessen Bytes nicht mehr exakt übereinstimmen
 * müssen (Key-Reihenfolge, Whitespace).
 */
export function verifyWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;

  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const provided = signatureHeader.slice("sha256=".length);

  const expectedBuf = Buffer.from(expected, "hex");
  const providedBuf = Buffer.from(provided, "hex");
  if (expectedBuf.length !== providedBuf.length) return false;

  return timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Sendet eine Text-Nachricht über die WhatsApp Cloud API. Bewusst kein
 * Modul-Level-Client (gleicher Grund wie lib/anthropic.ts): der Access
 * Token wird erst beim tatsächlichen Aufruf gelesen, damit ein fehlender
 * Key nicht `next build` umwirft.
 */
export async function sendWhatsAppTextMessage(params: {
  to: string;
  body: string;
}): Promise<void> {
  const accessToken = env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const apiVersion = env.WHATSAPP_GRAPH_API_VERSION;

  if (!accessToken || !phoneNumberId) {
    throw new Error("WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID nicht konfiguriert");
  }

  const response = await fetch(
    `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.to,
        type: "text",
        text: { body: params.body },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`WhatsApp Send-Message fehlgeschlagen (${response.status}): ${errorBody}`);
  }
}
