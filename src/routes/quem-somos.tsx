import { AgendaLaunchHeader, CommunityLaunchButton } from "@/components/community/AgendaLaunchHeader";
import { Link, createFileRoute } from "@tanstack/react-router";
import { EcosystemFooter, EcosystemHeader } from "@/components/community/EcosystemHeader";

export const Route = createFileRoute("/quem-somos")({
  head: () => ({ meta: [{ title: "Quem somos | Trama" }] }),
  component: AboutTrama,
});

const pilares = [
  {
    title: "Fios que se encontram",
    text: "Artistas, coletivos e quem contrata encontram aqui um espaço para conhecer trabalhos, divulgar eventos e abrir caminhos juntos.",
  },
  {
    title: "Gente que se articula",
    text: "Fortalecer a cultura também é compartilhar saberes, fazer circular oportunidades e dar sustentação a quem cria.",
  },
  {
    title: "Histórias que a gente escreve",
    text: "Cada encontro e cada trabalho ajuda a contar a história viva da nossa região. Nenhuma linguagem artística fica de fora.",
  },
];

function AboutTrama() {
  const agendaOnly = import.meta.env.VITE_TRAMA_AGENDA_READ_ONLY === "1";
  return (
    <div className="min-h-screen bg-[var(--trama-areia)] text-[#27241f]">
      {agendaOnly ? <AgendaLaunchHeader /> : <EcosystemHeader />}
      <main>
        <section className="bg-[var(--trama-urucum)] text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.12fr_.88fr] md:py-20 lg:px-10">
            <div>
              <p className="w-fit rounded-full bg-[var(--trama-urucum-escuro)] px-3 py-1 text-xs font-bold uppercase tracking-[.22em] text-white">
                Quem somos
              </p>
              <h1 className="mt-3 font-serif text-4xl font-bold leading-tight sm:text-6xl">
                Tecendo histórias
              </h1>
              <p className="mt-5 max-w-xl text-xl font-bold leading-relaxed">
                A Trama é um tecido cultural. São linhas que se conectam, é a comunidade que resiste e a história que a
                gente faz em coletivo.
              </p>
            </div>
            <div className="mx-auto grid aspect-square w-full max-w-[18rem] place-items-center rounded-full bg-[var(--trama-areia)] p-6 shadow-xl sm:max-w-[21rem]">
              <img
                src="/trama-logo-hero-transparente.webp"
                width={480}
                height={480}
                alt="Símbolo da Trama: três figuras entrelaçadas"
                fetchPriority="high"
                className="h-auto w-full"
              />
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
          <div className="mb-11 max-w-3xl">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[var(--trama-urucum-escuro)]">De onde a gente veio</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">Como nasceu a Trama</h2>
            <p className="mt-4 leading-relaxed">
              A Trama foi inicialmente idealizada e <strong>segue ganhando forma em meio a trocas e vivências</strong> que transformaram meu jeito de olhar para a cultura do Litoral Norte, entre outras vivências.
            </p>
            <p className="mt-4 leading-relaxed">
              Inicialmente, o que eram informações fragmentadas entre grupos de WhatsApp e outros espaços, <strong>foi se entrelaçando na convivência</strong> com artistas, coletivos e comunidades da região que tem ampliado essa ideia e me feito perceber quantas iniciativas ainda passam despercebidas. A partir dessas experiências, eu, Bruna Calisto (@brucalis) <strong>vou conectando os pontos</strong> e dando forma à Trama, um projeto independente que <strong>carrega um pouco de cada um desses encontros</strong>.
            </p>
            <p className="mt-4 leading-relaxed">
              Hoje, a Trama é um projeto <strong>independente e sem fins lucrativos</strong> que dá visibilidade à
              cultura do Litoral Norte, com atenção especial à cultura popular, aos coletivos e à
              produção independente. A ideia é que mais gente descubra o que acontece por aqui e
              encontre caminhos para participar.
            </p>
            <p className="mt-4 leading-relaxed">
              <strong>A agenda é só o começo.</strong> O próximo passo da Trama é criar uma comunidade online onde
              artistas e coletivos possam divulgar seus trabalhos, encontrar parceiros e compartilhar
              oportunidades. Quem quer participar de um projeto, apoiar uma iniciativa ou contratar
              um trabalho artístico também vai ter um lugar pra encontrar e conhecer quem faz cultura
              no Litoral Norte.
            </p>
          </div>
          <p className="mb-11 border-t border-[#e0d3bf] pt-8 text-center font-serif text-3xl font-bold text-[var(--trama-urucum-escuro)] sm:text-4xl">
            <strong>O futuro é coletivo.</strong>
          </p>
          <h2 className="font-serif text-3xl font-bold">Três sentidos. Um lugar de encontro.</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {pilares.map(({ title, text }, index) => (
              <article key={title} className="rounded-2xl border border-[#e0d3bf] bg-white p-6">
                <p className="text-sm font-bold text-[var(--trama-urucum-escuro)]">0{index + 1}</p>
                <h3 className="mt-2 font-serif text-2xl font-bold">{title}</h3>
                <p className="mt-3 leading-relaxed">{text}</p>
              </article>
            ))}
          </div>
          <div className="mt-9 max-w-3xl">
            <h2 className="font-serif text-3xl font-bold">Em que a gente acredita</h2>
            <p className="mt-3 leading-relaxed">
              Valorizamos as culturas caiçara, afro-brasileira e indígena e acolhemos todas as
              linguagens artísticas. Defendemos a democracia e a diversidade. Discordâncias são
              bem-vindas quando respeitam as pessoas e a finalidade de cada espaço.
            </p>
            <p className="mt-4 leading-relaxed"><strong>Vem a fazer parte dessa trama!</strong></p>
            {agendaOnly ? (
              <CommunityLaunchButton className="mt-6 inline-flex rounded-xl bg-[var(--trama-urucum)] px-5 py-3 font-bold text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white">
                Conhecer a comunidade
              </CommunityLaunchButton>
            ) : (
            <Link
              to="/community"
              className="mt-6 inline-flex rounded-xl bg-[var(--trama-urucum)] px-5 py-3 font-bold text-white hover:bg-[var(--trama-urucum-escuro)] hover:text-white"
            >
              Conhecer a comunidade
            </Link>
            )}
          </div>
        </section>
      </main>
      <EcosystemFooter />
    </div>
  );
}
