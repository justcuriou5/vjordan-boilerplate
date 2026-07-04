import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();

/**
 * Bremst Anfragen VOR dem teuren KI-Call. Zwei Schichten, die zusammen
 * den Kostenschutz bilden (siehe Stack-Doku "Kosten- & Missbrauchsschutz"):
 * 1. Dieser Rate-Limiter (technische Bremse pro IP)
 * 2. Das harte Ausgabenlimit im Anthropic-Workspace (Geld-Deckel als
 *    letztes Netz, wird NICHT im Code konfiguriert, sondern im
 *    Anthropic Console Dashboard)
 */
export const perIpRateLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "60 s"),
  prefix: "ratelimit:ip",
});

export const dailyGlobalCeiling = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(500, "1 d"),
  prefix: "ratelimit:global-daily",
});

/**
 * Zusätzlich zum groben IP-Gate in proxy.ts: Rate-Limit pro WhatsApp-
 * Telefonnummer, die eigentlich kostenrelevante Bremse. Meta-Webhook-
 * Requests kommen alle von denselben paar Meta-IPs — ein IP-Limit allein
 * würde entweder alle Kunden gemeinsam drosseln oder (bei großzügigem
 * Limit) eine einzelne spammende Nummer nicht stoppen. Deshalb hier ein
 * eigener Limiter, geschlüsselt auf die Absendernummer aus dem geparsten
 * Payload — siehe features/wa-cs-agent/actions.ts.
 */
export const perPhoneNumberRateLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "60 s"),
  prefix: "ratelimit:phone",
});

/**
 * FAIL-OPEN, nicht fail-closed. Wichtiger Unterschied zu Auth (proxy.ts):
 * wenn Upstash mal einen Hänger hat (Free-Tier, kommt vor), soll die App
 * einfach OHNE Rate-Limit weiterlaufen — nicht mit 500 crashen. Ein
 * kurzzeitig fehlendes Rate-Limit kostet im schlimmsten Fall etwas Geld
 * (das Anthropic-Ausgabenlimit fängt das als zweite Schicht ohnehin ab).
 * Ein crashender Request wegen eines Redis-Hängers kostet dir dagegen die
 * ganze App für alle Nutzer gleichzeitig — das ist der schlechtere Trade.
 *
 * Direkt `perIpRateLimit.limit(...)` aufzurufen ohne diesen Wrapper ist
 * daher ein Bug, kein Stil-Detail — bitte immer über `safeLimit` gehen.
 */
export async function safeLimit(
  limiter: Ratelimit,
  identifier: string
): Promise<{ success: boolean; failedOpen: boolean }> {
  try {
    const { success } = await limiter.limit(identifier);
    return { success, failedOpen: false };
  } catch (error) {
    console.error("[rate-limit] Upstash nicht erreichbar, fail-open:", error);
    return { success: true, failedOpen: true };
  }
}

/**
 * Beispiel-Nutzung in einer Route/Server Action/proxy.ts:
 *
 *   const ip = headers().get("x-forwarded-for") ?? "unknown";
 *   const { success } = await safeLimit(perIpRateLimit, ip);
 *   if (!success) return Response.json({ error: "Rate limit" }, { status: 429 });
 *
 *   const { success: globalOk } = await safeLimit(dailyGlobalCeiling, "global");
 *   if (!globalOk) return Response.json({ error: "Tageslimit erreicht" }, { status: 429 });
 */
