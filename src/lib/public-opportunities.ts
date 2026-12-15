export type Opportunity = {
  id: string;
  title: string;
  type: string;
  date: string;
  time?: string;
  schedule?: string;
  city: string;
  location: string;
  audience: string;
  notes: string;
  sourceUrl: string;
  sourceLabel: string;
};

// This catalog contains only manually verified and approved public records.
export const publicOpportunities: Opportunity[] = [
  {
    id: "fundacc-eleicao-comissao-artesanato-2026-12-15",
    title: "Eleição da Comissão Municipal Setorial de Artesanato",
    type: "Convocação",
    date: "2026-12-15",
    time: "17:45",
    schedule: "1ª chamada às 17h45 · 2ª chamada às 18h15",
    city: "Caraguatatuba",
    location: "Centro Cultural Jac Costa · Rua Teotino Tibiriçá Pimenta, 77, Centro",
    audience: "Membros da comissão e interessados em disputar os cargos conforme o edital.",
    notes: "Reunião para eleger titular, suplente e secretário. O prazo de inscrição das chapas terminou em 14/12.",
    sourceUrl: "https://fundacc.sp.gov.br/fundacc-editais/02/12/2026/edital-fundacc-no-50-2026-convocacao-dos-membros-da-comissao-municipal-setorial-de-artesanato",
    sourceLabel: "Ver edital da Fundacc",
  },
];

const localDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});

export function currentOpportunities(items: Opportunity[], now = new Date()) {
  const localDay = localDateFormat.format(now);
  return items
    .filter((item) => item.date >= localDay)
    .sort((a, b) => `${a.date} ${a.time ?? "99:99"} ${a.title}`.localeCompare(`${b.date} ${b.time ?? "99:99"} ${b.title}`));
}
