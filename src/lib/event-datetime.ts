export const EVENT_TIME_ZONE = "America/Sao_Paulo";
export const EVENT_TIME_OFFSET = "-03:00";

function isDateOnly(value: string | Date | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function asDate(value: string | Date | null | undefined) {
  if (!value) return null;
  // YYYY-MM-DD é interpretado pelo JS como UTC. Ancorar ao meio-dia no fuso da
  // agenda evita que uma data sem horário apareça como o dia anterior no Brasil.
  const normalized = isDateOnly(value) ? `${value}T12:00:00${EVENT_TIME_OFFSET}` : value;
  const date = normalized instanceof Date ? normalized : new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parts(value: string | Date) {
  const date = asDate(value);
  if (!date) return null;
  const values = new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    values.find((part) => part.type === type)?.value || "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

export function eventDateKey(value: string | Date) {
  if (isDateOnly(value)) return value;
  const valueParts = parts(value);
  if (!valueParts) return "";
  return `${valueParts.year}-${valueParts.month}-${valueParts.day}`;
}

export function todayEventDateKey() {
  return eventDateKey(new Date());
}

export function formatEventTime(value: string | Date) {
  if (isDateOnly(value)) return "Horário não informado";
  const date = asDate(value);
  if (!date) return "Horário não informado";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: EVENT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatEventDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions = {},
) {
  const date = asDate(value);
  if (!date) return "Data não informada";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: EVENT_TIME_ZONE,
    ...options,
  }).format(date);
}

export function formatEventDateTime(value: string | Date) {
  if (isDateOnly(value)) return `${formatEventDate(value)} · Horário não informado`;
  const date = asDate(value);
  if (!date) return "Data e horário não informados";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: EVENT_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function eventDateTimeInputValue(value: string | null | undefined) {
  if (!value) return "";
  if (isDateOnly(value)) return `${value}T00:00`;
  const valueParts = parts(value);
  if (!valueParts) return "";
  return `${valueParts.year}-${valueParts.month}-${valueParts.day}T${valueParts.hour}:${valueParts.minute}`;
}

export function eventDateTimeInputToIso(value: string) {
  if (!value) return null;
  // Eventos desta agenda usam o horário civil de São Paulo/Caraguatatuba.
  // O offset explícito evita que `datetime-local` seja reinterpretado conforme
  // o fuso do computador de quem estiver administrando a plataforma.
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
    ? `${value}:00${EVENT_TIME_OFFSET}`
    : `${value}${EVENT_TIME_OFFSET}`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function validEventDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export type EventSchedule = {
  event_date: string;
  event_end_date?: string | null;
  event_ends_at?: string | null;
  program_dates?: string[] | null;
};

export function scheduleDayInRange(event: EventSchedule, from = "", to = "") {
  const start = eventDateKey(event.event_date);
  if (!start) return "";
  if (event.program_dates?.length) return event.program_dates.find((day) => (!from || day >= from) && (!to || day <= to)) || "";
  const end = event.event_end_date || start;
  const first = from && from > start ? from : start;
  return first <= end && (!to || first <= to) ? first : "";
}

export function formatEventSchedule(event: EventSchedule) {
  const start = eventDateKey(event.event_date);
  const end = event.event_end_date;
  const endTime = event.event_ends_at ? formatEventTime(event.event_ends_at) : "";
  if (end && end > start) {
    const formatted = formatEventDate(start, { day: "2-digit", month: "2-digit" })
      + " a " + formatEventDate(end, { day: "2-digit", month: "2-digit", year: "numeric" });
    if (event.program_dates?.length) return formatted + " · Confira os dias na programação";
    const begin = formatEventTime(event.event_date);
    return formatted + " · " + (begin === "Horário não informado" ? "Início sem horário informado" : "Início às " + begin)
      + (endTime ? " · Encerramento às " + endTime : "");
  }
  const begin = formatEventDateTime(event.event_date);
  return begin + (endTime ? " · Encerramento às " + endTime : "");
}
