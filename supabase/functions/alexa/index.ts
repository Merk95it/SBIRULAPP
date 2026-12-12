// @ts-nocheck
// SBIRULAPP: skill Alexa "Cheddy". Tutto qui, niente AWS.
//
// Tre indirizzi:
//  POST .../functions/v1/alexa/skill  le richieste di Alexa (endpoint HTTPS della skill)
//  POST .../functions/v1/alexa/token  collegamento account (OAuth 2, lo chiama Amazon)
//  GET  .../functions/v1/alexa/data   la copia per Alexa della casa (Authorization: Bearer <gettone>)
//
// Alexa non vede mai i dati cifrati della casa: legge solo la copia che i telefoni preparano
// con le sezioni scelte nel menu (tabella alexa_snapshots).
//
// Da impostare in Supabase → Edge Functions → Secrets:
//   ALEXA_CLIENT_ID, ALEXA_CLIENT_SECRET  (gli stessi scritti nella console Alexa, "Account Linking")
//   ALEXA_SKILL_ID                        (l'ID della skill, amzn1.ask.skill....; consigliato)
// Al deploy: disattivare "Verify JWT" (Amazon non manda la chiave di Supabase).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { X509Certificate, verify as rsaVerify } from 'node:crypto';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
});
const CLIENT_ID = Deno.env.get('ALEXA_CLIENT_ID') || '';
const CLIENT_SECRET = Deno.env.get('ALEXA_CLIENT_SECRET') || '';
const SKILL_ID = Deno.env.get('ALEXA_SKILL_ID') || '';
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

// gettone di Alexa → copia per Alexa della casa
async function snapshotFor(tok) {
  if (!tok) throw Object.assign(new Error('unlinked'), { status: 401 });
  const { data: row } = await db.from('alexa_tokens').select('*').eq('token_hash', await sha(tok)).eq('kind', 'access').maybeSingle();
  if (!row || new Date(row.expires_at) < new Date()) throw Object.assign(new Error('unlinked'), { status: 401 });
  if (!(await isMember(row.household, row.user_id))) throw Object.assign(new Error('unlinked'), { status: 401 });
  const { data: snap } = await db.from('alexa_snapshots').select('data, updated_at').eq('household', row.household).maybeSingle();
  if (!snap) throw Object.assign(new Error('off'), { status: 404 });
  return snap;
}
const loadSnapshot = async tok => (await snapshotFor(tok)).data;

async function data(req) {
  const auth = req.headers.get('authorization') || '';
  const tok = /^bearer /i.test(auth) ? auth.slice(7).trim() : '';
  try { const snap = await snapshotFor(tok); return json({ updated_at: snap.updated_at, data: snap.data }); }
  catch (e) { if (e.status) return json({ error: e.message }, e.status); throw e; }
}

