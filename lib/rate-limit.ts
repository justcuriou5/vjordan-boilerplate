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
 * Beispiel-Nutzung in einer Route/Server Action:
 *
 *   const ip = headers().get("x-forwarded-for") ?? "unknown";
 *   const { success } = await perIpRateLimit.limit(ip);
 *   if (!success) return Response.json({ error: "Rate limit" }, { status: 429 });
 *
 *   const { success: globalOk } = await dailyGlobalCeiling.limit("global");
 *   if (!globalOk) return Response.json({ error: "Tageslimit erreicht" }, { status: 429 });
 */
