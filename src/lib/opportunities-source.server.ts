import snapshot from "@/data/trama-opportunities.json";
import { projectBatch, type Batch, type RadarItem } from "./opportunities-model";
const repoApi="https://api.github.com/repos/brucalis/trama-radar-cultural/contents/articulacoes";
type Result={batch:Batch; live:boolean};
let cache:{until:number;result:Result}|undefined;
const publicItem=(i:RadarItem):RadarItem=>({id:i.id,title:i.title,category:i.category,city:i.city,organizer:i.organizer,summary:i.summary,audience:i.audience,participation:i.participation,location:i.location,price_type:i.price_type,status:i.status,milestones:(i.milestones??[]).map(m=>({kind:m.kind,label:m.label,date:m.date,starts_at:m.starts_at,deadline_at:m.deadline_at})),source_url:i.source_url});
export async function latestOpportunities():Promise<Result> {
 const token=process.env.TRAMA_RADAR_GITHUB_TOKEN;
 // Private source: server-only, repository-scoped read credential; never sent to browser.
 if(token){
  if(cache&&cache.until>Date.now())return cache.result;
  try{
   const headers={Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
   const dir=await fetch(repoApi+"?ref=main",{headers,signal:AbortSignal.timeout(5000)});
   if(!dir.ok)throw new Error("Radar indisponível");
   const files=await dir.json() as {name:string;type:string}[];
   const dated=files.filter(f=>f.type==="file"&&/^\d{4}-\d{2}-\d{2}\.json$/.test(f.name)).sort((a,b)=>b.name.localeCompare(a.name));
   if(!dated.length)throw new Error("Lote não encontrado");
   const read=async(name:string)=>{
    const res=await fetch(repoApi+"/"+name+"?ref=main",{headers:{...headers,Accept:"application/vnd.github.raw+json"},signal:AbortSignal.timeout(5000)});
    if(!res.ok)throw new Error("Lote indisponível");
    const batch=await res.json() as Batch;
    if(batch.report_date!==name.slice(0,10)||!Array.isArray(batch.articulations))throw new Error("Lote inválido");
    return batch;
   };
   const latest=await read(dated[0].name);
   // The latest report is authoritative, including review states. A previously
   // confirmed item must not reappear if the newest batch has put it in review.
   const seen=new Set(latest.articulations.map(i=>i.id));
   const confirmed=latest.articulations.filter(i=>i.status==="scheduled"||(latest.report_date==="2026-12-25"&&i.id==="cere-itamambuca-vagas-equipe-2026"&&i.status==="needs_review")).map(publicItem);
   // Preserve recently closed history from previous daily reports, never revive
   // an omitted open item or override a record from a more recent report.
   for(const previous of await Promise.allSettled(dated.slice(1,8).map(f=>read(f.name)))){
    if(previous.status!=="fulfilled")continue;
    const batch=previous.value;
    const closed=new Set(projectBatch(batch).filter(i=>i.phase==="closed").map(i=>i.id));
    for(const i of batch.articulations){
     if(seen.has(i.id))continue;
     seen.add(i.id);
     if(i.status==="scheduled"&&closed.has(i.id))confirmed.push(publicItem(i));
    }
   }
   const result={batch:{report_date:latest.report_date,articulations:confirmed},live:true};
   cache={until:Date.now()+5*60*1000,result};return result;
  }catch{/* show dated fallback; never claim current */}
 }
 return {batch:snapshot as Batch,live:false};
}
