import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const dir = await mkdtemp(join(tmpdir(), 'trama-recovery-'));
try {
  const out = join(dir, 'handler.mjs');
  await build({entryPoints:['src/lib/trama-admin.server.ts'], bundle:true, platform:'node',format:'esm',outfile:out});
  const {handleTramaAdmin} = await import(pathToFileURL(out).href);
  const origin = 'https://trama-cultural.vercel.app';
  const route = '/admin/recuperar-senha';
  process.env.TRAMA_RADAR_SUPABASE_URL='https://nizllpdlkwiayzzcyssi.supabase.co';
  process.env.TRAMA_RADAR_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';
  process.env.TRAMA_ADMIN_OWNER_EMAIL='owner@example.invalid';
  process.env.TRAMA_ADMIN_RECOVERY_READY='1';
  const started = '__Host-trama-recovery=' + 'k'.repeat(64);
  const call = (path, headers={}, body) => handleTramaAdmin(new Request(origin+path,{method:body?'POST':'GET',headers,body}));
  const postHeaders={origin,'content-type':'application/x-www-form-urlencoded'};
  const code='mode=code&token=123456';
  let attempts=0, allow=true;
  globalThis.fetch = async (raw, init) => {
    const url = new URL(raw);
    if (url.pathname==='/auth/v1/verify') {
      attempts++;
      assert.deepEqual(JSON.parse(init.body),{type:'recovery',email:'owner@example.invalid',token:'123456'});
      return allow?Response.json({access_token:'header.payload.signature',expires_in:3600}):Response.json({}, {status:403});
    }
    if (url.pathname==='/auth/v1/user') return Response.json({id:'d0724ce5-acad-4078-8eed-0173495fa738',email:'owner@example.invalid',email_confirmed_at:'2026-12-12'});
    if (url.pathname==='/rest/v1/user_roles') return Response.json(allow===true?[{role:'admin'}]:[]);
    throw new Error('Unexpected upstream');
  };
  assert.doesNotMatch(await (await call(route)).text(),/Confirmar código/);
  assert.match(await (await call(route,{cookie:started})).text(),/Confirmar código/);
  assert.equal((await call(route,postHeaders,code)).headers.get('location'),route+'?status=codigo_invalido');
  assert.equal((await call(route,{...postHeaders,origin:'https://invalid.example',cookie:started},code)).status,403);
  assert.equal((await call(route,{...postHeaders,cookie:started},code+'&token=123456')).headers.get('location'),route+'?status=codigo_invalido');
  assert.equal(attempts,0);
  const accepted=await call(route,{...postHeaders,cookie:started},code);
  assert.equal(accepted.headers.get('location'),'/admin/definir-senha');
  assert.match(accepted.headers.getSetCookie()[0],/i~header\.payload\.signature.*Max-Age=600.*HttpOnly/);
  assert.match(accepted.headers.getSetCookie()[1],/Max-Age=0/);
  const stillPrivate=await call('/admin',{cookie:accepted.headers.getSetCookie()[0].split(';')[0]});
  assert.equal(stillPrivate.headers.get('location'),'/admin/definir-senha');
  allow=false;
  assert.equal((await call(route,{...postHeaders,cookie:started},code)).headers.get('location'),route+'?status=codigo_invalido');
  allow='nonadmin';
  const denied=await call(route,{...postHeaders,cookie:started},code);
  assert.doesNotMatch(denied.headers.get('set-cookie')||'',/__Host-trama-owner/);
  assert.equal((await call('/admin/entrar?error_code=otp_expired',{cookie:started})).headers.get('location'),route+'?status=recuperacao_invalida');
  console.log('Testes de recuperação, limitação de sessão e acesso administrativo passaram.');
} finally { await rm(dir,{recursive:true,force:true}); }
