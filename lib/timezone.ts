/**
 * Der Grund, warum Termine nicht um eine Stunde verrutschen: Vercel Cron
 * läuft in UTC. Sobald ein Nutzer-Termin oder eine Erinnerungsmail sich auf
 * eine feste lokale Uhrzeit bezieht ("09:00 Wien"), muss die Umrechnung
 * pro Datum neu passieren — nicht einmal fix mit +1h/+2h, weil sich das
 * an der Sommerzeit-Umstellung sonst um eine Stunde verschiebt.
 *
 * Nutzt Intl.DateTimeFormat statt einer zusätzlichen Library (date-fns-tz),
 * weil das für den einzigen Anwendungsfall hier (ein Zeitzonen-Offset an
 * einem Datum ermitteln) ohne weitere Dependency reicht.
 */
export function getViennaOffsetMinutes(dateUtc: Date): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Vienna",
    timeZoneName: "shortOffset",
  });
  const parts = formatter.formatToParts(dateUtc);
  const offsetPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const match = offsetPart.match(/GMT([+-]\d+)/);
  const hours = match?.[1] ? parseInt(match[1], 10) : 1;
  return hours * 60;
}

/**
 * Wandelt eine lokale Wien-Uhrzeit (an einem gegebenen Kalendertag) in den
 * korrekten UTC-Zeitpunkt um — Sommerzeit-sicher, weil der Offset für genau
 * dieses Datum ermittelt wird statt fix angenommen.
 */
export function viennaLocalToUtc(
  year: number,
  month: number, // 1-12
  day: number,
  hour: number,
  minute: number
): Date {
  const naiveUtc = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const offsetMinutes = getViennaOffsetMinutes(naiveUtc);
  return new Date(naiveUtc.getTime() - offsetMinutes * 60_000);
}
