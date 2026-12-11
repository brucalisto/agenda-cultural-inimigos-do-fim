// Server-side preparation only. A repository row alone is never evidence of verification.
export type RadarOccurrence = {
  title: string; city: string; venue: string; starts_at: string;
  source_url: string; category?: string | null; summary?: string | null;
  price_type: "free" | "paid"; price_text?: string | null;
  status: "scheduled" | "changed" | "cancelled";
};
export type EditorialVerification = {
  approved: true; occurrence: string; evidence: readonly string[]; commit: string;
};

const normalized = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
export function radarOccurrenceIdentity(event: RadarOccurrence) {
  return JSON.stringify([
    normalized(event.title), normalized(event.city), normalized(event.venue),
    new Date(event.starts_at).toISOString(),
  ]);
}
export function projectVerifiedRadarEvent(event: RadarOccurrence, verification: EditorialVerification | null, now = new Date()) {
  // Updates/cancellations need a positive match to an existing agenda entry.
  if (event.status !== "scheduled" || !verification?.approved || !verification.evidence.length) return null;
  const at = new Date(event.starts_at);
  if (!Number.isFinite(+at) || +at <= +now ||
      !event.title.trim() || !event.city.trim() || !event.venue.trim() ||
      (event.price_type !== "paid" && event.price_type !== "free") ||
      !/^https:\/\//i.test(event.source_url) || !/^[0-9a-f]{40}$/i.test(verification.commit) ||
      verification.occurrence !== radarOccurrenceIdentity(event)) return null;
  const price = event.price_type === "free" ? "0" : event.price_text?.trim() || "Pago · valor não informado";
  return {
    category: event.category || null, city: event.city, title: event.title, location: event.venue,
    source_url: event.source_url, event_date: at.toISOString(), summary: event.summary || null, price,
    review_status: "publicado" as const, time_was_informed: true,
    extracted_data: {
      time_was_informed: true,
      source_type: "muse_radar",
      source_commit: verification.commit,
      occurrence: verification.occurrence,
      verification_sources: [...verification.evidence],
      price_type: event.price_type,
    },
  };
}
