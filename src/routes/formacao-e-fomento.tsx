import { createFileRoute } from "@tanstack/react-router";
import { OpportunitiesView, loadOpportunities } from "@/components/community/OpportunitiesView";
export const Route=createFileRoute("/formacao-e-fomento")({
 head:()=>({meta:[{title:"Formação e Fomento | Trama"},{name:"description",content:"Cursos, editais, conselhos e redes de cultura no Litoral Norte."}]}),
 loader:()=>loadOpportunities(),
 component:()=> <OpportunitiesView {...Route.useLoaderData()} />,
});
