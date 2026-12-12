// SBIRULAPP: ponte tra la skill Alexa "Casa Cheddy" e i dati della casa.
//
// Due indirizzi:
//  POST .../functions/v1/alexa/token  collegamento account (OAuth 2, lo chiama Amazon)
//  GET  .../functions/v1/alexa/data   la skill chiede la copia per Alexa della casa (Authorization: Bearer <gettone>)
//
// Alexa non vede mai i dati cifrati della casa: legge solo la copia che i telefoni preparano
// con le sezioni scelte nel menu (tabella alexa_snapshots).
//
// Da impostare in Supabase → Edge Functions → Secrets:
//   ALEXA_CLIENT_ID, ALEXA_CLIENT_SECRET  (gli stessi scritti nella console Alexa, "Account Linking")
// Al deploy: disattivare "Verify JWT" (Amazon e la skill non mandano la chiave di Supabase).
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
});
const CLIENT_ID = Deno.env.get('ALEXA_CLIENT_ID') || '';
const CLIENT_SECRET = Deno.env.get('ALEXA_CLIENT_SECRET') || '';
const ACCESS_TTL = 24 * 3600; // secondi; Alexa rinnova da sola con il refresh token

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const oauthError = (error: string, status = 400) => json({ error }, status);

const enc = new TextEncoder();
async function sha(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// confronto a tempo costante
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function isMember(house: string, user: string) {
  const { data } = await db.from('members').select('user_id').eq('household', house).eq('user_id', user).maybeSingle();
  return !!data;
}

async function issue(house: string, user: string, refresh?: string) {
  const access = randomToken();
  const rows: Record<string, unknown>[] = [{
    token_hash: await sha(access), kind: 'access', household: house, user_id: user,
    expires_at: new Date(Date.now() + ACCESS_TTL * 1000).toISOString()
  }];
  let newRefresh: string | undefined;
  if (!refresh) {
    newRefresh = randomToken();
    rows.push({ token_hash: await sha(newRefresh), kind: 'refresh', household: house, user_id: user, expires_at: null });
  }
  const { error } = await db.from('alexa_tokens').insert(rows);
  if (error) throw error;
  // pulizia dei gettoni scaduti
  await db.from('alexa_tokens').delete().eq('kind', 'access').lt('expires_at', new Date().toISOString());
  return { access_token: access, token_type: 'bearer', expires_in: ACCESS_TTL, refresh_token: refresh || newRefresh };
}

async function token(req: Request) {
  if (!CLIENT_ID || !CLIENT_SECRET) return oauthError('server_error', 500);
  const form = new URLSearchParams(await req.text());
  let id = form.get('client_id') || '', secret = form.get('client_secret') || '';
  const basic = req.headers.get('authorization') || '';
  if (/^basic /i.test(basic)) {
    try {
      const [u, p] = atob(basic.slice(6).trim()).split(':');
      id = decodeURIComponent(u || ''); secret = decodeURIComponent(p || '');
    } catch (_) { /* ignora */ }
  }
  if (!same(id, CLIENT_ID) || !same(secret, CLIENT_SECRET)) return oauthError('invalid_client', 401);

  const grant = form.get('grant_type');
  if (grant === 'authorization_code') {
    const code = form.get('code') || '';
    if (!code) return oauthError('invalid_request');
    const hash = await sha(code);
    const { data: row } = await db.from('alexa_codes').select('*').eq('code_hash', hash).maybeSingle();
    if (!row) return oauthError('invalid_grant');
    await db.from('alexa_codes').delete().eq('code_hash', hash); // usa e getta
    if (new Date(row.expires_at) < new Date()) return oauthError('invalid_grant');
    const redirect = form.get('redirect_uri');
    if (redirect && redirect !== row.redirect_uri) return oauthError('invalid_grant');
    if (!(await isMember(row.household, row.user_id))) return oauthError('invalid_grant');
    return json(await issue(row.household, row.user_id));
  }
  if (grant === 'refresh_token') {
    const refresh = form.get('refresh_token') || '';
    const { data: row } = await db.from('alexa_tokens').select('*').eq('token_hash', await sha(refresh)).eq('kind', 'refresh').maybeSingle();
    if (!row || !(await isMember(row.household, row.user_id))) return oauthError('invalid_grant');
    return json(await issue(row.household, row.user_id, refresh));
  }
  return oauthError('unsupported_grant_type');
}

async function data(req: Request) {
  const auth = req.headers.get('authorization') || '';
  const tok = /^bearer /i.test(auth) ? auth.slice(7).trim() : '';
  if (!tok) return json({ error: 'unlinked' }, 401);
  const { data: row } = await db.from('alexa_tokens').select('*').eq('token_hash', await sha(tok)).eq('kind', 'access').maybeSingle();
  if (!row || new Date(row.expires_at) < new Date()) return json({ error: 'unlinked' }, 401);
  if (!(await isMember(row.household, row.user_id))) return json({ error: 'unlinked' }, 401);
  const { data: snap } = await db.from('alexa_snapshots').select('data, updated_at').eq('household', row.household).maybeSingle();
  if (!snap) return json({ error: 'off' }, 404);
  return json({ updated_at: snap.updated_at, data: snap.data });
}

Deno.serve(async req => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  try {
    if (req.method === 'POST' && path.endsWith('/token')) return await token(req);
    if (req.method === 'GET' && path.endsWith('/data')) return await data(req);
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: 'server_error' }, 500);
  }
});
