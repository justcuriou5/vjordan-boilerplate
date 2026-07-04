import { prisma } from "@/lib/prisma";
import { perPhoneNumberRateLimit, safeLimit } from "@/lib/rate-limit";
import { classifyIntent } from "./intent";
import { searchKnowledge } from "./knowledge";
import { generateReply } from "./reply";
import type { Intent } from "./schema";
import { sendWhatsAppTextMessage } from "./whatsapp-client";

/**
 * Kein "use server" hier: das Muster in features/example-feature/actions.ts
 * ist für Server Actions gedacht, die aus Client-Components aufgerufen
 * werden (Next serialisiert Args/Return dafür). Dieser Ordner wird
 * ausschließlich aus Route-Handlern (Webhook, Mock-Endpoint) aufgerufen —
 * beides läuft bereits serverseitig, "use server" wäre hier nur unnötige
 * Serialisierungs-Einschränkung ohne Nutzen.
 */

interface ProcessIncomingMessageParams {
  from: string;
  whatsappMessageId: string;
  text: string;
  /** true im Mock-Modus: überspringt den echten Meta-Send-Call. */
  dryRunSend: boolean;
}

interface ProcessIncomingMessageResult {
  conversationId: string;
  intent: string;
  reply: string;
  skippedDuplicate: boolean;
  skippedRateLimit: boolean;
}

async function getOrCreateConversation(customerPhone: string) {
  return prisma.conversation.upsert({
    where: { customerPhone },
    update: {},
    create: { customerPhone },
  });
}

async function buildContextForIntent(params: {
  intent: Intent;
  extractedOrderId: string | null;
  customerPhone: string;
  customerMessage: string;
}): Promise<string[]> {
  if (params.intent === "handoff_needed") return [];

  if (params.intent === "order_status") {
    const order = params.extractedOrderId
      ? await prisma.orderLookup.findUnique({ where: { orderId: params.extractedOrderId } })
      : await prisma.orderLookup.findFirst({
          where: { customerPhone: params.customerPhone },
          orderBy: { createdAt: "desc" },
        });

    if (!order) return [];
    return [
      `Bestellung ${order.orderId}: Status "${order.status}". Artikel: ${JSON.stringify(order.items)}.`,
    ];
  }

  // product_question, return_request
  return searchKnowledge(params.customerMessage);
}

export async function processIncomingWhatsAppMessage(
  params: ProcessIncomingMessageParams
): Promise<ProcessIncomingMessageResult> {
  const existingMessage = await prisma.message.findUnique({
    where: { whatsappMessageId: params.whatsappMessageId },
  });
  if (existingMessage) {
    return {
      conversationId: existingMessage.conversationId,
      intent: existingMessage.intent ?? "unknown",
      reply: "",
      skippedDuplicate: true,
      skippedRateLimit: false,
    };
  }

  const conversation = await getOrCreateConversation(params.from);

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "user",
      content: params.text,
      whatsappMessageId: params.whatsappMessageId,
    },
  });

  const { success: withinRateLimit } = await safeLimit(perPhoneNumberRateLimit, params.from);

  if (!withinRateLimit) {
    const reply =
      "Du hast gerade sehr viele Nachrichten geschickt — bitte warte kurz, bevor du weiterschreibst.";
    await prisma.message.create({
      data: { conversationId: conversation.id, role: "assistant", content: reply },
    });
    if (!params.dryRunSend) {
      await sendWhatsAppTextMessage({ to: params.from, body: reply });
    }
    return {
      conversationId: conversation.id,
      intent: "rate_limited",
      reply,
      skippedDuplicate: false,
      skippedRateLimit: true,
    };
  }

  const { intent, extractedOrderId } = await classifyIntent(params.text);

  const context = await buildContextForIntent({
    intent,
    extractedOrderId,
    customerPhone: params.from,
    customerMessage: params.text,
  });

  const reply = await generateReply({ intent, customerMessage: params.text, context });

  await prisma.message.create({
    data: { conversationId: conversation.id, role: "assistant", content: reply, intent },
  });

  if (intent === "handoff_needed") {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { status: "handed_off" },
    });
  }

  if (!params.dryRunSend) {
    await sendWhatsAppTextMessage({ to: params.from, body: reply });
  }

  return {
    conversationId: conversation.id,
    intent,
    reply,
    skippedDuplicate: false,
    skippedRateLimit: false,
  };
}
