// Sincronizzazione tra i telefoni della casa tramite Supabase.
//
// Si entra con un account (auth.js). Ogni casa ha un id e una chiave segreta che vedono solo i membri:
// con la chiave il telefono cifra ogni voce (AES-GCM) prima di inviarla.
// Si lavora sempre offline sul telefono; le modifiche partono appena c'è rete.
'use strict';

const Sync = (() => {
  const K_STATE = 'sbirulapp-sync', K_OUT = 'sbirulapp-outbox';
  const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CODE_LEN = 24;
  const PAGE = 2000;               // righe per pagina di download (come nel server)
  const MAX_BATCH = 1500000;       // circa 1,5 MB per invio
  const MAX_ROWS = 200;
  const MAX_ROW = 9000000;         // voci più grandi (es. PDF enormi) restano solo sul telefono
  const POLL_MS = 20000;

  const raw = { put: DB.put, del: DB.del, clear: DB.clear };
  const cfg = () => window.SBIRULAPP_CONFIG || {};
  const configured = () => !!(cfg().supabaseUrl && cfg().supabaseKey);

  let st = read(K_STATE, null);    // { house, name, invite, secret, uid, since, last }
  if (st && !st.secret) st = null; // vecchia casa a codice (prima degli account)
  let out = read(K_OUT, {});       // 'store|id' -> ISO della modifica
  let keyP = null, timer = null, busy = false, again = false, poll = null;
  let error = null, skipped = 0, listeners = [];
  const echo = {};                 // ciò che ho appena inviato: al ritorno non serve riapplicarlo

  function read(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function save() {
    try {
      if (st) localStorage.setItem(K_STATE, JSON.stringify(st)); else localStorage.removeItem(K_STATE);
      localStorage.setItem(K_OUT, JSON.stringify(out));
    } catch (e) { /* storage pieno */ }
  }
  let appReady = false;
  const hasHouse = () => !!(st && st.house && configured() && Auth.uid() && st.uid === Auth.uid());
  const active = () => hasHouse() && !!Auth.session();
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { /* ignora */ } });

  // ---------- Codice casa ----------
  function newCode() {
    const b = crypto.getRandomValues(new Uint8Array(CODE_LEN));
    return Array.from(b, x => ALPH[x % 32]).join('');
  }
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pretty = c => ((c || '').match(/.{1,4}/g) || []).join('-');

  const enc = new TextEncoder(), dec = new TextDecoder();
  const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

  function key() {
    if (!keyP) keyP = (async () => {
      const base = await crypto.subtle.importKey('raw', enc.encode(st.secret), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('sbirulapp-chiave-v1'), iterations: 150000, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    })();
    return keyP;
  }
  const rowId = async (store, id) => (await sha(`${st.secret}|${store}|${id}`)).slice(0, 40);

  // ---------- Cifratura ----------
  function b64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(s), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function pack(obj) {
    const o = { ...obj };
    for (const k of Object.keys(o)) if (o[k] instanceof Blob) o[k] = { __blob: await blobToDataUrl(o[k]), type: o[k].type };
    return o;
  }
  function unpack(o) {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (v && typeof v === 'object' && typeof v.__blob === 'string') {
        const s = v.__blob; o[k] = new Blob([unb64(s.slice(s.indexOf(',') + 1))], { type: v.type || 'application/octet-stream' });
      }
    }
    return o;
  }
  async function seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), enc.encode(JSON.stringify(obj))));
    const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12);
    return b64(all);
  }
  async function unseal(s) {
    const all = unb64(s);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, await key(), all.subarray(12));
    return JSON.parse(dec.decode(pt));
  }

  // ---------- Server ----------
  const rpc = (fn, body) => Auth.rpc(fn, body);

  // ---------- Modifiche locali ----------
  function mark(store, id) {
    if (!active() || id == null) return;
    out[store + '|' + id] = new Date().toISOString();
    save(); schedule(1500);
  }
  DB.put = async (store, obj) => { const r = await raw.put(store, obj); mark(store, obj && obj.id); return r; };
  DB.del = async (store, id) => { await raw.del(store, id); mark(store, id); };
  // "Cancella tutto" o "Ricarica dati di prova": restano su questo telefono, che esce dalla casa.
  // "Cancella da questo telefono": la prossima sincronizzazione riscarica tutto dalla casa.
  DB.clear = async store => {
    if (st) { st.since = null; out = {}; save(); }
    return raw.clear(store);
  };

  async function markAll() {
    const ts = new Date().toISOString();
    for (const s of DB.stores) for (const r of await DB.all(s)) out[s + '|' + r.id] = ts;
    save();
  }

  // ---------- Invio ----------
  async function push() {
    const keys = Object.keys(out);
    let rows = [], sent = [], size = 0;
    const flush = async () => {
      if (!rows.length) return;
      await rpc('sbirulapp_push', { p_household: st.house, p_rows: rows });
      for (const [k, ts] of sent) { echo[k] = ts; if (out[k] === ts) delete out[k]; }
      save(); rows = []; sent = []; size = 0;
    };
    for (const k of keys) {
      const ts = out[k]; if (!ts) continue;
      const i = k.indexOf('|'), store = k.slice(0, i), id = k.slice(i + 1);
      if (!DB.stores.includes(store)) { delete out[k]; continue; }
      const obj = await DB.get(store, id);
      const data = await seal(obj ? await pack(obj) : { __deleted: true, id });
      if (data.length > MAX_ROW) { delete out[k]; skipped++; continue; }
      if (rows.length && (size + data.length > MAX_BATCH || rows.length >= MAX_ROWS)) await flush();
      rows.push({ store, id: await rowId(store, id), data, client_ts: ts });
      sent.push([k, ts]); size += data.length;
    }
    await flush();
  }

  // ---------- Download ----------
  async function pull(since) {
    let changed = 0, rows;
    do {
      rows = await rpc('sbirulapp_pull', { p_household: st.house, p_since: since || null });
      for (const r of rows) {
        if (!DB.stores.includes(r.store) || typeof r.data !== 'string') continue;
        let obj; try { obj = await unseal(r.data); } catch (e) { continue; }
        const k = r.store + '|' + obj.id;
        if (out[k] && out[k] > r.client_ts) continue; // la mia modifica è più recente
        if (echo[k] === r.client_ts) { delete echo[k]; continue; } // è la mia, appena inviata
        if (obj.__deleted) await raw.del(r.store, obj.id);
        else await raw.put(r.store, unpack(obj));
        changed++;
      }
      if (rows.length) since = rows[rows.length - 1].server_ts;
    } while (rows.length >= PAGE);
    return { since, changed };
  }

  async function refreshApp() {
    if (typeof load !== 'function' || !appReady) return;
    await load();
    if (typeof refreshHeader === 'function') refreshHeader();
    if (typeof render === 'function') render();
    if (typeof Chat !== 'undefined' && Chat.refresh) Chat.refresh();
    if (typeof checkNotifications === 'function') checkNotifications();
  }

  // ---------- Ciclo ----------
  async function run() {
    if (!active() || !navigator.onLine) return;
    if (busy) { again = true; return; }
    busy = true; emit();
    try {
      await push();
      const r = await pull(st.since);
      if (!st) return;
      st.since = r.since; st.last = new Date().toISOString(); error = null; save();
      if (r.changed) await refreshApp();
    } catch (e) {
      error = e.offline || !navigator.onLine ? null : (e.message || 'errore');
      if (/più parte di questa casa/.test(error || '')) { forgetLocal(); error = 'Non fai più parte di questa casa'; }
    } finally {
      busy = false; emit();
      if (again) { again = false; schedule(300); }
    }
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(run, ms); }
  function startPolling() {
    clearInterval(poll);
    if (active()) poll = setInterval(() => { if (document.visibilityState === 'visible') run(); }, POLL_MS);
  }

  // ---------- Casa ----------
  const newInvite = () => newCode().slice(0, 12);
  // Collega questo telefono a una casa. mode 'replace' = prende solo i dati della casa; 'merge' = porta anche i suoi
  async function attach(h, mode) {
    st = { house: h.id, name: h.name, invite: h.invite, secret: h.secret, uid: Auth.uid(), since: null, last: null };
    keyP = null; out = {};
    if (mode === 'replace') for (const s_ of DB.stores) await raw.clear(s_);
    else await markAll();
    save(); startPolling();
    await run();
    if (error) throw new Error(error);
    await refreshApp();
  }
  async function createHouse(name, mode) {
    const rows = await rpc('sbirulapp_create_house', { p_name: name, p_secret: newCode() + newCode(), p_invite: newInvite() });
    await attach(rows[0], mode || 'replace');
  }
  async function joinHouse(invite, mode) {
    const rows = await rpc('sbirulapp_join', { p_invite: invite });
    await attach(rows[0], mode);
  }
  async function renewInvite() {
    const inv = await rpc('sbirulapp_new_invite', { p_house: st.house, p_invite: newInvite() });
    st.invite = inv; save(); emit();
    return inv;
  }
  async function members() { return rpc('sbirulapp_members', { p_house: st.house }); }
  async function leaveHouse() {
    await rpc('sbirulapp_leave', { p_house: st.house });
    await forget();
  }
  function forgetLocal() { st = null; out = {}; keyP = null; save(); clearInterval(poll); emit(); }
  // Esce da questo telefono: toglie dati locali e stato (restano nella casa sul server)
  async function forget() {
    forgetLocal();
    for (const s_ of DB.stores) await raw.clear(s_);
  }
  const inviteLink = () => (st ? `${location.origin}${location.pathname}?invito=${st.invite}` : '');

  function status() {
    if (!configured()) return { on: false, text: 'Server non ancora collegato' };
    if (!hasHouse()) return { on: false, text: 'Dati solo su questo telefono' };
    if (!Auth.session()) return { on: true, err: true, text: 'Accedi di nuovo per sincronizzare' };
    const n = Object.keys(out).length;
    if (busy) return { on: true, text: 'Sincronizzo…' };
    if (error) return { on: true, err: true, text: 'Non riesco a sincronizzare' };
    if (!navigator.onLine) return { on: true, text: n ? `Offline, ${plural(n, 'modifica', 'modifiche')} da inviare` : 'Offline' };
    if (!st.last) return { on: true, text: 'In attesa' };
    const t = new Date(st.last);
    return { on: true, text: `Sincronizzata alle ${t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` };
  }

  // ---------- Avvio ----------
  window.addEventListener('online', () => schedule(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(300); });
  window.addEventListener('DOMContentLoaded', () => { if (active()) { startPolling(); schedule(2500); } });

  return {
    configured, active, hasHouse, status, attach, createHouse, joinHouse, renewInvite, members, leaveHouse, forget, now: run,
    houseName: () => (st ? st.name : ''), houseId: () => (st ? st.house : null), invite: () => (st ? st.invite : ''), inviteLink,
    started: () => { appReady = true; },
    pending: () => Object.keys(out).length,
    error: () => error, skipped: () => skipped,
    on: f => listeners.push(f)
  };
})();

