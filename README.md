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

## PROJEKT-BRIEF

- **Ziel / Problem:** Interner Test der vjordan-boilerplate anhand einer realistischen Spec: WhatsApp-KI-Support-Agent für einen E-Commerce-Shop (Bestellstatus, Produktfragen, Rückgaben/Reklamationen, 24/7-Erreichbarkeit). Kein echter Kunde, kein Upwork-Proposal — reiner Architektur- und Belastbarkeitstest.
- **Kern-Datenmodell:** 
  - Conversation (customerPhone, channel, status: open/handed_off/closed)
  - Message (conversationId, role: user/assistant, content, whatsappMessageId, timestamp)
  - OrderLookup-Stub (orderId, customerPhone, status, items) — Mock-Daten, kein echtes Shop-Backend
  - KnowledgeChunk (für RAG: Rückgabe-Policy, FAQ, Versandzeiten)
- **Genutzte Layer:** Anthropic API (Claude, Structured Outputs für Intent-Klassifikation), Prisma/MongoDB (Conversation-Historie), Upstash Redis (Rate-Limit pro Telefonnummer). Kein Clerk (kein Nutzer-Login — Kunden schreiben nur über WhatsApp). Kein Brevo. Cron optional für Handoff-Timeout (z.B. "seit 24h keine Antwort → Ticket schließen").
- **Was explizit NICHT gebraucht wird:** Clerk/Auth komplett raus, Brevo komplett raus, keine UI/Dashboard-Routen (in dieser Phase nur Webhook + Worker-Logik, kein Frontend).
- **Deploy-Ziel:** lokal/Vercel-Preview reicht für den Test, keine eigene Domain nötig. Projektname intern: `wa-cs-agent`.
- **Bekannte Risiken / offene Fragen:** 
  - WhatsApp Business API Sandbox/Test-Nummer noch nicht eingerichtet — Claude Code soll die Integration gegen die offizielle WhatsApp Cloud API bauen, aber mit einem lokalen Mock-Webhook testbar machen, falls keine Sandbox verfügbar ist.
  - RAG-Pipeline (pgvector) ist im Boilerplate noch nicht vorgesehen (Boilerplate nutzt MongoDB) — Claude Code soll entscheiden: einfache Keyword/Embedding-Suche direkt in MongoDB (z.B. via Atlas Vector Search) statt Supabase/pgvector einführen, um den Stack nicht unnötig zu erweitern.
  - Ziel ist NICHT Produktionsreife, sondern ehrliches Stresstesten der Boilerplate-Architektur.

---

## Stand (05.07.2026)

Branch: **`wa-cs-agent`** (nicht `main` — `main` bleibt das saubere,
wiederverwendbare Template ohne projekt-spezifischen Code).

**Fertig:**
- Cleanup: Clerk + Brevo komplett raus, `proxy.ts` auf reines IP-Rate-
  Limit-Gate reduziert (kein Auth-Gate, siehe PROJEKT-BRIEF).
- `npm install` → `.env.local` (Platzhalter-Werte) → `npx prisma generate`
  → `npm run typecheck` → `npm run build` → `npm run lint` — alle grün.
- Feature unter `features/wa-cs-agent/`: Prisma-Modelle (Conversation,
  Message, OrderLookup, KnowledgeChunk), WhatsApp-Cloud-API-Webhook mit
  HMAC-Signaturprüfung (`app/api/webhooks/whatsapp/route.ts`),
  Intent-Klassifikation via Anthropic Tool-Use (order_status /
  product_question / return_request / handoff_needed), Antwort-
  Generierung + Versand, lokaler Mock-Modus
  (`app/api/webhooks/whatsapp/mock/route.ts` + `npm run mock:message`).
- Playwright-E2E-Test (`tests/e2e/whatsapp-webhook.spec.ts`) gegen den
  echten Webhook-Handler (berechnet die HMAC-Signatur selbst, kein
  separater Mock-Test nötig). Läuft aktuell bis zur MongoDB-Verbindung
  und scheitert dort nur am Platzhalter-`DATABASE_URL` — erwartet, siehe
  unten.
- Entscheidung RAG: **Text-/Keyword-Suche** gegen `KnowledgeChunk` statt
  Atlas Vector Search — kein bestätigter Vector-Search-Index/Cluster-Tier
  vorhanden, Text-Suche läuft ohne zusätzliches Atlas-Setup (siehe
  `features/wa-cs-agent/knowledge.ts`).
- Entscheidung WhatsApp: kein echter Sandbox-Zugang vorhanden — echter
  Cloud-API-Handler-Code gebaut, aber nur über Mock-Modus getestet.

**Noch offen — Reihenfolge für morgen:**
1. Echte Werte in `.env.local` eintragen (Platzhalter aktuell drin):
   - `DATABASE_URL` — echter MongoDB Atlas Connection String (M0 reicht,
     kein Vector-Search-Tier nötig für die aktuelle Text-Suche-Variante).
   - `ANTHROPIC_API_KEY` — echter Key.
   - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — echte
     Upstash-Redis-Instanz (Free-Tier reicht).
   - `WHATSAPP_*` können vorerst Platzhalter bleiben (Mock-Modus deckt
     den Flow ab; nur für echten Meta-Sandbox-Test später nötig).
2. `npx prisma db push` (Collections/Indizes anlegen).
3. `npm run db:seed` (Beispiel-Bestellungen + Wissensbasis).
4. `npm run dev`, dann `npm run mock:message "+491701234567" "Wo ist meine Bestellung 12345?"`
   zum manuellen Durchspielen.
5. `npm run test:e2e` — sollte jetzt vollständig durchlaufen (Signatur,
   Intent-Klassifikation, Antwort, DB-Persistenz).

---

## Stack

Next.js (App Router) · TypeScript · Server Actions + Zod · Prisma auf
MongoDB Atlas · Anthropic API (Sonnet/Haiku, Structured Outputs über
Tool-Use) · Upstash Redis (Rate-Limit) · Vercel Cron · Tailwind +
shadcn/Radix · Playwright · Vercel + Cloudflare-DNS.
Kein Clerk, kein Brevo (siehe "Stand" oben — für dieses Projekt entfernt).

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
