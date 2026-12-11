import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export const Route = createFileRoute("/automations")({ component: LegacyPage });

function LegacyPage() {
  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-4 p-6"><h1 className="text-2xl font-semibold">Automações</h1><p>A captação de eventos agora usa o radar de fontes públicas. Acompanhamentos de outros projetos não dependem deste painel.</p><Link to="/feeds" className="underline">Radar cultural</Link></div></DashboardLayout>;
}
