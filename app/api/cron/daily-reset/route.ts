import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Beispiel: nächtlicher Demo-Reset o.ä. Aufruf über vercel.json (siehe dort)
 * mit Secret im Authorization-Header — Vercel Cron setzt das automatisch,
 * wenn CRON_SECRET als Env-Var gesetzt ist.
 *
 * Idempotenz ist Pflicht, nicht Nice-to-have: Vercel Cron garantiert
 * "mindestens einmal", nicht "genau einmal". Diese Route muss beliebig
 * oft hintereinander aufgerufen werden können, ohne doppelte Daten zu
 * erzeugen — daher hier ein upsert-artiges Muster statt eines reinen
 * create/insert.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Beispiel-Arbeit hier rein. Platzhalter zeigt nur die Struktur.
  const result = await prisma.exampleRecord.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });

  return NextResponse.json({ ok: true, deleted: result.count });
}
