import { z } from "zod";

/**
 * Validiert process.env einmal beim Start. Fehlt eine Pflicht-Variable,
 * crasht der Server sofort mit einer lesbaren Fehlermeldung statt später
 * mit "Cannot read properties of undefined" irgendwo tief in einer Route.
 *
 * Neue ENV-Variable im Projekt? Hier eintragen, sonst meckert TypeScript
 * beim Zugriff auf `env.DEINE_VAR` nicht mit — das ist Absicht.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),

  ANTHROPIC_API_KEY: z.string().min(1).optional(),

  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

  // WhatsApp Cloud API (Meta Graph API)
  WHATSAPP_ACCESS_TOKEN: z.string().min(1).optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(1).optional(),
  WHATSAPP_APP_SECRET: z.string().min(1).optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1).optional(),
  WHATSAPP_GRAPH_API_VERSION: z.string().default("v21.0"),

  CRON_SECRET: z.string().min(1).optional(),

  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

// Optional statt required für alle Nicht-DB-Variablen, weil beim
// "alles drin, unbenutztes später raus"-Ansatz nicht jedes Projekt
// jeden Layer nutzt. Wer den WhatsApp-Webhook aktiv nutzt, sollte das in
// seinem eigenen Feature-Modul hart prüfen (siehe features/wa-cs-agent).
export const env = envSchema.parse(process.env);
