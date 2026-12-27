import assert from "node:assert/strict";
import { groupAgendaMonths, defaultAgendaMonth } from "../src/lib/agenda-months.ts";

const days = [
  ["2026-12-27", ["a", "b"]],
  ["2026-12-31", ["c"]],
  ["2027-01-01", ["c", "d"]],
  ["2027-01-03", ["e"]],
  ["2027-02-08", ["f"]],
];
const months = groupAgendaMonths(days);
assert.deepEqual(months.map(({key, days}) => [key, days.length]), [
  ["2026-12", 2], ["2027-01", 2], ["2027-02", 1],
]);
assert.deepEqual(months.flatMap(m => m.days), days);
assert.equal(defaultAgendaMonth(months, "2026-12-27", false), "2026-12");
assert.equal(defaultAgendaMonth(months, "2027-01-01", false), "2027-01");
assert.equal(defaultAgendaMonth(months.slice(1), "2026-12-27", false), null);
assert.equal(defaultAgendaMonth(months.slice(1), "2026-12-27", true), "2027-01");
assert.equal(defaultAgendaMonth([], "2026-12-27", true), null);
console.log("agenda: meses, virada de ano, contagens e filtros verificados");
