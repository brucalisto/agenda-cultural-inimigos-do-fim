export type Category = "training" | "funding" | "participation" | "network_organizing";
export type Milestone = {kind:string; label:string; date:string|null; starts_at?:string|null; deadline_at?:string|null};
export type RadarItem = {id:string; title:string; category:string; city:string; organizer?:string; summary?:string; audience?:string; participation?:string; location?:string; price_type?:string; status:string; milestones:Milestone[]; source_url:string; review_reason?:string};
export type Batch = {report_date:string; articulations:RadarItem[]};
export const categories: {id:Category; name:string; description:string}[] = [
 {id:"training",name:"Formação",description:"Plataformas e cursos para se capacitar"},
 {id:"funding",name:"Fomento e editais",description:"Onde buscar editais, bolsas e chamadas"},
 {id:"participation",name:"Participação",description:"Conselhos, comissões e decisões da cultura"},
 {id:"network_organizing",name:"Organização",description:"Redes, cadastros e articulação de agentes culturais"},
];
export const normalize = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export const localDay = (now = new Date()) => new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
const validDay=(d:string|null|undefined):d is string=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d));
export const showDate=(d:string,short=false)=> validDay(d)?new Intl.DateTimeFormat("pt-BR",{timeZone:"UTC",day:"2-digit",month:"2-digit",...(short?{}:{year:"numeric"})}).format(new Date(d+"T12:00:00Z")):"Data não informada";
export const showTime=(s:string)=>Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"}).format(new Date(s)):"Horário não informado";
export const isOfficialLink=(s:string)=>{try {return new URL(s).protocol==="https:"}catch{return false}};
const isRegistration=(m:Milestone)=>["registration","application","deadline","appeal"].includes(m.kind);
const isPast=(m:Milestone,now:Date)=>m.deadline_at&&Number.isFinite(Date.parse(m.deadline_at))?Date.parse(m.deadline_at)<+now:validDay(m.date)&&m.date<localDay(now);
const startFuture=(m:Milestone,now:Date)=>!!m.starts_at&&Number.isFinite(Date.parse(m.starts_at))&&Date.parse(m.starts_at)>+now;
export const limitText=(s:string,max=300)=>s.length<=max?s:s.slice(0,max-1).replace(/\s+\S*$/,"").trim()+"…";
const editorial:Record<string,{title:string; audience:string; summary:string; steps:string[]; requirements?:string[]; category?:Category; region:string}> = {
 "minc-agentes-palmarinos-edital-02-2026":{title:"Agentes Palmarinos",audience:"Agentes de cultura afro-brasileira com atuação comunitária.",summary:"Seleção de 252 agentes de cultura afro-brasileira, com bolsa de R$ 1.200 por mês durante oito meses e auxílio de inclusão digital.",steps:["Confira o Edital FCRB 02/2026 na fonte oficial.","Faça seu cadastro no Mapa da Cultura.","Preencha o formulário eletrônico até o prazo."],requirements:["18 anos ou mais; ensino fundamental completo.","Conhecimentos básicos de tecnologias digitais.","Residência no estado da vaga e atuação cultural ou comunitária reconhecida.","Disponibilidade de 20 horas mensais."],category:"funding",region:"Estadual • inclui SP"},
 "escult-producao-documentario-musical-2026":{title:"Escult — Produção Musical",audience:"Trabalhadores da cultura e interessados em produção musical.",summary:"Curso gratuito, online e com certificado: Produção Musical — Mercados e Espetáculos. O curso de documentário do mesmo lote encerrou inscrições em 23/12.",steps:["Acesse a plataforma Escult.","Entre com a conta Gov.br.","Confira os requisitos e inscreva-se no curso de Produção Musical."],region:"Online"},
 "minc-cadastro-mestras-mestres-festejos-populares":{title:"Cadastro de mestres e festejos populares",audience:"Mestras, mestres e coletivos de festejos populares.",summary:"Duas plataformas permanentes e gratuitas do MinC para criar perfis, declarações de pertencimento e portfólios culturais.",steps:["Acesse a fonte oficial do MinC.","Escolha a plataforma correspondente ao seu perfil.","Preencha o cadastro online."],region:"Nacional • online"},
 "fundacc-edital-42-2026-resultado-final-musicos":{title:"Resultado — músicos da Banda Carlos Gomes",audience:"Classificados e suplentes do edital.",summary:"Resultado final do Edital 42/2026, publicado no Diário Oficial de 22/12, para músicos bolsistas da temporada 2027. Não é chamada aberta.",steps:["Consulte o Diário Oficial.","Acompanhe as convocações dos classificados."],region:"Caraguatatuba"},
 "fundart-pnab-ciclo2-pagamento-editais-01-03-2026":{title:"Pagamento PNAB — Fundart",audience:"Contemplados nos editais PNAB de Ubatuba.",summary:"A Fundart anunciou pagamento integral em 2026 dos Editais 01 e 03. As bolsas do Edital 02 estão previstas em seis parcelas, de fevereiro a julho de 2027.",steps:["Consulte os comunicados da Fundart.","Acompanhe pagamento e termos, se contemplado."],region:"Ubatuba"},
 "fundacc-editais-48-51-2026-resultado-provisorio-bale":{title:"Balé Jovem e Corpo de Baile — recursos",audience:"Candidatos dos Editais 48/2026 e 51/2026.",summary:"Resultados provisórios das audições publicados em 23/12. Candidatos podem apresentar recurso até 05/01/2027. Não é uma nova inscrição.",steps:["Consulte o resultado no Diário Oficial.","Preencha o Anexo II — Ficha de Recurso.","Protocole o recurso na FUNDACC no prazo."],region:"Caraguatatuba"},
 "casa-democracia-empreender-com-cidadania-2027":{title:"Empreender com Cidadania",audience:"Mulheres, jovens e pequenos empreendedores em situação de vulnerabilidade.",summary:"Formação gratuita de cinco meses em empreendedorismo e economia solidária, com feiras e rodas de conversa. Bolsa-auxílio mensal de R$ 200, conforme as condições do projeto. Vagas limitadas.",steps:["Acesse a publicação oficial.","Abra o formulário no link da bio da Casa da Democracia.","Inscreva-se até 04/01/2027 e aguarde a seleção."],region:"Caraguatatuba"},
 "namaskar-edital-oficinas-socioeducativas-2027":{title:"Namaskar — seleção de oficineiros 2027",audience:"Oficineiros, educadores sociais, profissionais autônomos e espaços parceiros.",summary:"Seleção para oficinas socioeducativas de arte, música, dança e outras áreas com crianças e adolescentes de 6 a 17 anos. Contratação MEI; oficinas internas pagam R$ 32 por hora-aula, até 16 horas semanais.",steps:["Leia o edital completo na publicação oficial.","Prepare projeto escrito, currículo, comprovação de experiência e documentos exigidos.","Envie até 08/01/2027 a secretaria.namaskar@gmail.com, com assunto EDITAL OFICINEIROS 2027 – (Nome do Proponente e oficina)."],requirements:["MEI com CNAE compatível e regularidade fiscal para contratação.","RG, CPF e certidão de antecedentes criminais atualizada.","Em espaços descentralizados, fotos ou descritivo técnico do local."],category:"funding",region:"Ubatuba"},
 "cere-itamambuca-cadastro-oficineiros-2026":{title:"CERE Itamambuca — cadastro de oficineiros",audience:"Artistas, oficineiras, oficineiros, mestras e mestres do território.",summary:"O CERE recebe propostas para oficinas e programação cultural ao longo do ano. O cadastro não tem prazo de encerramento. As respostas começam em 04/01/2027, após o recesso.",steps:["Confira a publicação oficial.","Envie uma apresentação do seu trabalho e proposta de oficina a secretaria@cere.org.br.","Aguarde o contato conforme as oportunidades da programação."],category:"network_organizing",region:"Ubatuba"},
 "cere-itamambuca-vagas-equipe-2026":{title:"CERE Itamambuca — vagas para a equipe",audience:"Pessoas interessadas em integrar o centro comunitário de Itamambuca.",summary:"Cinco vagas anunciadas em 14/12, todas com 30h semanais. Salários de R$ 2.100 a R$ 2.600 ou a combinar. O prazo e a disponibilidade atual não foram informados: confirme com o CERE.",steps:["Acesse a publicação oficial e leia o perfil desejado de cada vaga.","Confirme se a vaga de interesse ainda está disponível.","Envie candidatura a secretaria@cere.org.br ou (11) 96332-8010."],requirements:["Acolhimento e convivência — R$ 2.100/mês · MEI/PJ.","Coordenação de programação e operação — remuneração e contrato a combinar.","Secretaria administrativa — R$ 2.600/mês · MEI/PJ.","Serviços gerais e cuidado da casa — R$ 2.100/mês · CLT.","Zeladoria — R$ 2.100/mês · CLT."],category:"network_organizing",region:"Ubatuba"},
};
export function categoryOf(item:RadarItem):Category {
 const c=editorial[item.id]?.category??item.category;
 return categories.some(x=>x.id===c)?c as Category:/edital|fomento|bolsa/.test(normalize(item.title))?"funding":"network_organizing";
}
export type Opportunity = RadarItem & {group:Category; shortTitle:string; shortAudience:string; brief:string; steps:string[]; requirements:string[]; region:string; phase:"open"|"upcoming"|"closed"|"notice"; next:Milestone|null; stamp:string; featured:boolean};
export function projectBatch(batch:Batch,now=new Date()):Opportunity[] {
 return batch.articulations.filter(i=>i.status==="scheduled"&&i.id&&i.title&&isOfficialLink(i.source_url)).map(item=>{
 const e=batch.report_date==="2026-12-25"?editorial[item.id]:undefined;const marks=(item.milestones??[]).filter(m=>m&&typeof m.label==="string");
 const reg=marks.filter(isRegistration);
 const current=reg.filter(m=>!isPast(m,now)).sort((a,b)=>(a.date??"9999").localeCompare(b.date??"9999"));
 const remaining=marks.filter(m=>!isPast(m,now)).sort((a,b)=>(a.date??"9999").localeCompare(b.date??"9999"));
 const active=current.find(m=>!startFuture(m,now)); const next=active??current[0]??remaining[0]??null;
 const phase:Opportunity["phase"]=active?"open":current.length?"upcoming":remaining.length||!marks.length?"notice":"closed";
 const isAppeal=!!next&&/recurso/i.test(next.label);const stamp=next?(phase==="upcoming"&&next.starts_at?"Abre em "+showDate(next.starts_at.slice(0,10),true):validDay(next.date)?(isAppeal?"Recurso até ":isRegistration(next)?"Até ":next.kind==="result"?"Resultado em ":"Em ")+showDate(next.date,true):"Cadastro permanente"):"Encerrada";
 return {...item,milestones:marks,group:categoryOf(item),shortTitle:e?.title??item.title,shortAudience:e?.audience??(item.audience??"Público informado na fonte").split(/\s+/).slice(0,12).join(" "),brief:e?.summary??limitText(item.summary??"Confira as informações na fonte oficial."),steps:e?.steps??(item.participation?[item.participation]:["Consulte a fonte oficial para saber como participar."]),requirements:e?.requirements??(item.audience?[item.audience]:[]),region:e?.region??item.city,phase,next,stamp,featured:item.id==="minc-agentes-palmarinos-edital-02-2026"};
 }).sort((a,b)=>(a.next?.date??"9999").localeCompare(b.next?.date??"9999")||a.shortTitle.localeCompare(b.shortTitle,"pt-BR"));
}
export function matchesCity(item:Opportunity,city:string){
 if(!city)return true;const value=normalize(item.city+" "+(item.location??"")+" "+item.region);
 if(city==="online")return /on.line|online|hibrido/.test(value);
 return value.includes(normalize(city))||/quatro cidades|litoral norte|nacional|estado de sao paulo|inclui sp/.test(value);
}
export function highlights(items:Opportunity[]){
 const live=items.filter(i=>i.phase==="open"||i.phase==="upcoming");
 const selected=live.find(i=>i.featured);
 // Specific editorial illustrations: only feature items with matching art.
 return [...new Map([selected,...live.filter(i=>["escult-producao-documentario-musical-2026","fundacc-editais-48-51-2026-resultado-provisorio-bale","namaskar-edital-oficinas-socioeducativas-2027"].includes(i.id))].filter((i):i is Opportunity=>!!i).map(i=>[i.id,i])).values()].slice(0,4);
}

// Only public, specifically reviewed notices requested for display; never count as confirmed openings.
export function projectReviewBatch(batch:Batch,now=new Date()):Opportunity[] {
 const items=batch.articulations.filter(i=>i.id==="cere-itamambuca-vagas-equipe-2026"&&i.status==="needs_review"&&batch.report_date==="2026-12-25");
 return projectBatch({...batch,articulations:items.map(i=>({...i,status:"scheduled"}))},now).map(i=>({...i,status:"needs_review",phase:"notice",stamp:"Prazo não divulgado",featured:false}));
}
