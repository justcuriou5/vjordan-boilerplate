import SibApiV3Sdk from "sib-api-v3-sdk";

/**
 * Transaktionale Mails über Brevo. Voraussetzung, die NICHT im Code
 * passiert, sondern einmalig bei Brevo/Cloudflare: DKIM + DMARC auf der
 * Absenderdomain, sonst landet das hier zuverlässig im Spam.
 */
function getBrevoClient() {
  const client = SibApiV3Sdk.ApiClient.instance;
  const apiKey = client.authentications["api-key"];
  apiKey.apiKey = process.env.BREVO_API_KEY;
  return new SibApiV3Sdk.TransactionalEmailsApi();
}

export async function sendTransactionalEmail(params: {
  to: { email: string; name?: string }[];
  subject: string;
  htmlContent: string;
  templateId?: number;
  params?: Record<string, unknown>;
}) {
  const api = getBrevoClient();

  const email = new SibApiV3Sdk.SendSmtpEmail();
  email.sender = {
    email: process.env.BREVO_SENDER_EMAIL,
    name: process.env.BREVO_SENDER_NAME,
  };
  email.to = params.to;
  email.subject = params.subject;
  email.htmlContent = params.htmlContent;
  if (params.templateId) email.templateId = params.templateId;
  if (params.params) email.params = params.params;

  return api.sendTransacEmail(email);
}
