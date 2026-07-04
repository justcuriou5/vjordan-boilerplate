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

  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_SECRET_KEY: z.string().min(1).optional(),

  ANTHROPIC_API_KEY: z.string().min(1).optional(),

  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

  BREVO_API_KEY: z.string().min(1).optional(),
  BREVO_SENDER_EMAIL: z.string().email().optional(),
  BREVO_SENDER_NAME: z.string().optional(),

  CRON_SECRET: z.string().min(1).optional(),

  BASIC_AUTH_USER: z.string().optional(),
  BASIC_AUTH_PASSWORD: z.string().optional(),

  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
});

// Optional statt required für alle Nicht-DB-Variablen, weil beim
// "alles drin, unbenutztes später raus"-Ansatz nicht jedes Projekt
// jeden Layer nutzt. Wer Clerk aktiv nutzt, sollte das in seinem eigenen
// Feature-Modul hart prüfen (siehe features/example-feature).
export const env = envSchema.parse(process.env);
