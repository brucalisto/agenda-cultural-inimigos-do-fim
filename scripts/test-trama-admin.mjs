
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { handleTramaAdmin } from "../src/lib/trama-admin.server.ts";
const origin = "https://trama-cultural.vercel.app";
const owner = "owner@example.test";
const id = "94c84801-a8ff-49cc-9d90-cbde7f9e70aa";
const uid = "e4f3264e-a416-4903-9527-0000ec2aad91";
const timestamp = "2026-12-11T23:28:20.432+00:00";
const token = "mock.access.value";
const authCookie = "__Host-trama-owner=a~" + token;
const inviteCookie = "__Host-trama-owner=i~" + token;
process.env.TRAMA_RADAR_SUPABASE_URL = "https://nizllpdlkwiayzzcyssi.supabase.co";
process.env.TRAMA_RADAR_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mock_for_unit_tests";
process.env.TRAMA_ADMIN_OWNER_EMAIL = owner;
let role = "admin";
let email = owner;
let patch;
let authCalls = 0;
let passwordAssignment;
let confirmed = true;
let recoveryAttempts = 0;
let exchangeCount = 0;
let recoveryHash;
let exchangeAllowed = true;
let event = {
 id, title: "Evento <em>rascunho</em>", category: "show", city:"Caraguatatuba", location:"Local oficial", summary:"Resumo", price:"Gratuito",
 full_description:"Descrição", event_date:"2026-12-13T18:00:00-03:00", latitude:-23.6, longitude:-45.3,
 updated_at:timestamp, review_status:"publicado"
};
globalThis.fetch = async (url, init = {}) => {
 const u=new URL(url);
 assert.equal(u.origin,process.env.TRAMA_RADAR_SUPABASE_URL);
 assert.equal(init.headers.get("apikey"),process.env.TRAMA_RADAR_SUPABASE_PUBLISHABLE_KEY);
 const credential=init.headers.get("authorization");
 const body=init.body ? JSON.parse(init.body) : null;
 if(u.pathname==="/auth/v1/recover") {
   recoveryAttempts++;
   assert.equal(init.signal.aborted,false);
   await new Promise((resolve) => setTimeout(resolve, 2300));
   assert.equal(init.signal.aborted,false, "mail provider must have time to finish after SMTP");
   assert.equal(u.searchParams.get("redirect_to"),origin + "/admin/entrar");
   assert.equal(body.email,owner);
   assert.equal(body.code_challenge_method,"s256");
   recoveryHash=body.code_challenge;
   return Response.json({});
 }
 if(u.pathname==="/auth/v1/token"){
   authCalls++;
   if(u.searchParams.get("grant_type")==="pkce"){
     exchangeCount++;
     if(!exchangeAllowed) return Response.json({}, {status:400});
     assert.equal(body.auth_code,"unit-test-pkce-code-credential");
     assert.equal(createHash("sha256").update(body.code_verifier).digest("base64url"),recoveryHash);
   }
   else if (u.searchParams.get("grant_type")==="refresh_token") assert.match(body.refresh_token,/^synthetic/);
   else {
     assert.equal(body.email, owner);
     if(body.password==="wrong-current") return Response.json({}, {status:400});
   }
   return Response.json({access_token:token,expires_in:3333});
 }
 if(credential!==`Bearer ${token}`) return new Response(null,{status:401});
 if(u.pathname==="/auth/v1/user"&&init.method==="PUT"){
   passwordAssignment=body.password;
   return Response.json({});
 }
 if(u.pathname==="/auth/v1/logout") return new Response(null,{status:204});
 if(u.pathname==="/auth/v1/user")return Response.json({id:uid,email,email_confirmed_at:confirmed?"2026-12-11T12:00Z":null,is_anonymous:false});
 if(u.pathname==="/rest/v1/user_roles")return Response.json([{role}]);
 if(u.pathname==="/rest/v1/interpreted_contents"&&init.method==="PATCH"){
   patch=body;
   assert.equal(u.searchParams.get("id"),"eq."+id);
   assert.equal(u.searchParams.get("updated_at"),"eq."+timestamp);
   return Response.json([{id}]);
 }
 if(u.pathname==="/rest/v1/interpreted_contents")return Response.json([event]);
 throw Error("Unexpected upstream");
};
function req(path, options={}){
 const h={};
 if(options.cookie)h.cookie=options.cookie;
 if(options.form)h.origin=options.origin || origin;
 return new Request((options.host||origin)+path,{method:options.form?"POST":"GET",headers:h,body:options.form&&new URLSearchParams(options.form)});
}
let response=await handleTramaAdmin(req("/agenda"));
assert.equal(response,null);
response=await handleTramaAdmin(req("/admin"));
assert.equal(response.status,303);
assert.equal(response.headers.get("Location"),"/admin/entrar?status=sessao");
assert.match(response.headers.get("Set-Cookie"),/Max-Age=0; Secure; HttpOnly; SameSite=Strict/);
response=await handleTramaAdmin(req("/admin/entrar"));
assert.equal(response.status,200);
assert.match(await response.text(),/Não há cadastro público/);
assert.match(response.headers.get("Content-Security-Policy"),/frame-ancestors 'none'/);
assert.match(response.headers.get("Cache-Control"),/no-store/);
assert.equal(response.headers.get("Referrer-Policy"),"same-origin");
assert.equal((await handleTramaAdmin(req("/admin/inscrever"))).status,404);
response=await handleTramaAdmin(req("/admin",{host:"https://preview.example.test"}));
assert.equal(response.status,503);
response=await handleTramaAdmin(req("/admin/sessao",{origin:"https://elsewhere.example.test",form:{email:owner,password:"negative"}}));
assert.equal(response.status,403);
assert.equal(authCalls,0);
response=await handleTramaAdmin(req("/admin/sessao",{origin:"null",form:{email:owner,password:"negative"}}));
assert.equal(response.status,403);
assert.equal(authCalls,0);
response=await handleTramaAdmin(req("/admin/sessao",{form:{email:"another@example.test",password:"negative"}}));
assert.equal(response.status,401);
assert.equal(authCalls,0);
response=await handleTramaAdmin(req("/admin/evento/"+id,{form:{title:"non-admin cannot edit"}}));
assert.equal(response.status,401);
assert.equal(patch,undefined);
role="revisor";
response=await handleTramaAdmin(req("/admin",{cookie:authCookie}));
assert.equal(response.status,303);
role="admin";
email="notowner@example.test";
response=await handleTramaAdmin(req("/admin",{cookie:authCookie}));
assert.equal(response.status,303);
email=owner;
confirmed=false;
assert.equal((await handleTramaAdmin(req("/admin",{cookie:authCookie}))).status,303);
confirmed=true;
response=await handleTramaAdmin(req("/admin/sessao",{form:{email:owner,password:"synthetic-test-only"}}));
assert.equal(response.headers.get("Location"),"/admin");
assert.match(response.headers.get("Set-Cookie"),/HttpOnly/);
response=await handleTramaAdmin(req("/admin",{cookie:authCookie}));
assert.equal(response.status,200);
const view=await response.text();
assert.match(view,/Evento &lt;em&gt;rascunho&lt;\/em&gt;/);
assert.doesNotMatch(view,/<em>rascunho<\/em>/);
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{updated_at:"old",title:"should not update"}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=conflito");
assert.equal(patch,undefined);
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{updated_at:timestamp,title:"Revisado",city:"Caraguatatuba",location:"Novo endereço",visibility:"oculto"}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=salvo");
assert.equal(patch.review_status,"pendente");
assert.equal(patch.latitude,null);
assert.equal(patch.longitude,null);
assert.equal(patch.reviewed_by,uid);
assert.ok(!("radar_occurrence_key" in patch));
const baseEvent = event;
event = {...baseEvent, price:null, time_was_informed:false, extracted_data:{time_was_informed:false, untouched:"preserve"},
 event_date:"2026-12-13T03:00:00+00:00", missing_fields:["horario","entrada","custom"], source_url:"https://example.test/source"};
