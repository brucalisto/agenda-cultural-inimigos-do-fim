import { describe, expect, it } from "vitest";
import { enrichPublicEventLocations } from "./public-event-locations";

describe("coordinates of published events", () => {
  const venue = { city: "Caraguatatuba", location: "Praça Dr. Diógenes Ribeiro de Lima · Av. Dr. Arthur da Costa Filho, Centro" };
  const source = { ...venue, latitude: -23.6227146, longitude: -45.4084622 };
  const alias = { ...venue, location: "Espaço Paulo Mott · Praça Dr. Diógenes Ribeiro de Lima · Av. Dr. Arthur da Costa Filho, Centro" };
  it("reuses verified points for another event at the same place", () => {
    expect(enrichPublicEventLocations([source, alias])[1]).toMatchObject({ latitude: source.latitude, longitude: source.longitude });
  });
  it("does not infer a point across cities or for multi-location events", () => {
    const otherCity = { ...venue, city: "Ubatuba" };
    const ambiguous = { ...venue, location: "Praias de Caraguatatuba (locais por data)" };
    expect(enrichPublicEventLocations([source, otherCity, ambiguous]).slice(1)).toEqual([otherCity, ambiguous]);
  });
  it("keeps original points and does not fill from conflicting data", () => {
    const conflicting = { ...source, latitude: -23.7 };
    expect(enrichPublicEventLocations([source, conflicting, alias])).toEqual([source, conflicting, alias]);
  });
  it("reuses exact normalized numbered addresses, not just street names", () => {
    const exact = { city: "Ubatuba", location: "Local · Rua São José, 42" };
    const normalized = { city: "Ubatuba/SP", location: "Local - Rua Sao Jose 42" };
    const differentNumber = { ...exact, location: "Local · Rua São José, 43" };
    expect(enrichPublicEventLocations([{ ...exact, latitude: -23.43, longitude: -45.07 }, normalized, differentNumber]).slice(1))
      .toEqual([{ ...normalized, latitude: -23.43, longitude: -45.07 }, differentNumber]);
  });
});
