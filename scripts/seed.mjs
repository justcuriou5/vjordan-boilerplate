/**
 * Seed-Daten für lokales Testen: ein paar OrderLookup- und
 * KnowledgeChunk-Einträge. Braucht eine echte, erreichbare DATABASE_URL
 * (npx prisma db push davor, um die Collections anzulegen).
 *
 * Nutzung: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const orders = [
  {
    orderId: "12345",
    customerPhone: "+491701234567",
    status: "unterwegs",
    items: [{ name: "Sneaker Modell X", qty: 1, price: 79.99 }],
  },
  {
    orderId: "12346",
    customerPhone: "+491701234567",
    status: "zugestellt",
    items: [{ name: "T-Shirt Basic", qty: 2, price: 19.99 }],
  },
];

const knowledgeChunks = [
  {
    topic: "shipping",
    content:
      "Der Versand innerhalb Deutschlands dauert in der Regel 2-4 Werktage. Bei internationalen Bestellungen 5-10 Werktage.",
  },
  {
    topic: "returns",
    content:
      "Rückgaben sind innerhalb von 30 Tagen nach Erhalt möglich. Artikel müssen ungetragen und mit Originaletikett sein. Rückversand ist für Kunden in der EU kostenlos.",
  },
  {
    topic: "faq",
    content:
      "Wir akzeptieren Zahlungen per Kreditkarte, PayPal und Klarna. Der Kundenservice ist über WhatsApp 24/7 erreichbar.",
  },
];

for (const order of orders) {
  await prisma.orderLookup.upsert({
    where: { orderId: order.orderId },
    update: order,
    create: order,
  });
}

for (const chunk of knowledgeChunks) {
  const existing = await prisma.knowledgeChunk.findFirst({ where: { topic: chunk.topic } });
  if (existing) {
    await prisma.knowledgeChunk.update({ where: { id: existing.id }, data: chunk });
  } else {
    await prisma.knowledgeChunk.create({ data: chunk });
  }
}

console.log(`Seeded ${orders.length} OrderLookup und ${knowledgeChunks.length} KnowledgeChunk Einträge.`);
await prisma.$disconnect();
