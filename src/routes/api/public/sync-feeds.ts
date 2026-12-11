import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/sync-feeds")({
  server: { handlers: {
    POST: () => Response.json({ error: "A sincronização legada foi desativada. Use o radar do Trama." }, { status: 410 }),
  } },
});