response=await handleTramaAdmin(req("/admin?fila=publicados",{cookie:authCookie}));
const pendingPublic=await response.text();
assert.match(pendingPublic,/A conferir: Horário, Entrada/);
assert.match(pendingPublic,/13\/12\/2026 · Horário não informado/);
assert.doesNotMatch(pendingPublic,/Fila privada<\/h2>|00:00/);
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie}));
assert.match(await response.text(),/name="start_time" type="time" value=""/);
const eventForm={updated_at:timestamp,title:"Evento",location:"Local oficial",city:"Caraguatatuba",visibility:"publicado",start_date:"2026-12-13"};
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{...eventForm,start_time:"",price:""}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=salvo");
assert.equal(patch.event_date,"2026-12-13T03:00:00.000Z");
assert.equal(patch.time_was_informed,false);
assert.deepEqual(patch.missing_fields,["custom","horario","entrada"]);
assert.equal(patch.extracted_data.untouched,"preserve");
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{...eventForm,start_time:"19:00",end_date:"2026-12-14",end_time:"22:15",price:"Pago"}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=salvo");
assert.equal(patch.event_date,"2026-12-13T22:00:00.000Z");
assert.equal(patch.time_was_informed,true);
assert.equal(patch.extracted_data.end_date,"2026-12-14");
assert.equal(patch.extracted_data.ends_at,"2026-12-15T01:15:00.000Z");
assert.deepEqual(patch.missing_fields,["custom"]);
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{...eventForm,end_date:"2026-12-12"}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=invalido");
event={...baseEvent, event_date:null, location:null, review_status:"pendente"};
response=await handleTramaAdmin(req("/admin?fila=privados",{cookie:authCookie}));
const pendingPrivate=await response.text();
assert.match(pendingPrivate,/A conferir: Data, Local/);
assert.doesNotMatch(pendingPrivate,/Publicados a conferir<\/h2>/);
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{...eventForm,start_date:"",location:""}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=invalido");
response=await handleTramaAdmin(req("/admin/evento/"+id,{cookie:authCookie,form:{...eventForm,start_date:"",location:"",visibility:"oculto"}}));
assert.equal(response.headers.get("Location"),"/admin/evento/"+id+"?status=salvo");
assert.deepEqual(patch.missing_fields,["data","local","horario","entrada"]);
assert.equal(patch.review_status,"pendente");
event=baseEvent;

