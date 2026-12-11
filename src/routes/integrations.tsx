import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export const Route = createFileRoute("/integrations")({ component: IntegrationsPage });

function IntegrationsPage() {
  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-4 p-6">
    <h1 className="text-2xl font-semibold">Integrações</h1>
    <p>A agenda não recebe mais eventos por grupos de mensagens. Use o Radar Cultural para entender as fontes de eventos.</p>
    <div className="flex flex-wrap gap-4"><Link to="/feeds" className="underline">Radar cultural</Link>
    <Link to="/integrations-email" className="underline">Integração de e-mail</Link></div>
  </div></DashboardLayout>;
}
