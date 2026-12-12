import { createHash, randomBytes } from "node:crypto";
import { eventDateKey, eventDateTimeInputToIso, eventDateTimeInputValue, validEventDay } from "./event-datetime";
import { eventPriceFilterKind } from "./event-price";
import { isPublishedReviewStatus, isReviewAwaitingAction } from "./workflow-status";


const ORIGIN = "https://trama-cultural.vercel.app";
const HOST = "https://nizllpdlkwiayzzcyssi.supabase.co";
const COOKIE = "__Host-trama-owner";
const RECOVERY_COOKIE = "__Host-trama-recovery";
const RECOVERY_VERIFIER = /^[A-Za-z0-9_-]{64}$/;
const RECOVERY_CODE = /^[A-Za-z0-9_-]{20,256}$/;
const RECOVERY_REDIRECT = ORIGIN + "/admin/entrar";
// Supabase can take up to ten seconds just for SMTP. Leave room for network
// overhead and for the provider's transaction to finish after sending mail.
const RECOVERY_UPSTREAM_MS = 12000;
const RECOVERY_RESPONSE_MS = 12500;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const EDIT_FIELDS = "id,title,category,city,location,price,summary,full_description,event_date,time_was_informed,extracted_data,missing_fields,source_url,latitude,longitude,review_status,updated_at";
const cities = ["Caraguatatuba", "Ilhabela", "São Sebastião", "Ubatuba"];
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; img-src 'self';",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
};
type Config = { key: string; owner: string };
type Session = { token: string; id: string; invitation: boolean };
type EventRow = {
  id: string;
  title: string | null;
  category: string | null;
  city: string | null;
  location: string | null;
  price: string | null;
  summary: string | null;
  full_description: string | null;
  event_date: string | null;
  time_was_informed?: boolean | null;
  extracted_data?: Record<string, unknown> | null;
  missing_fields?: string[] | null;
  source_url?: string | null;
  latitude: number | null;
  longitude: number | null;
  review_status: string;
  updated_at: string;
};

function config(): Config | null {
  const key = process.env.TRAMA_RADAR_SUPABASE_PUBLISHABLE_KEY || "";
  const owner = process.env.TRAMA_ADMIN_OWNER_EMAIL?.trim().toLowerCase() || "";
  if (process.env.TRAMA_RADAR_SUPABASE_URL !== HOST || !key.startsWith("sb_publishable_") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner)) return null;
  return { key, owner };
}

async function upstream(c: Config, path: string, init: RequestInit = {}, token?: string, timeoutMs = 6500) {
  const h = new Headers(init.headers);
  h.set("apikey", c.key);
  h.set("accept", "application/json");
  if (token) h.set("authorization", `Bearer ${token}`);
  return fetch(HOST + path, {
    ...init, headers: h, redirect: "error", signal: AbortSignal.timeout(timeoutMs), cache: "no-store",
  });
}

function safe(value: unknown): string {
  const rename: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (c) => rename[c]);
}

function page(title: string, body: string, status = 200) {
  // A no-referrer document gives a native form POST an opaque Origin in browsers.
  // Keep the exact-origin check on POSTs, and send no referrer outside Trama.
  const documentHeaders = { ...headers, "Referrer-Policy": "same-origin" };
  return new Response(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safe(title)} | Trama</title><link rel="stylesheet" href="/admin/painel.css"><link rel="icon" href="/trama-marca.svg"></head><body><header><a href="/agenda">Trama</a><span>Administração</span></header><main><h1>${safe(title)}</h1>${body}</main></body></html>`, { status, headers: { ...documentHeaders, "Content-Type": "text/html; charset=utf-8" } });
}

function redirect(path: string, cookie?: string) {
  const response = new Response(null, { status: 303, headers: { ...headers, Location: path } });
  if (cookie) response.headers.set("Set-Cookie", cookie);
  return response;
}

function cookie(value = "", age = 0) {
  return `${COOKIE}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
}

function currentAccess(request: Request) {
  const values = (request.headers.get("cookie") || "").split(";")
    .map((entry) => entry.trim()).filter((entry) => entry.startsWith(COOKIE + "="));
  if (values.length !== 1) return null;
  const [mode, token] = values[0].slice(COOKIE.length + 1).split("~");
  if ((mode !== "a" && mode !== "i") || !token || token.length > 3500 || !TOKEN.test(token)) return null;
  return { token, invitation: mode === "i" };
}

async function checkAdmin(c: Config, token: string) {
  if (!token || token.length > 3500 || !TOKEN.test(token)) return null;
  const verified = await upstream(c, "/auth/v1/user", {}, token);
  if (!verified.ok) return null;
  const user = await verified.json() as { id?: string; email?: string; email_confirmed_at?: string; is_anonymous?: boolean };
  if (!user.id || !ID.test(user.id) || user.is_anonymous || !user.email_confirmed_at || user.email?.toLowerCase() !== c.owner) return null;
  const role = await upstream(c, `/rest/v1/user_roles?select=role&role=eq.admin&user_id=eq.${user.id}&limit=2`, {}, token);
  if (!role.ok) return null;
  const rows = await role.json() as unknown;
  return Array.isArray(rows) && rows.length === 1 && rows[0]?.role === "admin" ? user.id : null;
}