// ---------- verifica che la richiesta arrivi davvero da Alexa ----------
// (obbligatoria per gli endpoint HTTPS: firma con il certificato di Amazon, ora della richiesta)
const CERTS = new Map();
function certUrlOk(raw) {
  let u; try { u = new URL(raw); } catch (_) { return false; }
  const path = u.pathname.replace(/\/+/g, '/');
  const norm = new URL(path, 'https://x').pathname; // risolve i "../"
  return u.protocol === 'https:' && u.hostname.toLowerCase() === 's3.amazonaws.com' && (!u.port || u.port === '443') && norm.startsWith('/echo.api/');
}
async function chainFor(url, fetchPem) {
  if (CERTS.has(url)) return CERTS.get(url);
  const pem = await fetchPem(url);
  const certs = (pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || []).map(p => new X509Certificate(p));
  if (!certs.length) throw new Error('certificato vuoto');
  CERTS.set(url, certs);
  return certs;
}
export async function verifyAlexa(headers, body, now = Date.now(), fetchPem = async u => (await fetch(u)).text()) {
  const url = headers.get('signaturecertchainurl') || '';
  const sig256 = headers.get('signature-256'), sig1 = headers.get('signature');
  if (!url || (!sig256 && !sig1) || !certUrlOk(url)) return false;
  let certs; try { certs = await chainFor(url, fetchPem); } catch (_) { return false; }
  const leaf = certs[0];
  const t = now;
  for (const c of certs) if (t < Date.parse(c.validFrom) || t > Date.parse(c.validTo)) return false;
  if (!/(^|[ ,])DNS:echo-api\.amazon\.com($|,)/.test(leaf.subjectAltName || '')) return false;
  for (let i = 0; i + 1 < certs.length; i++) if (!certs[i].verify(certs[i + 1].publicKey)) return false;
  const ok = sig256
    ? rsaVerify('sha256', new TextEncoder().encode(body), leaf.publicKey, Uint8Array.from(atob(sig256), ch => ch.charCodeAt(0)))
    : rsaVerify('sha1', new TextEncoder().encode(body), leaf.publicKey, Uint8Array.from(atob(sig1), ch => ch.charCodeAt(0)));
  if (!ok) return false;
  let ev; try { ev = JSON.parse(body); } catch (_) { return false; }
  const ts = Date.parse(ev && ev.request && ev.request.timestamp);
  return !!ts && Math.abs(now - ts) <= 150000;
}

async function skill(req) {
  const body = await req.text();
  if (!(await verifyAlexa(req.headers, body))) return json({ error: 'bad_signature' }, 400);
  const ev = JSON.parse(body);
  const app = (ev.context && ev.context.System && ev.context.System.application && ev.context.System.application.applicationId) || (ev.session && ev.session.application && ev.session.application.applicationId);
  if (SKILL_ID && app !== SKILL_ID) return json({ error: 'wrong_skill' }, 400);
  let out;
  try { out = await handle(ev); } catch (e) { console.error(e); out = say('Scusa, qualcosa è andato storto. Riprova tra poco.'); }
  return json(out);
}

// ---------- la skill: cosa risponde Cheddy ----------
const TZ = 'Europe/Rome';
const SKILL = 'Cheddy';

// ---------- risposta ----------
const ssml = s => '<speak>' + String(s).replace(/&/g, ' e ').replace(/[<>]/g, ' ') + '</speak>';
function say(text, opts = {}) {
  const r = { outputSpeech: { type: 'SSML', ssml: ssml(text) }, shouldEndSession: opts.end !== false };
  if (opts.reprompt) { r.reprompt = { outputSpeech: { type: 'SSML', ssml: ssml(opts.reprompt) } }; r.shouldEndSession = false; }
  if (opts.link) r.card = { type: 'LinkAccount' };
  return { version: '1.0', response: r };
}