response=await handleTramaAdmin(req("/admin/sessao",{form:{mode:"invite",refresh:"synthetic-refresh-test",access:token}}));
assert.equal(response.status,204);
assert.match(response.headers.get("Set-Cookie"),/i~/);
assert.equal((await handleTramaAdmin(req("/admin",{cookie:inviteCookie}))).headers.get("Location"),"/admin/definir-senha");
assert.equal((await handleTramaAdmin(req("/admin/evento/"+id,{cookie:inviteCookie,form:{title:"not yet"}}))).status,403);
response=await handleTramaAdmin(req("/admin/definir-senha",{cookie:inviteCookie,form:{password:"new-long-test-only",confirm:"new-long-test-only"}}));
assert.equal(passwordAssignment,"new-long-test-only");
assert.equal(response.headers.get("Location"),"/admin/entrar?status=completo");
response=await handleTramaAdmin(req("/admin/sair",{cookie:authCookie,form:{}}));
assert.match(response.headers.get("Set-Cookie"),/Max-Age=0/);

assert.equal((await handleTramaAdmin(req("/admin/alterar-senha"))).status,303);
assert.equal((await handleTramaAdmin(req("/admin/alterar-senha",{form:{current:"never-used"}}))).status,401);
assert.equal((await handleTramaAdmin(req("/admin/alterar-senha",{cookie:inviteCookie}))).headers.get("Location"),"/admin/definir-senha");
assert.match(await (await handleTramaAdmin(req("/admin/alterar-senha",{cookie:authCookie}))).text(),/Senha atual/);
let calls=authCalls;
passwordAssignment=undefined;
response=await handleTramaAdmin(req("/admin/alterar-senha",{cookie:authCookie,form:{current:"earlier-test-secret",password:"123",confirm:"123"}}));
assert.equal(response.headers.get("Location"),"/admin/alterar-senha?status=senha_nova");
assert.equal(authCalls,calls);
assert.equal(passwordAssignment,undefined);
response=await handleTramaAdmin(req("/admin/alterar-senha",{cookie:authCookie,form:{current:"wrong-current",password:"good-test-secret",confirm:"good-test-secret"}}));
assert.equal(response.headers.get("Location"),"/admin/alterar-senha?status=senha_atual");
assert.equal(passwordAssignment,undefined);
response=await handleTramaAdmin(req("/admin/alterar-senha",{cookie:authCookie,form:{current:"earlier-test-secret",password:"good-test-secret",confirm:"good-test-secret"}}));
assert.equal(passwordAssignment,"good-test-secret");
assert.equal(response.headers.get("Location"),"/admin/entrar?status=senha_alterada");
assert.match(response.headers.get("Set-Cookie"),/Max-Age=0/);

