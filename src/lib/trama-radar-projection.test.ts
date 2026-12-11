import { expect, test } from "bun:test";
import { projectVerifiedRadarEvent, radarOccurrenceIdentity, type RadarOccurrence } from "./trama-radar-projection";
const now = new Date("2026-12-11T22:00:00Z");
const event: RadarOccurrence = { title: "Oficina", city: "Caraguatatuba", venue: "Praça", starts_at: "2026-12-12T19:00:00-03:00", source_url: "https://www.instagram.com/p/Exemplo/", price_type: "paid", status: "scheduled" };
const verified = { approved: true as const, evidence: ["https://example.org/evento"], commit: "a".repeat(40), occurrence: radarOccurrenceIdentity(event) };
test("sem verificação editorial ou com outra sessão não prepara publicação", () => {
  expect(projectVerifiedRadarEvent(event, null, now)).toBeNull();
  expect(projectVerifiedRadarEvent({ ...event, starts_at: "2026-12-13T19:00:00-03:00" }, verified, now)).toBeNull();
});
test("preserva horário e preço pago sem número, com procedência", () => {
  const payload = projectVerifiedRadarEvent(event, verified, now);
  expect(payload?.event_date).toBe("2026-12-12T22:00:00.000Z");
  expect(payload?.price).toBe("Pago · valor não informado");
  expect(payload?.extracted_data.source_commit).toBe(verified.commit);
});
test("não trata cancelamento nem evento passado como publicação nova", () => {
  expect(projectVerifiedRadarEvent({ ...event, status: "cancelled" }, verified, now)).toBeNull();
  expect(projectVerifiedRadarEvent(event, verified, new Date("2026-12-13T00:00:00Z"))).toBeNull();
});
