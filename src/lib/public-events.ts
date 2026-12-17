import { eventDateKey, validEventDay } from "@/lib/event-datetime";
import { eventPriceFilterKind, formatEventPrice } from "@/lib/event-price";
import { expandPublishedRecurringRows } from "@/lib/recurrence.server";
import { isPublishedReviewStatus } from "@/lib/workflow-status";
import { enrichPublicEventLocations } from "./public-event-locations";

export type PublicEventSourceRow = Record<string, unknown> & {
  id?: unknown;
  review_status?: unknown;
  title?: unknown;
  event_date?: unknown;
  time_was_informed?: unknown;
  source_url?: unknown;
  location?: unknown;
  keywords?: unknown;
  price?: unknown;
  extracted_data?: unknown;
};

function programStartTimes(extracted: Record<string, unknown> | null, days: string[]) {
  const times: Record<string, string> = {};
  const validTime = (value: unknown): value is string =>
    typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  const scheduled = extracted?.programacao;
  if (Array.isArray(scheduled)) {
    for (const item of scheduled) {
      if (!item || typeof item !== "object") continue;
      const { date, time } = item;
      if (typeof date !== "string" || !days.includes(date) || !validTime(time)) continue;
      if (!times[date] || time < times[date]) times[date] = time;
    }
  }
  const explicit = extracted?.program_start_times;
  if (explicit && typeof explicit === "object" && !Array.isArray(explicit)) {
    for (const [day, time] of Object.entries(explicit)) {
      if (days.includes(day) && validTime(time)) times[day] = time;
    }
  }
  return Object.keys(times).length ? times : null;
}

function programMapLocations(extracted: Record<string, unknown> | null, days: string[]) {
  const raw = extracted?.map_locations_by_date;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const result: Record<string, { location: string; latitude: number; longitude: number }> = {};
  for (const [day, place] of Object.entries(raw)) {
    if (!days.includes(day) || !place || typeof place !== "object" || Array.isArray(place)) continue;
    const { latitude, longitude, location } = place;
    if (typeof location !== "string" || !location.trim() ||
        typeof latitude !== "number" || typeof longitude !== "number" ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -24.2 || latitude > -23 || longitude < -46 || longitude > -44.5) continue;
    result[day] = { location: location.trim(), latitude, longitude };
  }
  return Object.keys(result).length ? result : null;
}

function timeWasInformed(row: PublicEventSourceRow) {
  if (typeof row.time_was_informed === "boolean") return row.time_was_informed;
  const extracted =
    row.extracted_data && typeof row.extracted_data === "object" && !Array.isArray(row.extracted_data)
      ? (row.extracted_data as Record<string, unknown>)
      : null;
  return typeof extracted?.time_was_informed === "boolean"
    ? extracted.time_was_informed
    : null;
}

/**
 * Contrato final entre revisão e agenda pública.
 *
 * A consulta no banco já busca `review_status = publicado`, mas repetimos a
 * verificação aqui como defesa em profundidade e para manter o comportamento
 * testável sem depender de um banco de produção. Assim, um registro ainda em
 * revisão nunca vira evento público por acidente durante uma refatoração.
 */
export function buildPublicAgendaEvents(
  rows: PublicEventSourceRow[],
  options: { now?: Date } = {},
) {
  const publishedRows = rows
    .filter((row) =>
      isPublishedReviewStatus(typeof row.review_status === "string" ? row.review_status : null),
    )
    .map((row) => {
      const eventDate = typeof row.event_date === "string" ? row.event_date : null;
      const publicEventDate =
        eventDate && timeWasInformed(row) === false ? eventDateKey(eventDate) : eventDate;
      const rawPrice =
        typeof row.price === "string" || typeof row.price === "number" ? row.price : null;

      const extracted = row.extracted_data && typeof row.extracted_data === "object" && !Array.isArray(row.extracted_data)
        ? row.extracted_data as Record<string, unknown> : null;
      const displayStart = publicEventDate ? eventDateKey(publicEventDate) : "";
      const editionStart = row.edition_start_date ?? extracted?.edition_start_date;
      const start = displayStart && validEventDay(editionStart) && editionStart <= displayStart
        ? editionStart : displayStart;
      const rawEndValue = row.event_ends_at ?? extracted?.ends_at;
      const rawEndAt = typeof rawEndValue === "string" && /(?:Z|[+-]\d{2}:\d{2})$/.test(rawEndValue)
        ? rawEndValue : null;
      const endsAtDay = rawEndAt ? eventDateKey(rawEndAt) : "";
      const rawProgramDates = row.program_dates ?? extracted?.program_dates;
      const programDates = Array.isArray(rawProgramDates)
        ? [...new Set(rawProgramDates.filter(validEventDay))].filter((day) => !!start && day >= start).sort()
        : [];
      const rawEndDay = row.event_end_date ?? extracted?.end_date;
      const endDay = [validEventDay(rawEndDay) ? rawEndDay : "", endsAtDay, programDates[programDates.length - 1] || ""]
        .filter((day) => day && start && day >= start).sort().pop() || null;
      const endsAt = rawEndAt && endsAtDay && endsAtDay === endDay &&
        (!eventDate || timeWasInformed(row) === false || Date.parse(rawEndAt) >= Date.parse(eventDate)) ? rawEndAt : null;

      return {
        ...row,
        id: String(row.id || ""),
        title: typeof row.title === "string" ? row.title : null,
        event_date: publicEventDate,
        event_end_date: endDay,
        event_ends_at: endsAt,
        program_dates: programDates.length ? programDates : null,
        map_locations_by_date: programMapLocations(extracted, programDates.length ? programDates : [start]),
        program_start_times: programStartTimes({ ...extracted, program_start_times: row.program_start_times ?? extracted?.program_start_times }, programDates.length ? programDates : [start]),
        source_url: typeof row.source_url === "string" ? row.source_url : null,
        location: typeof row.location === "string" ? row.location : null,
        keywords: Array.isArray(row.keywords) ? (row.keywords as string[]) : null,
        price_kind: eventPriceFilterKind(rawPrice),
        price_label: formatEventPrice(rawPrice),
      };
    });

  return expandPublishedRecurringRows(enrichPublicEventLocations(publishedRows), options).map(({ extracted_data: _privateMetadata, ...row }) =>
    row.recurrence_date ? { ...row, event_end_date: null, event_ends_at: null, program_dates: null, program_start_times: null } : row,
  );
}