delete process.env.TRAMA_ADMIN_RECOVERY_READY;
response=await handleTramaAdmin(req("/admin/entrar"));
assert.match(await response.text(),/href="\/admin\/recuperar-senha">Esqueci minha senha/);
response=await handleTramaAdmin(req("/admin/recuperar-senha"));
assert.match(await response.text(),/Nenhuma solicitação foi enviada/);
response=await handleTramaAdmin(req("/admin/recuperar-senha",{form:{email:owner}}));
assert.equal(response.headers.get("Location"),"/admin/recuperar-senha");
assert.equal(recoveryAttempts,0);
process.env.TRAMA_ADMIN_RECOVERY_READY="1";
response=await handleTramaAdmin(req("/admin/recuperar-senha",{origin:"https://external.example.test",form:{email:owner}}));
assert.equal(response.status,403);
assert.equal(recoveryAttempts,0);
const generic="/admin/recuperar-senha?status=recuperacao_solicitada";
const wrongAddress=await handleTramaAdmin(req("/admin/recuperar-senha",{form:{email:"elsewhere@example.test"}}));
assert.equal(wrongAddress.headers.get("Location"),generic);
assert.equal(recoveryAttempts,0);
assert.match(wrongAddress.headers.get("Set-Cookie"),/Path=\/; Max-Age=900; Secure; HttpOnly; SameSite=Lax/);
const syntheticCookie=wrongAddress.headers.get("Set-Cookie").split(";")[0];
const rightAddress=await handleTramaAdmin(req("/admin/recuperar-senha",{cookie:syntheticCookie,form:{email:owner,redirect_to:"https://external.example.test/"}}));
assert.equal(rightAddress.headers.get("Location"),generic);
assert.equal(rightAddress.headers.get("Set-Cookie"),wrongAddress.headers.get("Set-Cookie"));
assert.equal(recoveryAttempts,1);
const callback="/admin/entrar?code=unit-test-pkce-code-credential";
response=await handleTramaAdmin(req(callback));
assert.match(response.headers.get("Location"),/recuperacao_invalida$/);
assert.equal(exchangeCount,0);
response=await handleTramaAdmin(req(callback+"&code=another",{cookie:syntheticCookie}));
assert.match(response.headers.get("Location"),/recuperacao_invalida$/);
assert.equal(exchangeCount,0);
exchangeAllowed=false;
response=await handleTramaAdmin(req(callback,{cookie:syntheticCookie}));
assert.match(response.headers.get("Location"),/recuperacao_invalida$/);
assert.equal(exchangeCount,1);
exchangeAllowed=true;
role="revisor";
response=await handleTramaAdmin(req(callback,{cookie:syntheticCookie}));
assert.match(response.headers.get("Location"),/recuperacao_invalida$/);
assert.doesNotMatch(response.headers.get("Set-Cookie"),/__Host-trama-owner/);
role="admin";
response=await handleTramaAdmin(req(callback,{cookie:syntheticCookie}));
assert.equal(response.headers.get("Location"),"/admin/definir-senha");
assert.equal(response.headers.getSetCookie().length,2);
assert.match(response.headers.getSetCookie()[0],/__Host-trama-owner=i~/);
assert.match(response.headers.getSetCookie()[1],/__Host-trama-recovery=;.*Max-Age=0/);
assert.equal((await handleTramaAdmin(req("/admin",{cookie:inviteCookie}))).headers.get("Location"),"/admin/definir-senha");
assert.equal((await handleTramaAdmin(req("/admin/evento/"+id,{cookie:inviteCookie,form:{title:"not reset scope"}}))).status,403);
console.log("PASS: recovery entry, no production-gated sends, cross-origin rejection, generic responses, pinned redirects, mock PKCE proof, and owner-only reset scope.");
console.log("PASS: public unchanged, guests denied, no signup, origin denied, wrong account/role denied, no preview, escaped HTML, optimistic event edits, invite and password setup contract, logout.");

