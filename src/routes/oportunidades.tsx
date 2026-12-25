import { createFileRoute } from "@tanstack/react-router";
import { OpportunitiesView, loadOpportunities } from "@/components/community/OpportunitiesView";
export const Route=createFileRoute("/oportunidades")({
 head:()=>({meta:[{title:"Oportunidades | Trama"},{name:"description",content:"Formação e fomento para quem faz cultura no Litoral Norte."}]}),
 loader:()=>loadOpportunities(),
 component:()=> <OpportunitiesView {...Route.useLoaderData()} />,
});
