import { createFileRoute, Link } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export const Route = createFileRoute("/groups")({ component: LegacyPage });

function LegacyPage() {
  return <DashboardLayout><div className="mx-auto max-w-3xl space-y-4 p-6"><h1 className="text-2xl font-semibold">Grupos desativados</h1><p>Este endereço foi mantido para links antigos. A agenda não importa mais eventos de grupos de mensagens.</p><Link to="/feeds" className="underline">Radar cultural</Link></div></DashboardLayout>;
}
