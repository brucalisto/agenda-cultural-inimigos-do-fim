import { createFileRoute } from "@tanstack/react-router";
import { AgendaLaunchHeader } from "@/components/community/AgendaLaunchHeader";
import { EcosystemFooter } from "@/components/community/EcosystemHeader";

export const Route = createFileRoute("/articulacoes")({
  head: () => ({
    meta: [
      { title: "Articulações | Trama" },
      { name: "description", content: "Formações, conselhos e iniciativas de participação cultural no Litoral Norte." },
    ],
  }),
  component: Articulacoes,
});

const chamada = {
  "title": "Comissão de Folclore e Tradições Populares",
  "city": "Caraguatatuba",
  "label": "Comissão e eleição",
  "summary": "A FUNDACC abriu inscrições para novos integrantes e para a eleição da coordenação da comissão no biênio 2027–2028.",
  "audience": "Agentes culturais que atuam em folclore e tradições populares e moram em Caraguatatuba.",
  "dates": [
    {
      "dateTime": "2026-12-23T12:00:00-03:00",
      "label": "23 de dezembro, até 12h",
      "title": "Entrar na comissão",
      "text": "Quem ainda não integra a comissão pode solicitar o referendamento por e-mail. A lista de novos integrantes deve ser publicada até 30 de dezembro."
    },
    {
      "dateTime": "2027-01-07",
      "label": "7 de janeiro",
      "title": "Candidatar-se à coordenação",
      "text": "Último dia para integrantes referendados se candidatarem a titular, suplente ou secretaria. O edital exige documentação, registro da atuação e plano de trabalho."
    },
    {
      "dateTime": "2027-01-08T17:30:00-03:00",
      "label": "8 de janeiro, às 17h30",
      "title": "Eleição",
      "text": "Segunda chamada às 18h. Centro Cultural Jac Costa, Rua Teotino Tibiriçá Pimenta, 77, Centro. Só integrantes referendados participam da eleição."
    }
  ],
  "email": "folclore@fundacc.sp.gov.br",
  "source": "https://diariooficial.caraguatatuba.sp.gov.br/public/consulta/diario/pdf/439#page=8"
};

function Articulacoes() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--trama-areia)] text-[#27241f]">
      <AgendaLaunchHeader />
      <main className="flex-1">
        <section className="border-b border-[#dfd0bb] bg-[#fffcf7]">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
            <p className="text-xs font-black uppercase tracking-widest text-[var(--trama-urucum-escuro)]">Formação e participação</p>
            <h1 className="mt-2 font-serif text-4xl font-bold sm:text-5xl">Articulações</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5b443a] sm:text-lg">
              Onde a cultura do Litoral Norte se organiza e decide junto. Encontre formações para quem faz cultura,
              encontros de coletivos, fóruns, conselhos e chamadas para participar de decisões culturais na região.
            </p>
          </div>
        </section>
        <section aria-labelledby="chamadas" className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
          <h2 id="chamadas" className="font-serif text-2xl font-bold">Chamadas e encontros</h2>
          <article id="comissao-folclore" className="mt-5 scroll-mt-36 rounded-2xl border border-[#dfd0bb] bg-[#fffdf8] p-5 shadow-sm sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--trama-urucum-escuro)]">{chamada.label} · {chamada.city}</p>
            <h3 className="mt-2 font-serif text-2xl font-bold leading-tight sm:text-3xl">{chamada.title}</h3>
            <p className="mt-3 leading-relaxed">{chamada.summary}</p>
            <p className="mt-2 text-[#5b443a]"><strong>Para quem:</strong> {chamada.audience}</p>
            <ol className="mt-5 grid gap-3 md:grid-cols-3">
              {chamada.dates.map((item) => (
                <li key={item.dateTime} className="rounded-xl border border-[#dfd0bb] bg-[#fffcf7] p-4">
                  <h4 className="font-bold">{item.title}</h4>
                  <time className="mt-1 block text-sm font-bold text-[var(--trama-urucum-escuro)]" dateTime={item.dateTime}>{item.label}</time>
                  <p className="mt-2 text-sm leading-relaxed text-[#5b443a]">{item.text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <a className="inline-flex min-h-11 items-center rounded-lg bg-[var(--trama-urucum)] px-4 text-sm font-bold text-white hover:bg-[var(--trama-urucum-escuro)] focus-visible:outline-2 focus-visible:outline-offset-2" href={chamada.source}>Ler o edital 52/2026</a>
              <a className="inline-flex min-h-11 items-center break-all text-sm font-semibold text-[var(--trama-urucum-escuro)] underline underline-offset-4" href={"mailto:" + chamada.email}>{chamada.email}</a>
            </div>
          </article>
        </section>
      </main>
      <EcosystemFooter />
    </div>
  );
}