async function session(c: Config, request: Request): Promise<Session | null> {
  const a = currentAccess(request);
  if (!a) return null;
  const id = await checkAdmin(c, a.token);
  return id ? { ...a, id } : null;
}

function json(method: "POST" | "PUT" | "PATCH", data: object, extraHeaders?: Record<string, string>): RequestInit {
  return { method, headers: { "content-type": "application/json", ...extraHeaders }, body: JSON.stringify(data) };
}

async function form(request: Request) {
  if (request.headers.get("origin") !== ORIGIN || new URL(request.url).origin !== ORIGIN ||
      !request.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded")) return null;
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > 16000)) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > 16000) { await reader.cancel(); return null; }
    text += decoder.decode(chunk.value, { stream: true });
  }
  return new URLSearchParams(text + decoder.decode());
}

const notices: Record<string, string> = {
  sessao: "Entre novamente para acessar a área administrativa.",
  negado: "Não foi possível acessar. Confira seus dados ou use um convite válido.",
  completo: "A senha foi salva. Entre com a nova senha.",
  senha_atual: "A senha atual não confere. Nenhuma alteração foi feita.",
  senha_nova: "A nova senha precisa ter pelo menos 12 caracteres, ser diferente da atual e coincidir com a confirmação.",
  senha_alterada: "Senha alterada com segurança. Entre com sua nova senha.",
  recuperacao_solicitada: "Se esse e-mail estiver habilitado, você receberá instruções para trocar a senha. Use o código do e-mail nesta página, ou abra o link no mesmo navegador se a mensagem ainda vier com link.",
  codigo_invalido: "Não foi possível confirmar o código. Confira o e-mail mais recente e o código, ou solicite outro se ele tiver expirado.",
  recuperacao_invalida: "O link não pôde ser validado. Solicite outro e abra-o no mesmo navegador em que fez o pedido.",
  salvo: "Alterações salvas.",
  conflito: "O evento mudou desde que a página foi aberta. Confira a versão atual antes de salvar.",
  invalido: "Confira os campos obrigatórios e tente novamente.",
};

function info(code: string | null) {
  return code && Object.hasOwn(notices, code) ? `<p class="notice" role="status">${notices[code]}</p>` : "";
}

function login(url: URL, error = false) {
  return page("Entrar no painel", `<p>Acesso reservado à administração do Trama. Não há cadastro público.</p>
<div id="invite-status" class="notice" role="status" hidden></div>
${info(error ? "negado" : url.searchParams.get("status"))}
<form id="login" method="post" action="/admin/sessao"><label>E-mail<input name="email" type="email" required autocomplete="username" maxlength="254"></label><label>Senha<input name="password" type="password" required autocomplete="current-password" maxlength="128"></label><button>Entrar</button></form>
<p><a href="/admin/recuperar-senha">Esqueci minha senha</a></p>
<p>Se recebeu um convite, abra o link enviado ao seu e-mail para iniciar o acesso.</p>
<script src="/admin/convite.js" defer></script>`, error ? 401 : 200);
}

function recoveryEnabled() {
  // Enable only after the owner account, approved mail sender and exact redirect are confirmed.
  return process.env.TRAMA_ADMIN_RECOVERY_READY === "1";
}

function recoveryPage(status: string | null, started: boolean) {
  return page("Recuperar senha", `<p><a href="/admin/entrar">Voltar para o login</a></p>
${recoveryEnabled() ? `${info(status)}<p>Informe o e-mail da sua conta administrativa. Use este navegador para concluir o pedido.</p>
<form method="post" action="/admin/recuperar-senha">
<label>E-mail<input name="email" type="email" required autocomplete="email" maxlength="254"></label>
<button>Solicitar recuperação</button></form>
${started ? `<form method="post" action="/admin/recuperar-senha">
<input type="hidden" name="mode" value="code">
<label>Código do e-mail<input name="token" inputmode="numeric" pattern="[0-9]{6,10}" required autocomplete="one-time-code" minlength="6" maxlength="10"></label>
<button>Confirmar código</button></form>` : ""}` : '<p class="notice" role="status">O envio de e-mails de recuperação ainda não está disponível. Nenhuma solicitação foi enviada.</p>'}`);
}