// ---------- date (fuso di Roma) ----------
function todayRome() { return new Date().toLocaleDateString('sv-SE', { timeZone: TZ }); }
function hourRome() { return Number(new Date().toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false })); }
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
const ymd = d => d.toISOString().slice(0, 10);
const plusDays = (s, n) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
const DOW = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MON = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function dayName(s) {
  const t = todayRome(), n = daysBetween(t, s);
  if (n === 0) return 'oggi';
  if (n === 1) return 'domani';
  if (n === 2) return 'dopodomani';
  if (n === -1) return 'ieri';
  const d = toDate(s);
  return n > 0 && n < 7 ? DOW[d.getUTCDay()] : `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}
const timeSay = t => (t ? (t.endsWith(':00') ? `alle ${Number(t.slice(0, 2))}` : `alle ${Number(t.slice(0, 2))} e ${Number(t.slice(3, 5))}`) : '');

// AMAZON.DATE: "2026-12-12", "2026-W50", "2026-W50-WE", "2026-12" → { from, to }
function range(v) {
  const t = todayRome();
  if (!v) return { from: t, to: t, given: false };
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { from: v, to: v, given: true };
  const w = v.match(/^(\d{4})-W(\d{2})(-WE)?$/);
  if (w) {
    const jan4 = new Date(Date.UTC(+w[1], 0, 4, 12));
    const mon = new Date(jan4); mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (Number(w[2]) - 1) * 7);
    const from = ymd(mon);
    return w[3] ? { from: plusDays(from, 5), to: plusDays(from, 6), given: true } : { from, to: plusDays(from, 6), given: true };
  }
  const m = v.match(/^(\d{4})-(\d{2})$/);
  if (m) { const from = `${m[1]}-${m[2]}-01`; const end = new Date(Date.UTC(+m[1], +m[2], 0, 12)); return { from, to: ymd(end), given: true }; }
  return { from: t, to: t, given: false };
}
const inRange = (d, r) => d >= r.from && d <= r.to;
const rangeName = r => (r.from === r.to ? dayName(r.from) : `da ${dayName(r.from)} a ${dayName(r.to)}`);

// ---------- frasi ----------
function list(xs) {
  xs = xs.filter(Boolean);
  if (xs.length <= 1) return xs[0] || '';
  return xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const euro = n => { const e = Math.floor(n), c = Math.round((n - e) * 100); return c ? `${e} euro e ${c}` : `${e} euro`; };
const slot = (intent, name) => {
  const s = intent && intent.slots && intent.slots[name]; if (!s) return '';
  const res = s.resolutions && s.resolutions.resolutionsPerAuthority && s.resolutions.resolutionsPerAuthority.find(a => a.status && a.status.code === 'ER_SUCCESS_MATCH');
  return res ? res.values[0].value.name : (s.value || '');
};
const OFF = 'Questa sezione non è condivisa con Alexa. Si può accendere dal menu profilo di SBIRULAPP, alla voce Alexa.';

// ---------- risposte per argomento ----------
function agenda(D, r, opts = {}) {
  if (!D.sec.calendario) return OFF;
  const ev = (D.events || []).filter(e => inRange(e.d, r));
  if (!ev.length) return opts.quiet ? '' : `${cap(rangeName(r))} non c'è niente in calendario.`;
  const byDay = {};
  for (const e of ev) (byDay[e.d] = byDay[e.d] || []).push(e);
  const parts = Object.keys(byDay).sort().map(d => {
    const items = byDay[d].map(e => e.bday ? `il compleanno di ${e.title}${e.age ? `, che compie ${e.age} anni` : ''}` : `${e.title}${e.t ? ' ' + timeSay(e.t) : ''}${e.who && e.who !== 'Insieme' && e.who !== 'Tutti' ? ` per ${e.who}` : ''}`);
    return `${r.from === r.to ? '' : dayName(d) + ': '}${list(items)}`;
  });
  return r.from === r.to ? `${cap(rangeName(r))} in calendario: ${parts[0]}.` : `In calendario ${rangeName(r)}. ${parts.map(cap).join('. ')}.`;
}

function birthdays(D) {
  if (!D.sec.calendario) return OFF;
  const b = (D.events || []).filter(e => e.bday);
  if (!b.length) return 'Nei prossimi due mesi non ci sono compleanni in calendario.';
  const first = b[0], same = b.filter(e => e.d === first.d);
  return `Il prossimo compleanno è ${dayName(first.d)}: ${list(same.map(e => e.title + (e.age ? `, che compie ${e.age} anni` : '')))}.`;
}

