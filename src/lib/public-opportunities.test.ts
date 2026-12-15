import { describe, expect, test } from "bun:test";
import { currentOpportunities, publicOpportunities } from "./public-opportunities";

describe("oportunidades públicas", () => {
  test("mantém reunião do dia local, mesmo após a virada UTC", () => {
    expect(currentOpportunities(publicOpportunities, new Date("2026-12-16T02:00:00Z"))).toHaveLength(1);
  });
  test("omite evento de data já encerrada", () => {
    expect(currentOpportunities(publicOpportunities, new Date("2026-12-16T03:00:00Z"))).toEqual([]);
  });
  test("ordena por data e hora, com horário desconhecido por último", () => {
    const base = publicOpportunities[0];
    const entries = [
      {...base, id: "sem-horario", time: undefined},
      {...base, id: "amanha", date: "2026-12-16"},
      {...base, id: "hoje"},
    ];
    expect(currentOpportunities(entries, new Date("2026-12-15T12:00:00Z")).map((e) => e.id)).toEqual(["hoje", "sem-horario", "amanha"]);
  });
});
