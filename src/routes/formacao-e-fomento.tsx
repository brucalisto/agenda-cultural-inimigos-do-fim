import { createFileRoute } from "@tanstack/react-router";
import { AgendaLaunchHeader } from "@/components/community/AgendaLaunchHeader";
import { EcosystemFooter } from "@/components/community/EcosystemHeader";

export const Route = createFileRoute("/formacao-e-fomento")({
  head: () => ({
    meta: [
      { title: "Formação e Fomento | Trama" },
      { name: "description", content: "Formações, conselhos e iniciativas de participação cultural no Litoral Norte." },
    ],
  }),
  component: FormacaoEFomento,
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

function FormacaoEFomento() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--trama-areia)] text-[#27241f]">
      <AgendaLaunchHeader />
      <main className="flex-1">
        <section className="border-b border-[#dfd0bb] bg-[#fffcf7]">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
            <p className="text-xs font-black uppercase tracking-widest text-[var(--trama-urucum-escuro)]">Para quem faz cultura</p>
            <h1 className="mt-2 font-serif text-4xl font-bold sm:text-5xl">Formação e Fomento</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5b443a] sm:text-lg">
              Cursos e oficinas, editais de fomento e chamadas para participar das decisões culturais no Litoral Norte.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-[var(--trama-urucum-escuro)]">
              <a className="underline underline-offset-4" href="#chamadas">Chamadas e encontros</a>
              <a className="underline underline-offset-4" href="#plataformas">Plataformas de formação</a>
              <a className="underline underline-offset-4" href="#fomento">Onde buscar editais</a>
            </div>
          </div>
        </section>
        <section aria-labelledby="chamadas" className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
          <h2 id="chamadas" className="scroll-mt-32 font-serif text-2xl font-bold">Chamadas e encontros</h2>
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
        <Directory id="plataformas" title="Plataformas de formação" items={formacao} intro="Links para explorar cursos e oficinas. Confira turmas, requisitos e inscrições em cada plataforma." />
        <Directory id="fomento" title="Onde buscar editais" items={fomento} intro="Fontes oficiais para consultar chamadas, prazos e regras de participação." />
      </main>
      <EcosystemFooter />
    </div>
  );
}

const formacao = [
  [
    "CULTSP PRO",
    "Formações gratuitas do Estado em produção, patrimônio e outras áreas criativas. Confira as turmas por território e modalidade.",
    "https://www.cultsppro.org.br/escolas/"
  ],
  [
    "Escult · Ministério da Cultura",
    "Cursos online gratuitos sobre gestão, projetos, políticas culturais, acessibilidade e economia criativa.",
    "https://escult.cultura.gov.br/?lang=pt_br"
  ],
  [
    "Escola Fundação Itaú",
    "Cursos online gratuitos de arte, cultura e educação, incluindo planejamento e produção de projetos culturais.",
    "https://www.fundacaoitau.org.br/escola"
  ],
  [
    "Sesc SP · Centro de Pesquisa e Formação",
    "Cursos, oficinas e encontros sobre gestão, mediação e políticas culturais. Modalidade e valor variam por atividade.",
    "https://www.sescsp.org.br/unidades/centro-de-pesquisa-e-formacao/"
  ],
  [
    "Escola Virtual Gov · Enap",
    "Curso sobre a Política Nacional de Cultura Viva e sua aplicação nos territórios, voltado a gestores e agentes culturais.",
    "https://www.escolavirtual.gov.br/curso/850"
  ],
  [
    "Oficinas culturais · FUNDACC",
    "Canal de Caraguatatuba para descobrir oficinas, polos e orientações de inscrição.",
    "https://www.caraguatatuba.sp.gov.br/pmc/2026/06/oficinas-culturais-fundacc/"
  ]
];
const fomento = [
  [
    "Fomento CultSP",
    "Editais estaduais do ProAC e da PNAB. Confira se a chamada aceita proponentes da sua cidade.",
    "https://www.cultura.sp.gov.br/sec_cultura/Fomento/Fomento_Editais_e_PNAB"
  ],
  [
    "CultBR Editais · Ministério da Cultura",
    "Busca de editais e chamadas, incluindo oportunidades da Política Nacional Aldir Blanc.",
    "https://culteditais.cultura.gov.br/"
  ],
  [
    "Editais da FUNDACC",
    "Chamamentos, credenciamentos e editais culturais de Caraguatatuba.",
    "https://fundacc.sp.gov.br/editais-fundacc"
  ],
  [
    "PNAB · FUNDASS",
    "Editais e comunicados da Política Nacional Aldir Blanc em São Sebastião.",
    "https://fundass.com.br/politica-nacional-aldir-blanc-de-fomento-a-cultura-pnab-aplicacao-no-municipio-de-sao-sebastiao/"
  ],
  [
    "FUNDACI · Ilhabela",
    "Oficinas e chamadas nas seções de inscrições e notícias.",
    "https://www.fundaci.org/"
  ],
  [
    "Editais da FundArt",
    "Chamamentos e credenciamentos culturais de Ubatuba.",
    "https://fundart.com.br/institucional/editais/"
  ]
];

function Directory({ id, title, items, intro }: { id: string; title: string; items: string[][]; intro: string }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-4xl px-4 pb-8 sm:px-8 sm:pb-10">
      <h2 id={id} className="scroll-mt-32 font-serif text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[#5b443a]">{intro}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map(([name, detail, href]) => (
          <li key={href} className="rounded-xl border border-[#dfd0bb] bg-[#fffdf8] px-4 py-3">
            <h3 className="font-bold"><a className="inline-flex min-h-10 items-center text-[var(--trama-urucum-escuro)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" href={href}>{name}</a></h3>
            <p className="text-sm leading-relaxed text-[#5b443a]">{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
