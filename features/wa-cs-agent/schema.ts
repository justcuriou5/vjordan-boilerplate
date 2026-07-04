import { z } from "zod";

/**
 * Domain-Enums als Zod-Schema statt Prisma-Enum: MongoDB-Connector von
 * Prisma macht Enums umständlicher als bei Postgres, und die Werte werden
 * ohnehin nur an den Rändern (Webhook-Input, Intent-Klassifikation)
 * validiert — siehe Stack-Doku "Architektur-Muster".
 */
export const conversationStatusSchema = z.enum(["open", "handed_off", "closed"]);
export type ConversationStatus = z.infer<typeof conversationStatusSchema>;

export const intentSchema = z.enum([
  "order_status",
  "product_question",
  "return_request",
  "handoff_needed",
]);
export type Intent = z.infer<typeof intentSchema>;

/**
 * Nur die Felder aus dem WhatsApp-Cloud-API-Webhook-Payload, die wir
 * tatsächlich brauchen. Meta schickt daneben u.a. "statuses"-Events
 * (delivered/read) mit derselben Hülle aber ohne "messages" — die laufen
 * hier einfach durch `.optional()` durch und werden im Handler ignoriert,
 * statt die Validierung mit einem vollständigen Payload-Typ hart zu
 * machen (Meta erweitert die Payload-Form gelegentlich).
 */
const whatsappTextMessageSchema = z.object({
  from: z.string().min(1),
  id: z.string().min(1),
  timestamp: z.string(),
  type: z.literal("text"),
  text: z.object({ body: z.string() }),
});

const whatsappChangeValueSchema = z.object({
  messaging_product: z.literal("whatsapp"),
  metadata: z.object({ phone_number_id: z.string() }).optional(),
  messages: z.array(z.unknown()).optional(),
  statuses: z.array(z.unknown()).optional(),
});

export const whatsappWebhookPayloadSchema = z.object({
  object: z.string(),
  entry: z.array(
    z.object({
      id: z.string().optional(),
      changes: z.array(
        z.object({
          field: z.string().optional(),
          value: whatsappChangeValueSchema,
        })
      ),
    })
  ),
});

export function parseTextMessages(value: unknown): z.infer<typeof whatsappTextMessageSchema>[] {
  const parsedValue = whatsappChangeValueSchema.safeParse(value);
  if (!parsedValue.success || !parsedValue.data.messages) return [];

  const textMessages: z.infer<typeof whatsappTextMessageSchema>[] = [];
  for (const raw of parsedValue.data.messages) {
    const parsed = whatsappTextMessageSchema.safeParse(raw);
    if (parsed.success) textMessages.push(parsed.data);
  }
  return textMessages;
}

/** Input für den lokalen Mock-Endpoint (siehe app/api/webhooks/whatsapp/mock). */
export const mockIncomingMessageSchema = z.object({
  from: z.string().min(1, "Telefonnummer (from) darf nicht leer sein"),
  text: z.string().min(1, "Nachricht (text) darf nicht leer sein"),
  whatsappMessageId: z.string().optional(),
});

export type MockIncomingMessageInput = z.infer<typeof mockIncomingMessageSchema>;
