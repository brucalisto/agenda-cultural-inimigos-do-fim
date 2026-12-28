import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { buildPublicAgendaEvents } from "./lib/public-events";
import { handleTramaAdmin } from "./lib/trama-admin.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

async function readPublicAgenda(request: Request): Promise<Response> {
  const host = process.env.TRAMA_RADAR_SUPABASE_URL;
  const apikey = process.env.TRAMA_RADAR_SUPABASE_PUBLISHABLE_KEY;
  if (!host || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(host) || !apikey?.startsWith("sb_publishable_")) {
    return Response.json({ error: "Agenda temporariamente indisponível" }, { status: 503 });
  }
  try {
    const upstream = await fetch(host + "/rest/v1/rpc/trama_agenda_publica", {
      headers: { apikey, accept: "application/json" },
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    });
    if (!upstream.ok) throw new Error("Não foi possível consultar a agenda");
    const rows = await upstream.json();
    if (!Array.isArray(rows) || rows.length > 500) throw new Error("Resposta de agenda inválida");
    const events = buildPublicAgendaEvents(rows);
    return new Response(request.method === "HEAD" ? null : JSON.stringify({ events }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=15, stale-while-revalidate=60" },
    });
  } catch {
    return Response.json({ error: "Agenda temporariamente indisponível" }, { status: 503 });
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const url = new URL(request.url);
    const read = request.method === "GET" || request.method === "HEAD";
    if (read && url.pathname.replace(/\/$/, "") === "/articulacoes") {
      return new Response(null, {
        status: 308,
        headers: { Location: `/formacao-e-fomento${url.search}` },
      });
    }
    // Public read only: client-side navigation must not hit the generic
    // server-function endpoint, which is intentionally blocked below.
    if (url.pathname === "/api/public/opportunities") {
      if (!read) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
      const { latestOpportunities } = await import("./lib/opportunities-source.server");
      const result = await latestOpportunities();
      return new Response(request.method === "HEAD" ? null : JSON.stringify(result), {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=15, stale-while-revalidate=60" },
      });
    }
    if (import.meta.env.VITE_TRAMA_DESIGN_PREVIEW === "1") {
      const agendaReadOnly = import.meta.env.VITE_TRAMA_AGENDA_READ_ONLY === "1";
      if (agendaReadOnly) {
        const admin = await handleTramaAdmin(request);
        if (admin) return admin;
      }
      // Use an empty calendar during design review; never query the live data plane.
      if (read && url.pathname === "/api/public/events") {
        return agendaReadOnly ? readPublicAgenda(request) : Response.json({ events: [] }, { headers: { "cache-control": "no-store" } });
      }
      if (read && url.pathname.replace(/\/$/, "") === "/agenda") {
        return new Response(null, {
          status: 302,
          headers: { Location: `/${url.search}`, "Cache-Control": "no-store" },
        });
      }
      // Old community links lead back to the announcement, not to an unfinished public area.
      const firstSegment = url.pathname.split("/")[1];
      if (read && agendaReadOnly && /^(community|community-moderation|chats|people|marketplace|marketplace-new|marketplace-edit|tools|join|my-area|my-profile|my-events|my-listings|following|groups|notifications|notification-preferences|search|submit-event|event-edit)$/.test(firstSegment)) {
        return new Response(null, {
          status: 302,
          headers: { Location: "/#comunidade-em-breve", "Cache-Control": "no-store" },
        });
      }
      const pages = agendaReadOnly ? new Set(["", "/quem-somos", "/oportunidades", "/formacao-e-fomento"]) : new Set([
        "",
        "/quem-somos",
        "/oportunidades",
        "/formacao-e-fomento",
        "/community",
        "/people",
        "/marketplace",
        "/tools",
      ]);
      if (!read || !pages.has(url.pathname.replace(/\/$/, ""))) {
        return new Response("Área ainda indisponível.", { status: 503 });
      }
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
