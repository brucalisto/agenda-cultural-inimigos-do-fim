/**
 * Reuses the point of the same venue from the published agenda snapshot.
 * Never uses city centroids or sends addresses to a third party.
 */
type PlaceRow = { location?: unknown; city?: unknown; latitude?: unknown; longitude?: unknown };
type Coordinates = { latitude: number; longitude: number };

function normalize(value: unknown) {
  return typeof value === "string" ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() : "";
}

function locationKey(row: PlaceRow) {
  const city = normalize(row.city).replace(/ sp$/, "");
  const address = normalize(row.location);
  if (!city || !address || address === city ||
      /\b(online|a definir|nao informado|varios locais|locais por data)\b/.test(address)) return null;

  // These aliases are the same physical sites, not similar street names.
  if (city === "caraguatatuba" && address.includes("praca dr diogenes ribeiro de lima") &&
      address.includes("arthur da costa filho")) return city + ":praca-do-artesao";
  if (city === "sao sebastiao" && address.includes("altino arantes 174") &&
      /\b(casa da cultura|casinha do papai noel no cit)\b/.test(address)) return city + ":rua-da-praia-174";

  // Do not generalize from a city or neighborhood alone. Require a numbered
  // address or a named venue qualified by distinct address components.
  if (!/\d/.test(address) &&
      !(typeof row.location === "string" && row.location.split(/[·,]/).filter(p => p.trim()).length >= 3 &&
        /\b(teatro|museu|praca|parque|centro cultural|casa da cultura|espaco)\b/.test(address))) return null;
  return city + ":" + address;
}

function getCoordinates(row: PlaceRow): Coordinates | null {
  const { latitude, longitude } = row;
  return typeof latitude === "number" && typeof longitude === "number" &&
    Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 &&
    !(latitude === 0 && longitude === 0) ? { latitude, longitude } : null;
}

export function enrichPublicEventLocations<T extends PlaceRow>(rows: T[]): T[] {
  const places = new Map<string, Coordinates | null>();
  for (const row of rows) {
    const key = locationKey(row);
    const point = getCoordinates(row);
    if (!key || !point) continue;
    const old = places.get(key);
    if (!places.has(key)) places.set(key, point);
    else if (old && (Math.abs(old.latitude - point.latitude) > 0.00025 ||
      Math.abs(old.longitude - point.longitude) > 0.00025)) places.set(key, null);
  }
  return rows.map((row) => {
    if (getCoordinates(row)) return row;
    const key = locationKey(row);
    const point = key && places.get(key);
    return point ? { ...row, ...point } : row;
  });
}