const MEAL_ORDER = ['colazione', 'spuntino', 'pranzo', 'merenda', 'cena'];
const MEAL_ART = { colazione: 'a colazione', spuntino: 'per lo spuntino', pranzo: 'a pranzo', merenda: 'a merenda', cena: 'a cena' };
function meals(D, r, meal, opts = {}) {
  if (!D.sec.pasti) return OFF;
  const day = r.from;
  let ms = (D.meals || []).filter(m => m.d === day);
  if (meal) ms = ms.filter(m => m.meal === meal);
  if (!ms.length) return opts.quiet ? '' : `${cap(dayName(day))} ${meal ? MEAL_ART[meal] + ' ' : ''}non c'è niente nel piano pasti.`;
  const by = {};
  for (const m of ms) (by[m.meal] = by[m.meal] || []).push(m);
  const parts = MEAL_ORDER.filter(k => by[k]).map(k => {
    const xs = by[k];
    const together = xs.filter(x => !x.who), split = xs.filter(x => x.who);
    const txt = [...together.map(x => x.name), ...split.map(x => `per ${x.who} ${x.name}`)];
    return `${MEAL_ART[k]} ${list(txt)}`;
  });
  return `${cap(dayName(day))} ${list(parts)}.`;
}

function pantry(D) {
  if (!D.sec.dispensa) return OFF;
  const p = D.pantry || [];
  const out = p.filter(x => x.s === 'out').map(x => x.n), low = p.filter(x => x.s === 'low').map(x => x.n);
  if (!out.length && !low.length) return 'In dispensa non manca niente.';
  return [out.length ? `${out.length === 1 ? 'È finito' : 'Sono finiti'}: ${list(out)}.` : '', low.length ? `${low.length === 1 ? 'Sta finendo' : 'Stanno finendo'}: ${list(low)}.` : ''].filter(Boolean).join(' ');
}
function shopping(D) {
  if (!D.sec.dispensa) return OFF;
  const l = D.list || [];
  if (!l.length) return 'La lista della spesa è vuota.';
  return `Nella lista della spesa ${l.length === 1 ? "c'è" : 'ci sono'} ${l.length === 1 ? '' : l.length + ' cose: '}${list(l)}.`;
}
function product(D, what) {
  if (!D.sec.dispensa) return OFF;
  const q = norm(what);
  if (!q) return 'Quale prodotto? Per esempio: abbiamo il latte?';
  const p = D.pantry || [];
  const hit = p.find(x => norm(x.n) === q) || p.find(x => norm(x.n).includes(q) || q.includes(norm(x.n)));
  const inList = (D.list || []).some(n => norm(n).includes(q) || q.includes(norm(n)));
  if (!hit) return inList ? `${cap(what)} non è in dispensa, ma è nella lista della spesa.` : `Non trovo ${what} in dispensa.`;
  if (hit.s === 'out') return `${cap(hit.n)} è finito${inList ? ", ed è già nella lista della spesa" : ''}.`;
  if (hit.s === 'low') return `${cap(hit.n)} sta finendo${inList ? ", ed è nella lista della spesa" : ''}.`;
  return `Sì, ${hit.n} c'è.`;
}

function waste(D, r) {
  if (!D.sec.faccende) return OFF;
  const w = D.waste; if (!w) return 'Il calendario della raccolta non è impostato.';
  const day = r.from, dow = toDate(day).getUTCDay();
  const today = (w.days && w.days[dow]) || [];
  const who = w.who ? ` Tocca a ${w.who}.` : '';
  const moment = d => (dayName(d) === 'oggi' ? (w.when === 'mattina' ? 'stamattina' : 'stasera') : `${dayName(d)} ${w.when === 'mattina' ? 'mattina' : 'sera'}`);
  if (today.length) return `${cap(moment(day))} si porta fuori ${list(today.map(x => x.toLowerCase()))}.${dayName(day) === 'oggi' ? who : ''}`;
  for (let i = 1; i < 8; i++) {
    const d = plusDays(day, i), xs = (w.days && w.days[toDate(d).getUTCDay()]) || [];
    if (xs.length) return `${cap(dayName(day))} non si porta fuori niente. Il prossimo è ${moment(d)}: ${list(xs.map(x => x.toLowerCase()))}.`;
  }
  return 'Nel calendario della raccolta non ci sono giorni impostati.';
}

