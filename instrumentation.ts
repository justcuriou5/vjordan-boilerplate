/**
 * Next.js ruft `register()` einmal beim Server-Start auf (Node-Runtime).
 * Das ist der einzige Ort, an dem `lib/env.ts` tatsächlich importiert wird —
 * ohne diese Datei validiert env.ts nie etwas, es liegt nur ungenutzt im
 * Repo rum und jeder Tippfehler in einer ENV-Variable fällt erst tief in
 * einer Route auf, als undefined-Crash statt als klare Startup-Fehlermeldung.
 *
 * Guard auf NEXT_RUNTIME === "nodejs" ist nötig, weil `register()` auch für
 * die Edge-Runtime aufgerufen wird (z.B. wenn proxy.ts auf Edge läuft) —
 * dort gibt es kein volles process.env aus .env.local und der Import würde
 * unnötig fehlschlagen.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./lib/env");
  }
}
