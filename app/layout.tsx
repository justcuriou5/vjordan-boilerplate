import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "wa-cs-agent",
  description: "WhatsApp-KI-Support-Agent — Webhook + Worker, kein Frontend.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
