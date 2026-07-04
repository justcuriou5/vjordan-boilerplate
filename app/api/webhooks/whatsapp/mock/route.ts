import { NextResponse, type NextRequest } from "next/server";
import { processIncomingWhatsAppMessage } from "@/features/wa-cs-agent/actions";
import { mockIncomingMessageSchema } from "@/features/wa-cs-agent/schema";

/**
 * Lokaler Ersatz für den echten Meta-Webhook: keine Signatur-Prüfung,
 * einfacher Body ({from, text}) statt der verschachtelten WhatsApp-Payload.
 * Nutzt dieselbe Verarbeitungs-Pipeline wie der echte Webhook
 * (features/wa-cs-agent/actions.ts) — nur der Meta-Send-Call wird
 * übersprungen (dryRunSend), stattdessen kommt die generierte Antwort
 * direkt in der Response zurück. So lässt sich der komplette Flow
 * (Intent → Kontext → Antwort → DB) ohne WhatsApp-Sandbox-Zugang testen.
 *
 * Nicht in Produktion deployen bzw. hinter Basic-Auth/VERCEL_ENV-Check
 * absichern, falls dieses Projekt über den lokalen Test hinauswächst —
 * aktuell laut PROJEKT-BRIEF kein Ziel.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = mockIncomingMessageSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Ungültige Eingabe" },
      { status: 400 }
    );
  }

  const result = await processIncomingWhatsAppMessage({
    from: parsed.data.from,
    text: parsed.data.text,
    whatsappMessageId: parsed.data.whatsappMessageId ?? `mock-${crypto.randomUUID()}`,
    dryRunSend: true,
  });

  return NextResponse.json(result);
}
