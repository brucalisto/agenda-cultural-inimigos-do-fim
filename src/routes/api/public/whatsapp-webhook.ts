import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/whatsapp-webhook")({
  server: { handlers: {
    POST: () => Response.json({ error: "A Trama não recebe mais eventos por WhatsApp." }, { status: 410 }),
  } },
});