function chores(D, r, which) {
  if (!D.sec.faccende) return OFF;
  const cs = D.chores || [];
  if (which) {
    const q = norm(which);
    const c = cs.find(x => norm(x.name) === q) || cs.find(x => norm(x.name).includes(q) || q.includes(norm(x.name)));
    if (!c) return `Non trovo la faccenda ${which}.`;
    const when = c.due ? (c.due <= todayRome() ? (c.due < todayRome() ? 'ed è in ritardo' : 'oggi') : dayName(c.due)) : '';
    return c.who ? `${cap(c.name)}: tocca a ${c.who}${when ? ', ' + when : ''}.` : `${cap(c.name)}${when ? ': ' + when : ''}.`;
  }
  const due = cs.filter(c => c.due && c.due <= r.to).filter(c => r.from === todayRome() ? true : c.due >= r.from);
  if (!due.length) return `${cap(rangeName(r))} non ci sono faccende da fare.`;
  return `${cap(rangeName(r))} ci sono da fare: ${list(due.map(c => c.name.toLowerCase() + (c.who ? `, tocca a ${c.who}` : '')))}.`;
}

function reminders(D) {
  if (!D.sec.promemoria) return OFF;
  const n = D.notes || [], t = D.todos || [];
  if (!n.length && !t.length) return 'Non ci sono promemoria né cose da fare di casa.';
  const due = x => (x.due ? `, ${x.due < todayRome() ? 'scaduto ' : 'entro '}${dayName(x.due)}${x.time ? ' ' + timeSay(x.time) : ''}` : '');
  const parts = [];
  if (n.length) parts.push(`${n.length === 1 ? 'Un promemoria' : n.length + ' promemoria'}: ${list(n.slice(0, 6).map(x => `${x.text}${x.to ? ' per ' + x.to : ''}${due(x)}`))}.`);
  if (t.length) parts.push(`${t.length === 1 ? 'Una cosa da fare' : t.length + ' cose da fare'}: ${list(t.slice(0, 6).map(x => x.text + due(x)))}.`);
  return parts.join(' ');
}

function bills(D, what) {
  if (!D.sec.bollette) return OFF;
  let b = D.bills || [];
  if (what) { const q = norm(what); b = b.filter(x => norm(x.what).includes(q)); }
  if (!b.length) return what ? `Non ci sono bollette ${what} da pagare.` : 'Non ci sono bollette in scadenza.';
  const t = todayRome();
  return cap(list(b.slice(0, 5).map(x => `${x.what} ${x.due < t ? 'è scaduta ' + dayName(x.due) : x.due === t ? 'scade oggi' : 'scade ' + dayName(x.due)}`))) + '.';
}

function money(D) {
  if (!D.sec.spese) return OFF;
  const m = D.money || [];
  if (!m.length) return 'Siete pari, nessuno deve niente a nessuno.';
  return cap(list(m.map(x => `${x.from} deve ${euro(x.amount)} a ${x.to}`))) + '.';
}

function summary(D, r) {
  const day = { from: r.from, to: r.from };
  const parts = [];
  if (D.sec.calendario) parts.push(agenda(D, day, { quiet: true }));
  if (D.sec.pasti) parts.push(meals(D, day, null, { quiet: true }));
  if (D.sec.faccende) {
    const w = D.waste && D.waste.days && D.waste.days[toDate(r.from).getUTCDay()];
    if (w && w.length) parts.push(waste(D, day));
    const c = chores(D, day); if (!/non ci sono/.test(c)) parts.push(c);
  }
  if (D.sec.bollette && r.from === todayRome()) {
    const soon = (D.bills || []).filter(x => daysBetween(r.from, x.due) <= 3);
    if (soon.length) parts.push(cap(list(soon.map(x => `${x.what} ${x.due < r.from ? 'è scaduta' : x.due === r.from ? 'scade oggi' : 'scade ' + dayName(x.due)}`))) + '.');
  }
  const txt = parts.filter(Boolean).join(' ');
  return txt || `${cap(dayName(r.from))} è una giornata tranquilla: niente in programma.`;
}

