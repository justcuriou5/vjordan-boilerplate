/**
 * Schickt eine Testnachricht an den lokalen Mock-Webhook, ohne echte
 * WhatsApp-Sandbox. Voraussetzung: `npm run dev` läuft.
 *
 * Nutzung:
 *   node scripts/send-mock-message.mjs "+491701234567" "Wo ist meine Bestellung 12345?"
 */
const [, , phone, ...textParts] = process.argv;

if (!phone || textParts.length === 0) {
  console.error('Nutzung: node scripts/send-mock-message.mjs "<telefonnummer>" "<nachricht>"');
  process.exit(1);
}

const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const text = textParts.join(" ");

const response = await fetch(`${baseUrl}/api/webhooks/whatsapp/mock`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ from: phone, text }),
});

const body = await response.json();
console.log(`Status: ${response.status}`);
console.log(JSON.stringify(body, null, 2));
