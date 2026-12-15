import { AgendaLaunchHeader } from "@/components/community/AgendaLaunchHeader";
import { EcosystemFooter } from "@/components/community/EcosystemHeader";
import { currentOpportunities, publicOpportunities } from "@/lib/public-opportunities";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/oportunidades")({
  head: () => ({
    meta: [
      { title: "Oportunidades | Trama" },
      { name: "description", content: "Editais, cursos, convocatórias e oportunidades para quem faz cultura no Litoral Norte." },
    ],
  }),
  loader: () => currentOpportunities(publicOpportunities),
  component: Opportunities,
});

const dateLabel = (day: string) => new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
}).format(new Date(day + "T12:00:00Z"));

function Opportunities() {
  const opportunities = Route.useLoaderData();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--trama-areia)] text-[#27241f]">
      <AgendaLaunchHeader />
      <main className="flex-1">
        <section className="border-b border-[#dfd0bb] bg-[#fffcf7]">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--trama-urucum-escuro)]">Para quem faz cultura</p>
            <h1 className="mt-2 font-serif text-4xl font-bold sm:text-5xl">Oportunidades</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5b443a] sm:text-lg">
              Editais, cursos de capacitação, oficinas, chamadas públicas e encontros para artistas, coletivos e trabalhadores da cultura do Litoral Norte. Veja quem pode participar e confira as condições na fonte de cada oportunidade.
            </p>
          </div>
        </section>
        <section aria-labelledby="proximas-oportunidades" className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
          <h2 id="proximas-oportunidades" className="font-serif text-2xl font-bold">Próximas oportunidades</h2>
          {opportunities.length > 0 ? <ul className="mt-5 space-y-4">
            {opportunities.map((item) => (
              <li key={item.id}>
                <article className="rounded-2xl border border-[#dfd0bb] bg-[#fffdf8] p-5 shadow-sm sm:p-6">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--trama-urucum-escuro)]">{item.type} · {item.city}</p>
                  <h3 className="mt-2 break-words font-serif text-2xl font-bold leading-tight">{item.title}</h3>
                  <p className="mt-3 font-bold"><time dateTime={item.date}>{dateLabel(item.date)}</time></p>
                  {item.schedule && <p className="mt-1">{item.schedule}</p>}
                  <p className="mt-2 text-[#5b443a]">{item.location}</p>
                  <p className="mt-3"><strong>Para quem:</strong> {item.audience}</p>
                  <p className="mt-2">{item.notes}</p>
                  <a className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[var(--trama-urucum)] px-4 font-bold text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--trama-urucum-escuro)]" href={item.sourceUrl}>{item.sourceLabel}</a>
                </article>
              </li>
            ))}
          </ul> : <p className="mt-4 rounded-2xl border border-[#dfd0bb] bg-[#fffdf8] p-5">Ainda não há próximas oportunidades confirmadas. Volte em breve para conferir novas chamadas.</p>}
        </section>
      </main>
      <EcosystemFooter />
    </div>
  );
}
