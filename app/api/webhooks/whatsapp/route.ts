import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { processIncomingWhatsAppMessage } from "@/features/wa-cs-agent/actions";
import { parseTextMessages, whatsappWebhookPayloadSchema } from "@/features/wa-cs-agent/schema";
import { verifyWhatsAppSignature } from "@/features/wa-cs-agent/whatsapp-client";

/**
 * Verification-Handshake: Meta ruft das beim Einrichten des Webhooks im
 * App Dashboard einmalig als GET auf und erwartet den Challenge-Wert
 * unverändert als Plain-Text-Body zurück.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Verification failed", { status: 403 });
}

export async function POST(request: NextRequest) {
  // Body als Rohtext lesen — die Signatur ist über exakt diese Bytes
  // berechnet, ein JSON.parse+re-serialize würde sie ungültig machen.
  const rawBody = await request.text();

  const appSecret = env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: "WHATSAPP_APP_SECRET nicht konfiguriert" }, { status: 500 });
  }

  const signatureHeader = request.headers.get("x-hub-signature-256");
  if (!verifyWhatsAppSignature(rawBody, signatureHeader, appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = whatsappWebhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    // Unbekannte/zukünftige Payload-Form — laut Meta-Doku trotzdem mit 200
    // bestätigen, sonst deaktiviert Meta den Webhook nach wiederholten
    // Non-200-Antworten.
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Synchron verarbeitet vor der Antwort — ohne Queue-Infrastruktur der
  // pragmatische Default für dieses Testprojekt. Meta erwartet ein
  // schnelles Ack und wiederholt bei Timeout/Non-200; whatsappMessageId
  // ist @unique, ein Retry erzeugt also keine doppelte Verarbeitung.
  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      const textMessages = parseTextMessages(change.value);
      for (const message of textMessages) {
        await processIncomingWhatsAppMessage({
          from: message.from,
          whatsappMessageId: message.id,
          text: message.text.body,
          dryRunSend: false,
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}
