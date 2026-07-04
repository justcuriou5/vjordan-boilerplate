import { NextResponse, type NextRequest } from "next/server";
import { perIpRateLimit, safeLimit } from "@/lib/rate-limit";

/**
 * Next 16 nennt middleware.ts → proxy.ts um (Konvention, kein optionales
 * Rename).
 *
 * Kein Auth-Gate: es gibt keine Login-Oberfläche in diesem Projekt, Kunden
 * schreiben ausschließlich über WhatsApp, Meta ruft den Webhook direkt an.
 * Deshalb bewusst nur eine einzige, blunte Schicht hier: ein IP-basiertes
 * Rate-Limit-Gate gegen groben Missbrauch/Scraping auf allen /api-Routen.
 *
 * Das eigentliche kostenrelevante Rate-Limit — pro WhatsApp-Telefonnummer,
 * um zu verhindern dass eine einzelne Nummer den Anthropic-Kostendeckel
 * sprengt — kann NICHT hier sitzen: die Telefonnummer steckt im JSON-Body
 * des Webhook-Payloads, und der Request-Body lässt sich in Edge-Proxy und
 * Route-Handler nicht zweimal lesen. Das passiert daher im Handler selbst
 * (app/api/webhooks/whatsapp/route.ts), nachdem der Payload geparst ist.
 *
 * /api/cron/* ist ausgenommen: die Cron-Routen authentifizieren sich selbst
 * über CRON_SECRET und werden von Vercel-Infrastruktur aufgerufen, nicht
 * von potenziell missbräuchlichen Clients.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/api") || pathname.startsWith("/api/cron")) {
    return NextResponse.next();
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const { success } = await safeLimit(perIpRateLimit, ip);
  if (!success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
