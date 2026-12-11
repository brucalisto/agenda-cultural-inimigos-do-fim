import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export const Route = createFileRoute("/feeds")({ component: RadarPage });

function RadarPage() {
  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-4 p-6">
    <h1 className="text-2xl font-semibold">Radar cultural</h1>
    <p>O Trama deixou de importar agendas antigas. O radar recebe eventos de fontes públicas para conferência antes da publicação.</p>
    <p>Organizadores podem enviar um evento para análise pelo formulário da comunidade.</p>
    <Link to="/submit-event" className="underline">Enviar evento</Link>
  </div></DashboardLayout>;
}
