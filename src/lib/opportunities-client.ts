import snapshot from "../data/trama-opportunities.json";
import type { Batch } from "./opportunities-model";

export type OpportunitiesResult = { batch: Batch; live: boolean };

// Called only on the client. The explicit read-only route avoids opening the
// generic TanStack server-function transport in Trama's public deployment.
export async function loadPublicOpportunities(
  fetcher: typeof fetch = fetch,
): Promise<OpportunitiesResult> {
  try {
    const response = await fetcher("/api/public/opportunities", {
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error("Oportunidades temporariamente indisponíveis");
    const result = (await response.json()) as OpportunitiesResult;
    if (
      typeof result?.live !== "boolean" ||
      typeof result?.batch?.report_date !== "string" ||
      !Array.isArray(result?.batch?.articulations)
    ) {
      throw new Error("Resposta de oportunidades inválida");
    }
    return result;
  } catch {
    // The same editorially reviewed snapshot used by SSR. Never claim it is live.
    return { batch: snapshot as Batch, live: false };
  }
}