// ---------- Interfaccia ----------
ICONS.sync = '<path d="M19.5 9A7.5 7.5 0 0 0 6 6.6L4.5 8"/><path d="M4.5 4v4h4"/><path d="M4.5 15A7.5 7.5 0 0 0 18 17.4l1.5-1.4"/><path d="M19.5 20v-4h-4"/>';

function qrSvg(text) {
  if (typeof qrcode !== 'function') return '';
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag(6, 2);
}

// Condividi la casa: QR code, link da copiare o inviare, persone nella casa
function openShareSheet() {
  if (!Sync.hasHouse()) { toast('Prima entra o crea una casa', 'thinking'); return; }
  const s = Sync.status(), link = Sync.inviteLink(), pend = Sync.pending();
  openSheet(`<div class="sheet-head"><div><h3>${esc(Sync.houseName())}</h3><p class="lead">${esc(s.text)}${pend ? ` · ${plural(pend, 'modifica', 'modifiche')} da inviare` : ''}</p></div>${ch(s.err ? 'worried' : 'excited', 'none', 90)}</div>
    ${s.err && Sync.error() ? `<div class="card"><p>${esc(Sync.error())}. Riprovo da solo appena possibile.</p></div>` : ''}
    <div class="card"><h4>Condividi la casa</h4>
      <p class="vmeta" style="margin-top:0">Chi vive con te inquadra il QR con la fotocamera dell’iPhone, oppure apre il link. Crea il suo account ed entra: da quel momento vedete gli stessi dati.</p>
      <div class="share-qr">${qrSvg(link)}</div>
      <div class="share-link">${esc(link)}</div>
      <p class="vmeta">Codice invito: <b>${esc(Sync.invite())}</b></p>
      <div class="actions"><button class="btn line" id="sh-copy">Copia link</button><button class="btn dark" id="sh-share">Condividi</button></div></div>
    <div class="sub">Account nella casa</div>
    <div class="card" id="sh-members" style="padding:10px 16px"><p class="vmeta" style="margin:6px 0">Carico…</p></div>
    ${Sync.skipped() ? `<p class="vmeta" style="margin:0 6px 12px">${plural(Sync.skipped(), 'file troppo grande è rimasto', 'file troppo grandi sono rimasti')} solo su questo telefono.</p>` : ''}
    <button class="btn line block" id="sh-now">${icon('sync')} Sincronizza ora</button>
    <button class="btn line block" id="sh-new" style="margin-top:10px">Nuovo link (quello vecchio smette di funzionare)</button>
    <button class="btn danger block" id="sh-leave" style="margin-top:10px">Esci dalla casa</button>
    <button class="btn dark block" id="sh-close" style="margin-top:10px">Fatto</button>`, sh => {
    const msg = `Entra nella nostra casa "${Sync.houseName()}" su SBIRULAPP: apri il link in Safari, crea il tuo account e poi aggiungi l'app alla schermata Home.`;
    sh.querySelector('#sh-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast('Link copiato', 'wink'); } catch (e) { toast('Copia non riuscita', 'worried'); }
    };
    sh.querySelector('#sh-share').onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: 'SBIRULAPP', text: msg, url: link }); } catch (e) { /* annullato */ } }
      else { try { await navigator.clipboard.writeText(msg + '\n' + link); toast('Messaggio copiato', 'wink'); } catch (e) { /* ignora */ } }
    };
    Sync.members().then(ms => {
      const box = sh.querySelector('#sh-members'); if (!box) return;
      box.innerHTML = ms.map(m => `<div class="vname" style="padding:6px 0">@${esc(m.username)}${m.username === Auth.username() ? ' <span class="vmeta">(tu)</span>' : ''}</div>`).join('');
    }).catch(() => { const box = sh.querySelector('#sh-members'); if (box) box.innerHTML = '<p class="vmeta" style="margin:6px 0">Serve internet per vedere chi c’è.</p>'; });
    sh.querySelector('#sh-now').onclick = async () => { await Sync.now(); openShareSheet(); };
    sh.querySelector('#sh-new').onclick = async () => {
      if (!(await ask('Creare un nuovo link di invito? Chi ha quello vecchio non potrà più usarlo per entrare (chi è già dentro resta).', 'Nuovo link'))) { openShareSheet(); return; }
      try { await Sync.renewInvite(); toast('Nuovo link pronto', 'excited'); } catch (e) { toast(e.message, 'worried'); }
      openShareSheet();
    };
    sh.querySelector('#sh-leave').onclick = async () => {
      if (!(await ask('Uscire dalla casa? Su questo telefono i dati della casa spariscono. Se sei l’ultimo, la casa viene cancellata con tutti i dati.', 'Esci dalla casa', true, 'worried'))) { openShareSheet(); return; }
      try { await Sync.leaveHouse(); location.reload(); } catch (e) { toast(e.message, 'worried'); }
    };
    sh.querySelector('#sh-close').onclick = closeSheet;
  });
}
const openSyncSheet = openShareSheet;
