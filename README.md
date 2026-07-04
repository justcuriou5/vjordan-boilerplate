# [PROJEKTNAME]

> ⚠️ Dieses README ist ein Gerüst, kein fertiges Dokument. Der Abschnitt
> **PROJEKT-BRIEF** unten wird beim Planning/Brainstorming für dieses
> konkrete Projekt ausgefüllt — vor dem ersten `claude` -Aufruf.

---

## FÜR CLAUDE CODE

Lies zuerst den PROJEKT-BRIEF unten, dann:

1. **Cleanup zuerst.** Dieses Boilerplate enthält den vollen Stack
   (Clerk, Brevo, Upstash-Rate-Limit, Anthropic-KI-Layer, Vercel-Cron).
   Nicht jedes Projekt braucht alles. Entferne anhand des Projekt-Briefs
   die ungenutzten Layer komplett:
   - Nicht genutzt → Package aus `package.json`, zugehöriger Ordner unter
     `lib/`, ENV-Variablen aus `.env.example`, Import in `proxy.ts`
     bzw. `app/layout.tsx`.
   - Beispiel: kein Auth nötig → `@clerk/nextjs` raus, `proxy.ts` auf
     reinen Basic-Auth-Gate reduzieren (oder ganz entfernen), Clerk-ENV-
     Vars raus, `sign-in`/`sign-up`-Routen löschen.
2. **Danach erst** `npm install`, `.env.local` aus `.env.example` befüllen,
   `npx prisma generate`, `npm run typecheck`, `npm run build` — in dieser
   Reihenfolge. Baue nicht weiter, wenn einer dieser Schritte rot ist.
3. **Architektur-Fallen, die nicht kaputtgemacht werden sollen:**
   - `lib/anthropic.ts`: Client wird IM Handler instanziiert, nicht auf
     Modul-Ebene (sonst crasht `next build` ohne Key beim Import).
   - `lib/anthropic.ts` / `extractText`: Content-Blöcke nach
     `type === "text"` filtern, nie `content[0]` annehmen.
   - `lib/timezone.ts`: DST-Umrechnung läuft pro Datum, nicht als fixer
     Offset — nicht durch eine feste `+1h`/`+2h`-Konstante ersetzen.
   - `app/api/cron/*/route.ts`: muss idempotent bleiben. Vercel Cron
     garantiert "mindestens einmal", nicht "genau einmal".
   - Datei heißt `proxy.ts`, nicht `middleware.ts` (Next-16-Konvention).
4. Feature-Code kommt unter `features/<name>/` nach dem Muster in
   `features/example-feature/` (schema.ts + actions.ts). Kein wachsendes
   zentrales `api/`-Verzeichnis für CRUD.

---

## PROJEKT-BRIEF

*[Wird aus dem Planning-Chat hier eingefügt, bevor Claude Code startet.]*

- **Ziel / Problem:**
- **Kern-Datenmodell:**
- **Genutzte Layer** (Clerk? Brevo? KI? Cron?):
- **Was explizit NICHT gebraucht wird:**
- **Deploy-Ziel** (Domain, Vercel-Projektname):
- **Bekannte Risiken / offene Fragen:**

---

## Stack

Next.js (App Router) · TypeScript · Server Actions + Zod · Prisma auf
MongoDB Atlas · Clerk · Anthropic API (Sonnet/Haiku, Structured Outputs
über Tool-Use) · Upstash Redis (Rate-Limit) · Brevo (Mail) · Vercel Cron ·
Tailwind + shadcn/Radix · Playwright · Vercel + Cloudflare-DNS.

Details und Begründung pro Layer: siehe `apps.vjordan.dev` Tech-Stack-Doku.

## Setup

```bash
npm install
cp .env.example .env.local   # Werte eintragen
npx prisma generate
npx prisma db push
npm run dev
```

## Vor jedem Deploy

- `npm run typecheck`
- `npm run build`
- Cloudflare-DNS-Eintrag für Vercel-Subdomain: **grau (DNS only)**, nicht
  orange (Proxy) — Proxy-Toggle nur bei A/AAAA/CNAME sichtbar, nicht bei
  MX/TXT.
- `CRON_SECRET` in Vercel Environment Variables gesetzt, falls Cron genutzt
  wird.
