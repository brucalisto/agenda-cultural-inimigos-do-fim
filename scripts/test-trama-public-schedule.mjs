import assert from "node:assert/strict";
import { buildPublicAgendaEvents } from "../src/lib/public-events.ts";
import { formatEventSchedule, scheduleDayInRange, validEventDay } from "../src/lib/event-datetime.ts";
import { eventPriceFilterKind } from "../src/lib/event-price.ts";

const weekend = {
  id: "festival", title: "Festival da Praça", location: "Praça Central", review_status: "publicado",
  event_date: "2026-12-11T03:00:00.000Z", time_was_informed: false, price: null,
  event_end_date: "2026-12-13", event_ends_at: "2026-12-14T01:00:00-00:00",
  extracted_data: { review_reason: "Nunca público" },
};
const locked = {...weekend, id: "pending", review_status:"pendente"};
const intermittent = {...weekend, id: "intermittent", event_end_date: "2026-12-18", event_ends_at:null,
  program_dates: ["2026-12-18","2026-12-12","data inválida","2026-12-12"]};
const [a,b] = buildPublicAgendaEvents([weekend, locked, intermittent], {now: new Date("2026-12-12T15:00:00Z")});
assert.equal(a.id,"festival");
assert.equal(b.id,"intermittent");
assert.equal(a.event_date,"2026-12-11");
assert.equal(a.event_end_date,"2026-12-13");
assert.equal(a.price_kind,"unknown");
assert.ok(!Object.hasOwn(a,"extracted_data"));
assert.equal(scheduleDayInRange(a,"2026-12-13"),"2026-12-13");
assert.equal(scheduleDayInRange(a,"2026-12-14"),"");
assert.match(formatEventSchedule(a),/11\/12 a 13\/12\/2026 · Início sem horário informado · Encerramento às 22:00/);
assert.deepEqual(b.program_dates,["2026-12-12","2026-12-18"]);
assert.equal(scheduleDayInRange(b,"2026-12-13","2026-12-17"),"");
assert.equal(scheduleDayInRange(b,"2026-12-14"),"2026-12-18");
assert.match(formatEventSchedule(b),/Confira os dias na programação/);
assert.equal(validEventDay("2026-02-30"),false);
assert.equal(eventPriceFilterKind("Pago"),"paid");
assert.equal(eventPriceFilterKind("Pista grátis, setores pagos"),"paid");
console.log("agenda: data sem horário, entradas, festival contínuo e intermitente, fila privada e projeção de metadados verificadas");