function recoveryCookie(verifier = "", seconds = 0) {
  // Lax is required for a top-level return from the emailed link; the verifier
  // is host-only, HttpOnly and never included in the URL or returned in HTML.
  return `${RECOVERY_COOKIE}=${verifier}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
}

function getRecoveryVerifier(request: Request) {
  const entries = (request.headers.get("cookie") || "").split(";").map((item) => item.trim())
    .filter((item) => item.startsWith(RECOVERY_COOKIE + "="));
  const value = entries.length === 1 ? entries[0].slice(RECOVERY_COOKIE.length + 1) : "";
  return RECOVERY_VERIFIER.test(value) ? value : null;
}

async function requestRecovery(c: Config, request: Request, data: URLSearchParams) {
  if (!recoveryEnabled()) return redirect("/admin/recuperar-senha");
  const start = performance.now();
  const email = data.get("email")?.trim().toLowerCase();
  const previous = getRecoveryVerifier(request);
  const verifier = previous || randomBytes(48).toString("base64url");
  if (email === c.owner) {
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const url = "/auth/v1/recover?" + new URLSearchParams({ redirect_to: RECOVERY_REDIRECT });
    // Do not surface whether Auth knows the account, rejected delivery, or rate limited it.
    // Bound the upstream timeout below the uniform response delay.
    await upstream(c, url, json("POST", { email: c.owner, code_challenge: challenge, code_challenge_method: "s256" }), undefined, RECOVERY_UPSTREAM_MS)
      .then((result) => result.body?.cancel())
      .catch(() => null);
  }
  const delay = Math.max(0, RECOVERY_RESPONSE_MS - (performance.now() - start));
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
  // Reuse the verifier on retries; Supabase's per-account send limits apply.
  // Identical responses do not disclose whether the email matched.
  return redirect("/admin/recuperar-senha?status=recuperacao_solicitada", recoveryCookie(verifier, 900));
}

// The provider validates the one-time code and enforces verification limits.
// Only an in-progress request in this browser may create a password-setup session.
async function finishRecoveryByCode(c: Config, request: Request, data: URLSearchParams) {
  const failure = "/admin/recuperar-senha?status=codigo_invalido";
  const code = data.get("token")?.trim() || "";
  if (!recoveryEnabled() || !getRecoveryVerifier(request) || data.getAll("token").length !== 1 || !/^[0-9]{6,10}$/.test(code)) return redirect(failure);
  try {
    const response = await upstream(c, "/auth/v1/verify", json("POST", { type: "recovery", email: c.owner, token: code }));
    if (!response.ok) return redirect(failure);
    const result = await response.json() as { access_token?: string; expires_in?: number };
    if (!result.access_token || !Number.isFinite(result.expires_in) || result.expires_in! < 30 ||
        !TOKEN.test(result.access_token) || result.access_token.length > 3500 || !await checkAdmin(c, result.access_token)) {
      return redirect(failure, recoveryCookie());
    }
    const ready = redirect("/admin/definir-senha", cookie(`i~${result.access_token}`, Math.min(600, Math.floor(result.expires_in!))));
    ready.headers.append("Set-Cookie", recoveryCookie());
    return ready;
  } catch {
    return redirect(failure);
  }
}

async function finishRecovery(c: Config, request: Request, url: URL) {
  const failure = "/admin/recuperar-senha?status=recuperacao_invalida";
  if (!recoveryEnabled()) return redirect(failure);
  const code = url.searchParams.get("code") || "";
  const verifier = getRecoveryVerifier(request);
  if (!verifier || url.searchParams.getAll("code").length !== 1 || !RECOVERY_CODE.test(code)) return redirect(failure);
  try {
    // The short-lived proof-bound code is exchanged server-side (PKCE).
    // It does not appear in redirects, cookies, or application logs.
    const response = await upstream(c, "/auth/v1/token?grant_type=pkce", json("POST", { auth_code: code, code_verifier: verifier }));
    if (!response.ok) return redirect(failure);
    const result = await response.json() as { access_token?: string; expires_in?: number };
    if (!result.access_token || !Number.isFinite(result.expires_in) || result.expires_in! < 30 || !await checkAdmin(c, result.access_token)) {
      return redirect(failure, recoveryCookie());
    }
    const r = redirect("/admin/definir-senha", cookie(`i~${result.access_token}`, Math.min(600, Math.floor(result.expires_in!))));
    r.headers.append("Set-Cookie", recoveryCookie());
    return r;
  } catch {
    return redirect(failure);
  }
}

async function establish(c: Config, data: URLSearchParams, url: URL) {
  const isInvite = data.get("mode") === "invite";
  const refresh = data.get("refresh") || "";
  const email = data.get("email")?.trim().toLowerCase();
  const password = data.get("password") || "";
  // Check the already-authenticated invite before rotating its refresh token.
  // The owner can retry if role assignment was still finishing when they clicked.
  const inviteId = isInvite ? await checkAdmin(c, data.get("access") || "") : null;
  if (isInvite && !inviteId) return new Response(null, { status: 401, headers });
  const input = isInvite
    ? /^[A-Za-z0-9_.-]{12,1024}$/.test(refresh) && { refresh_token: refresh }
    : email === c.owner && password.length > 0 && password.length <= 128 && { email, password };
  if (!input) return isInvite ? new Response(null, { status: 401, headers }) : login(url, true);
  const result = await upstream(c, `/auth/v1/token?grant_type=${isInvite ? "refresh_token" : "password"}`, json("POST", input));
  if (!result.ok) return isInvite ? new Response(null, { status: result.status === 429 ? 429 : 401, headers }) : login(url, true);
  const a = await result.json() as { access_token?: string; expires_in?: number };
  const issuedId = a.access_token ? await checkAdmin(c, a.access_token) : null;
  if (!a.access_token || !Number.isFinite(a.expires_in) || a.expires_in! < 30 || !issuedId || (isInvite && inviteId !== issuedId)) {
    return isInvite ? new Response(null, { status: 401, headers }) : login(url, true);
  }
  const expiry = Math.min(isInvite ? 600 : 3600, Math.floor(a.expires_in!));
  const cvalue = cookie(`${isInvite ? "i" : "a"}~${a.access_token}`, expiry);
  if (isInvite) return new Response(null, { status: 204, headers: { ...headers, "Set-Cookie": cvalue } });
  return redirect("/admin", cvalue);
}

function showPassword(status: string | null) {
  return page("Definir senha", `<p>Escolha uma senha exclusiva para entrar no painel. Este acesso de segurança é temporário.</p>${info(status)}<form method="post" action="/admin/definir-senha"><label>Nova senha<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><label>Confirme a senha<input name="confirm" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button>Salvar senha</button></form><form method="post" action="/admin/sair"><button class="secondary">Sair</button></form>`);
}

function changePasswordPage(status: string | null) {
  return page("Alterar senha", `<p><a href="/admin">Voltar ao painel</a></p>
<p>Para confirmar que é você, digite a senha atual. Use pelo menos 12 caracteres na nova senha.</p>
${info(status)}
<form method="post" action="/admin/alterar-senha">
<label>Senha atual<input name="current" type="password" required maxlength="128" autocomplete="current-password"></label>
<label>Nova senha<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
<label>Confirme a nova senha<input name="confirm" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
<button>Alterar senha</button></form>`);
}

async function changePassword(c: Config, a: Session, data: URLSearchParams) {
  const path = "/admin/alterar-senha";
  const current = data.get("current") || "";
  const password = data.get("password") || "";
  if (!current || current.length > 128) return redirect(path + "?status=senha_atual");
  if (password.length < 12 || password.length > 128 || password === current || password !== data.get("confirm")) {
    return redirect(path + "?status=senha_nova");
  }
  const reauth = await upstream(c, "/auth/v1/token?grant_type=password", json("POST", { email: c.owner, password: current }));
  if (reauth.status === 400 || reauth.status === 401) return redirect(path + "?status=senha_atual");
  if (!reauth.ok) throw new Error("Reauthentication unavailable");
  const verified = await reauth.json() as { access_token?: string };
  if (!verified.access_token || await checkAdmin(c, verified.access_token) !== a.id) {
    return redirect(path + "?status=senha_atual");
  }
  // Update from the freshly reauthenticated session rather than an old browser cookie.
  const updated = await upstream(c, "/auth/v1/user", json("PUT", { password }), verified.access_token);
  if (!updated.ok) throw new Error("Password update unavailable");
  // End both sessions involved in this operation; do not affect other sessions.
  const revoke = (token: string) => upstream(c, "/auth/v1/logout?scope=local", { method: "POST" }, token).catch(() => null);
  await Promise.all([...new Set([a.token, verified.access_token])].map(revoke));
  return redirect("/admin/entrar?status=senha_alterada", cookie());
}

function hasEventTime(row: EventRow) {
  return !!row.event_date && (row.time_was_informed ?? row.extracted_data?.time_was_informed ?? !validEventDay(row.event_date)) !== false;
}

function eventDay(row: EventRow) {
  return row.event_date ? eventDateKey(row.event_date) : "";
}

function date(row: EventRow) {
  const day = eventDay(row);
  if (!day) return "Data não informada";
  const formattedDay = day.split("-").reverse().join("/");
  if (!hasEventTime(row)) return formattedDay + " · Horário não informado";
  const time = eventDateTimeInputValue(row.event_date).slice(11);
  return formattedDay + (time ? " · " + time : " · Horário não informado");
}

function detailsMissing(row: EventRow) {
  return [
    ...(!hasEventTime(row) ? ["Horário"] : []),
    ...(eventPriceFilterKind(row.price) === "unknown" ? ["Entrada"] : []),
  ];
}

function reviewReason(row: EventRow) {
  const value = row.extracted_data?.review_reason;
  return typeof value === "string" ? value.trim().slice(0, 700) : "";
}

function requiredMissing(row: EventRow) {
  return [
    ...(!row.title?.trim() ? ["Nome"] : []),
    ...(!eventDay(row) ? ["Data"] : []),
    ...(!row.location?.trim() ? ["Local"] : []),
  ];
}

function sourceLink(value?: string | null) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ?
      `<p><a href="${safe(url.href)}" rel="noreferrer" target="_blank">Ver fonte original</a></p>` : "";
  } catch { return ""; }
}

async function fetchEvents(c: Config, a: Session, id?: string) {
    const query = new URLSearchParams({ select: EDIT_FIELDS, limit: id ? "1" : "250", order: "event_date.asc.nullslast,title.asc,id.asc" });
  if (id) query.set("id", "eq." + id);
  const rows: EventRow[] = [];
  for (let offset = 0; offset < 2000; offset += 250) {
    if (offset) query.set("offset", String(offset));
    const result = await upstream(c, "/rest/v1/interpreted_contents?" + query, {}, a.token);
    if (!result.ok) throw new Error("Agenda unavailable");
    const data = await result.json() as EventRow[];
    if (!Array.isArray(data)) throw new Error("Agenda unavailable");
    rows.push(...data);
    if (id || data.length < 250) break;
  }
  return rows;
}

function rowTitle(row: EventRow) {
  const published = isPublishedReviewStatus(row.review_status);
  const grouped = row.review_status === "agrupado";
  const missing = grouped ? [] : published ? detailsMissing(row) : requiredMissing(row);
  const reason = published || grouped ? "" : reviewReason(row);
  return `<a class="item${missing.length ? " item-pending" : ""}" href="/admin/evento/${safe(row.id)}"><span><strong>${safe(row.title || "Evento sem título")}</strong><small>${safe(row.city || "Cidade não informada")} · ${safe(date(row))}</small>${missing.length ? `<small class="missing">A conferir: ${safe(missing.join(", "))}</small>` : ""}${reason ? `<small>${safe(reason)}</small>` : ""}</span><span class="badge">${published ? "Publicado" : grouped ? "Agrupado" : "Não publicado"}</span></a>`;
}

function dashboard(rows: EventRow[], status: string | null, filter: string | null) {
  const valid = rows.filter((row) => ID.test(row.id));
  const pendingPublic = valid.filter((row) => isPublishedReviewStatus(row.review_status) && detailsMissing(row).length);
  const pendingPrivate = valid.filter((row) => row.review_status !== "agrupado" && isReviewAwaitingAction(row.review_status) && (requiredMissing(row).length || reviewReason(row)));
  const pendingIds = new Set([...pendingPublic, ...pendingPrivate].map((row) => row.id));
  const other = valid.filter((row) => !pendingIds.has(row.id));
  const chosen = filter === "publicados" || filter === "privados" ? filter : "todos";
  const tab = (value: string, title: string, count?: number) => `<a href="/admin${value === "todos" ? "" : "?fila=" + value}"${chosen === value ? ' aria-current="page"' : ""}>${title}${count === undefined ? "" : " (" + count + ")"}</a>`;
  const list = (title: string, description: string, events: EventRow[]) => `<section class="event-list"><h2>${title}</h2><p>${description}</p>${events.length ? events.map(rowTitle).join("") : "<p>Nenhum evento nesta lista.</p>"}</section>`;
  return page("Painel do Trama", `<div class="bar"><p>Edite a programação e controle quais eventos aparecem na agenda pública.</p><div><a href="/admin/alterar-senha">Alterar senha</a><form method="post" action="/admin/sair"><button class="secondary">Sair</button></form></div></div>${info(status)}
<nav class="queue-tabs" aria-label="Filtrar eventos">${tab("todos", "Todos")}${tab("publicados", "Publicados a conferir", pendingPublic.length)}${tab("privados", "Fila privada", pendingPrivate.length)}</nav>
${chosen !== "privados" ? list("Publicados a conferir", "Já aparecem na agenda. Complete o horário ou a informação da entrada, quando souber.", pendingPublic) : ""}
${chosen !== "publicados" ? list("Fila privada", "Ainda fora da agenda: falta nome, data ou local.", pendingPrivate) : ""}
${chosen === "todos" ? list("Demais eventos", "Programação completa e outros registros não publicados.", other) : ""}`);
}

function edit(row: EventRow, status: string | null) {
  if (row.review_status === "agrupado") return page("Evento agrupado", `<p><a href="/admin">Voltar ao painel</a></p><p>Este registro faz parte de uma programação maior. A edição deve ser feita na ficha do evento principal.</p>${sourceLink(row.source_url)}`);
  const time = hasEventTime(row) ? eventDateTimeInputValue(row.event_date).slice(11) : "";
  const existingEnd = typeof row.extracted_data?.end_date === "string" && validEventDay(row.extracted_data.end_date) ? row.extracted_data.end_date : "";
  const existingEndAt = typeof row.extracted_data?.ends_at === "string" ? eventDateTimeInputValue(row.extracted_data.ends_at).slice(11) : "";
  const missing = isPublishedReviewStatus(row.review_status) ? detailsMissing(row) : requiredMissing(row);
  return page("Editar evento", `<p><a href="/admin">Voltar ao painel</a> · ${safe(date(row))}</p>${info(status)}${missing.length ? `<p class="notice">A conferir: ${safe(missing.join(", "))}.</p>` : ""}${reviewReason(row) ? `<p>Registro da triagem: ${safe(reviewReason(row))}</p>` : ""}${sourceLink(row.source_url)}<form method="post" action="/admin/evento/${safe(row.id)}">
<input type="hidden" name="updated_at" value="${safe(row.updated_at)}">
<label>Título<input name="title" maxlength="160" value="${safe(row.title)}"></label>
<div class="columns"><label>Categoria<input name="category" maxlength="80" value="${safe(row.category)}"></label>
<label>Município<select name="city"><option value="">Selecione</option>${cities.map((city) => `<option${row.city === city ? " selected" : ""}>${safe(city)}</option>`).join("")}</select></label></div>
<label>Local e endereço<input name="location" maxlength="300" value="${safe(row.location)}"></label>
<div class="columns"><label>Data de início<input name="start_date" type="date" value="${safe(eventDay(row))}"></label>
<label>Horário de início (opcional)<input name="start_time" type="time" value="${safe(time)}"></label>
<label>Data final (opcional)<input name="end_date" type="date" value="${safe(existingEnd)}"></label>
<label>Horário final (opcional)<input name="end_time" type="time" value="${safe(existingEndAt)}"></label></div>
<p>Para publicar, preencha título, data de início e local. Deixe em branco horário ou entrada que ainda não estiverem confirmados. Para um evento de um só dia, informe só o horário final, se souber.</p>
<label>Entrada<input name="price" maxlength="180" value="${safe(row.price)}" placeholder="Gratuito, pago ou valor informado"></label>
<label>Resumo<textarea name="summary" maxlength="500" rows="2">${safe(row.summary)}</textarea></label>
<label>Descrição<textarea name="full_description" maxlength="16000" rows="8">${safe(row.full_description)}</textarea></label>
<p class="notice">Se o local ou a cidade mudar, o pino anterior é removido até que o novo ponto seja conferido.</p>
<label>Visibilidade<select name="visibility"><option value="publicado"${isPublishedReviewStatus(row.review_status) ? " selected" : ""}>Publicado na agenda</option><option value="oculto"${!isPublishedReviewStatus(row.review_status) ? " selected" : ""}>Não publicado</option></select></label>
<button>Salvar alterações</button></form>`);
}

async function editEvent(c: Config, a: Session, id: string, data: URLSearchParams) {
  const path = "/admin/evento/" + id;
  const [row] = await fetchEvents(c, a, id);
  if (!row) return page("Evento não encontrado", '<p><a href="/admin">Voltar ao painel</a></p>', 404);
  if (row.review_status === "agrupado") return page("Evento agrupado", "<p>Edite a ficha do evento principal.</p>", 409);
  if (data.get("updated_at") !== row.updated_at) return redirect(path + "?status=conflito");
  const take = (key: string, max: number) => data.get(key)?.trim().slice(0, max) || null;
  const title = take("title", 160), city = take("city", 80), location = take("location", 300);
  const visibility = data.get("visibility");
  if ((city && !cities.includes(city)) || (visibility !== "oculto" && visibility !== "publicado")) return redirect(path + "?status=invalido");
  const day = data.has("start_date") ? take("start_date", 12) : eventDay(row) || null;
  const time = data.has("start_time") ? take("start_time", 8) : hasEventTime(row) ? eventDateTimeInputValue(row.event_date).slice(11) : null;
  const validTime = (value: string | null) => !value || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  const endDay = data.has("end_date") ? take("end_date", 12) : typeof row.extracted_data?.end_date === "string" ? row.extracted_data.end_date : null;
  const endTime = data.has("end_time") ? take("end_time", 8) : typeof row.extracted_data?.ends_at === "string" ? eventDateTimeInputValue(row.extracted_data.ends_at).slice(11) : null;
  if ((day && !validEventDay(day)) || !validTime(time) || !validTime(endTime) ||
      ((time || endDay || endTime) && !day) || (endDay && (!validEventDay(endDay) || endDay < day!)) ||
      (day && (endDay || day) === day && time && endTime && endTime < time) ||
      (visibility === "publicado" && (!title || !location || !day))) {
    return redirect(path + "?status=invalido");
  }
  const event_date = day ? eventDateTimeInputToIso(day + "T" + (time || "00:00")) : null;
  const endsAt = day && endTime ? eventDateTimeInputToIso((endDay || day) + "T" + endTime) : null;
  const price = take("price", 180);
  const extractedData = { ...(row.extracted_data || {}), time_was_informed: !!time };
  const metadata = { ...extractedData } as Record<string, unknown>;
  if (endDay) metadata.end_date = endDay; else delete metadata.end_date;
  if (Array.isArray(metadata.program_dates)) {
    if (day) {
      const programDates = metadata.program_dates.filter(validEventDay).filter((value) => value >= day && (!endDay || value <= endDay));
      if (programDates.length) metadata.program_dates = programDates;
      else delete metadata.program_dates;
    } else delete metadata.program_dates;
  }
  if (endsAt) metadata.ends_at = endsAt; else delete metadata.ends_at;
  const trackedKeys = new Set(["nome", "data", "local", "horario", "entrada"]);
  const missing_fields = [...(row.missing_fields || []).filter((value) => !trackedKeys.has(value)),
    ...(!title ? ["nome"] : []), ...(!day ? ["data"] : []), ...(!location ? ["local"] : []), ...(!time ? ["horario"] : []),
    ...(eventPriceFilterKind(price) === "unknown" ? ["entrada"] : [])];
  const patch = {
    title, city, location, category: take("category", 80), price, summary: take("summary", 500), full_description: take("full_description", 16000),
    review_status: visibility === "publicado" ? "publicado" : isPublishedReviewStatus(row.review_status) ? "pendente" : row.review_status,
    event_date, time_was_informed: !!time, extracted_data: metadata, missing_fields,
    ...(city !== row.city || location !== row.location ? { latitude: null, longitude: null } : {}),
    reviewed_by: a.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  };
  const query = new URLSearchParams({ id: "eq." + id, updated_at: "eq." + row.updated_at, select: "id" });
  const result = await upstream(c, "/rest/v1/interpreted_contents?" + query, json("PATCH", patch, { Prefer: "return=representation" }), a.token);
  if (!result.ok) throw new Error("Event update unavailable");
  const updated = await result.json() as { id: string }[];
  if (!Array.isArray(updated) || updated.length !== 1 || updated[0].id !== id) return redirect(path + "?status=conflito");
  return redirect(path + "?status=salvo");
}

const style = `*{box-sizing:border-box}body{margin:0;background:#fffcf7;color:#27241f;font:16px/1.5 system-ui,sans-serif}header{background:#a4211b;color:#fff;padding:1rem max(1rem,calc((100% - 54rem)/2));display:flex;align-items:center;gap:1rem}header a{color:#fff;font:bold 1.4rem Georgia,serif}.bar{display:flex;align-items:center;justify-content:space-between;gap:1rem}main{max-width:56rem;margin:auto;padding:1.2rem 1rem 3rem}h1{font:700 clamp(2rem,6vw,3rem)/1.15 Georgia,serif;margin:.6rem 0 1rem}form,label{display:grid;gap:.45rem}form{gap:.9rem;margin:1rem 0}input,textarea,select,button{font:inherit}input,textarea,select{width:100%;border:1px solid #c6b8a6;padding:.6rem;border-radius:.5rem;background:#fff;color:#27241f}input:focus,textarea:focus,select:focus{outline:2px solid #a4211b;outline-offset:2px}button{justify-self:start;border:0;border-radius:.55rem;padding:.55rem 1rem;font-weight:700;background:#a4211b;color:#fff;cursor:pointer}.secondary{border:1px solid #a4211b;background:#fff;color:#861811}.item{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.8rem;background:#fff;border:1px solid #dfd0bb;border-radius:.65rem;margin:.5rem 0;color:inherit;text-decoration:none}.item:hover,.item:focus-visible{border-color:#a4211b}.item small{display:block;color:#55493c}.badge,.notice{background:#fae5b1;color:#572810;padding:.35rem .65rem;border-radius:.5rem}.badge{font-size:.8rem;white-space:nowrap}a{color:#861811}.queue-tabs{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}.queue-tabs a{border:1px solid #c6b8a6;padding:.45rem .65rem;border-radius:.5rem}.queue-tabs a[aria-current]{background:#861811;color:white}.item-pending{border-inline-start:4px solid #9e621d}.item .missing{color:#78420d;font-weight:700}.event-list{margin:1.75rem 0}.columns{display:grid;gap:1rem}@media(min-width:35rem){.columns{grid-template-columns:1fr 1fr}}`;

const inviteScript = `(async () => {
  if(!location.hash) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const refresh = params.get("refresh_token");
  const access = params.get("access_token");
  const type = params.get("type");
  const status = document.getElementById("invite-status");
  history.replaceState(null, "", location.pathname + location.search);
  if(!status) return;
  status.hidden = false;
  if(!refresh || !access || !["invite","magiclink"].includes(type)) {
    status.textContent = "O convite não está disponível ou expirou.";
    return;
  }
  async function validateInvite() {
    status.textContent = "Validando seu acesso…";
    try {
      const response = await fetch("/admin/sessao", {method:"POST", credentials:"same-origin",
        body:new URLSearchParams({ mode:"invite", refresh, access })});
      if(response.status !== 204) throw new Error();
      location.replace("/admin/definir-senha");
    } catch {
      status.textContent = "Não foi possível validar o convite. Se o acesso acabou de ser criado, aguarde e tente novamente sem fechar esta página.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Tentar novamente";
      retry.addEventListener("click", validateInvite, { once:true });
      status.append(document.createElement("br"), retry);
    }
  }
  await validateInvite();
})();`;

export async function handleTramaAdmin(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  if (path !== "/admin" && !path.startsWith("/admin/")) return null;
  if (url.origin !== ORIGIN) return new Response("Área ainda indisponível.", { status: 503, headers });
  const c = config();
  if (!c) return new Response("Área ainda indisponível.", { status: 503, headers });
  const isGet = request.method === "GET";
  if (isGet && path === "/admin/painel.css") return new Response(style, { headers: { ...headers, "Content-Type": "text/css; charset=utf-8" } });
  if (isGet && path === "/admin/convite.js") return new Response(inviteScript, { headers: { ...headers, "Content-Type": "application/javascript; charset=utf-8" } });
  if (isGet && path === "/admin/entrar") {
    if (url.searchParams.has("code")) return await finishRecovery(c, request, url);
    if (url.searchParams.get("error_code") === "otp_expired" && getRecoveryVerifier(request)) {
      return redirect("/admin/recuperar-senha?status=recuperacao_invalida");
    }
    return login(url);
  }
  if (isGet && path === "/admin/recuperar-senha") return recoveryPage(url.searchParams.get("status"), Boolean(getRecoveryVerifier(request)));
  const eventId = path.startsWith("/admin/evento/") ? path.slice("/admin/evento/".length) : "";
  if (!["/admin", "/admin/sessao", "/admin/definir-senha", "/admin/alterar-senha", "/admin/recuperar-senha", "/admin/sair"].includes(path) && !ID.test(eventId)) return page("Página não encontrada", '<p><a href="/admin">Voltar ao painel</a></p>', 404);
  if (!isGet && request.method !== "POST") return new Response(null, { status: 405, headers });
  try {
    const data = isGet ? null : await form(request);
    if (!isGet && !data) return new Response("Solicitação recusada.", { status: 403, headers });
    if (!isGet && path === "/admin/sessao") return await establish(c, data!, url);
    if (!isGet && path === "/admin/recuperar-senha") return data!.get("mode") === "code"
      ? await finishRecoveryByCode(c, request, data!) : await requestRecovery(c, request, data!);
    if (!isGet && path === "/admin/sair") {
      const previous = currentAccess(request);
      if (previous) await upstream(c, "/auth/v1/logout?scope=local", { method: "POST" }, previous.token).catch(() => null);
      return redirect("/admin/entrar", cookie());
    }
    const a = await session(c, request);
    if (!a) return isGet ? redirect("/admin/entrar?status=sessao", cookie()) : new Response("Sessão necessária.", { status: 401, headers });
    if (path === "/admin/definir-senha") {
      if (!a.invitation) return redirect("/admin");
      if (isGet) return showPassword(url.searchParams.get("status"));
      const password = data!.get("password") || "";
      if (password.length < 12 || password.length > 128 || password !== data!.get("confirm")) return redirect("/admin/definir-senha?status=invalido");
      const updated = await upstream(c, "/auth/v1/user", json("PUT", { password }), a.token);
      if (!updated.ok) throw new Error("Password setup unavailable");
      return redirect("/admin/entrar?status=completo", cookie());
    }
    if (a.invitation) return isGet ? redirect("/admin/definir-senha") : new Response("Conclua o convite.", { status: 403, headers });
    if (path === "/admin/alterar-senha") {
      return isGet ? changePasswordPage(url.searchParams.get("status")) : await changePassword(c, a, data!);
    }
    if (path === "/admin" && isGet) return dashboard(await fetchEvents(c, a), url.searchParams.get("status"), url.searchParams.get("fila"));
    if (eventId && isGet) {
      const [row] = await fetchEvents(c, a, eventId);
      return row ? edit(row, url.searchParams.get("status")) : page("Evento não encontrado", '<p><a href="/admin">Voltar ao painel</a></p>', 404);
    }
    if (eventId && !isGet) return await editEvent(c, a, eventId, data!);
    return new Response(null, { status: 405, headers });
  } catch {
    return page("Não foi possível concluir", '<p>Tente novamente em instantes. <a href="/admin">Voltar ao painel</a></p>', 503);
  }
}

