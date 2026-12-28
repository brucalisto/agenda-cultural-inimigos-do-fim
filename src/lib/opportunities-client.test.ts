import { test, expect } from "bun:test";
import { loadPublicOpportunities } from "./opportunities-client";

test("navigation fetches only the explicit public endpoint", async () => {
  const result = { batch: { report_date: "2026-12-28", articulations: [] }, live: true };
  const fetcher = (async (url, options) => {
    expect(url).toBe("/api/public/opportunities");
    expect(options?.method).toBeUndefined();
    return Response.json(result);
  }) as typeof fetch;
  expect(await loadPublicOpportunities(fetcher)).toEqual(result);
});

for (const [title, fetcher] of [
  ["HTTP 503", async () => new Response("Área ainda indisponível.", { status: 503 })],
  ["network error", async () => { throw new Error("offline"); }],
  ["malformed response", async () => Response.json({ unexpected: true })],
] as const) {
  test("navigation keeps reviewed opportunities visible after " + title, async () => {
    const result = await loadPublicOpportunities(fetcher as unknown as typeof fetch);
    expect(result.live).toBe(false);
    expect(result.batch.report_date).toBe("2026-12-25");
    expect(result.batch.articulations.length).toBeGreaterThan(0);
  });
}