const HELP = `Puoi chiedermi, per esempio: cosa si mangia stasera, cosa c'è domani in calendario, cosa manca in dispensa, abbiamo il latte, cosa c'è nella lista della spesa, che sacco si porta fuori stasera, a chi tocca il bagno, quali promemoria ci sono, quando scade la bolletta della luce, oppure chi deve soldi a chi. Cosa vuoi sapere?`;

// ---------- smistamento ----------
export async function handle(ev) {
  const req = ev.request || {};
  const sys = (ev.context && ev.context.System) || {};
  const token = sys.user && sys.user.accessToken;
  if (req.type === 'SessionEndedRequest') return { version: '1.0', response: {} };

  const intent = req.intent || {};
  const name = req.type === 'LaunchRequest' ? 'Launch' : intent.name;
  if (name === 'AMAZON.StopIntent' || name === 'AMAZON.CancelIntent') return say('Ciao da Cheddy!');
  if (name === 'AMAZON.HelpIntent') return say(HELP, { reprompt: 'Cosa vuoi sapere sulla casa?' });

  if (!token) return say(`Per rispondere devo collegarmi alla tua casa. Apri l'app Alexa, vai sulla skill ${SKILL} e accedi con il tuo account SBIRULAPP.`, { link: true });

  let D;
  try { D = await loadSnapshot(token); }
  catch (e) {
    if (e.status === 401) return say(`Il collegamento con SBIRULAPP non è più valido. Riapri la skill ${SKILL} nell'app Alexa e accedi di nuovo.`, { link: true });
    if (e.status === 404) return say("Alexa è spenta per questa casa. Si accende dal menu profilo di SBIRULAPP, alla voce Alexa.");
    return say('Non riesco a raggiungere SBIRULAPP in questo momento. Riprova tra poco.');
  }
  D.sec = D.sec || {};
  const r = range(slot(intent, 'data'));

  switch (name) {
    case 'Launch': return say(`${summary(D, range(''))} Vuoi sapere altro?`, { reprompt: 'Puoi chiedermi cosa si mangia, cosa manca in dispensa o cosa c\'è in calendario.' });
    case 'RiepilogoIntent': return say(summary(D, r));
    case 'AgendaIntent': return say(agenda(D, r));
    case 'CompleanniIntent': return say(birthdays(D));
    case 'PastiIntent': {
      let meal = norm(slot(intent, 'pasto'));
      if (meal === 'stasera') meal = 'cena';
      if (!MEAL_ORDER.includes(meal)) meal = r.given ? '' : (hourRome() < 15 ? 'pranzo' : 'cena');
      if (!slot(intent, 'pasto') && !r.given) return say(meals(D, r, meal));
      return say(meals(D, r, meal || null));
    }
    case 'DispensaIntent': return say(pantry(D));
    case 'ListaSpesaIntent': return say(shopping(D));
    case 'ProdottoIntent': return say(product(D, slot(intent, 'prodotto')));
    case 'RaccoltaIntent': return say(waste(D, r));
    case 'FaccendeIntent': return say(chores(D, r, slot(intent, 'faccenda')));
    case 'PromemoriaIntent': return say(reminders(D));
    case 'BolletteIntent': return say(bills(D, slot(intent, 'bolletta')));
    case 'SpeseIntent': return say(money(D));
    default: return say("Non ho capito. Prova a chiedermi cosa si mangia stasera, o cosa manca in dispensa.", { reprompt: 'Cosa vuoi sapere?' });
  }
}


Deno.serve(async req => {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  try {
    if (req.method === 'POST' && path.endsWith('/skill')) return await skill(req);
    if (req.method === 'POST' && path.endsWith('/token')) return await token(req);
    if (req.method === 'GET' && path.endsWith('/data')) return await data(req);
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: 'server_error' }, 500);
  }
});
