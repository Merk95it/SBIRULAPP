// Sincronizzazione tra i telefoni della casa tramite Supabase.
//
// Ogni casa ha un codice segreto (24 caratteri). Dal codice il telefono ricava:
//  - l'identificativo della casa sul server (impronta SHA-256, il codice non viaggia mai);
//  - la chiave AES-GCM che cifra ogni voce prima dell'invio.
// Il server vede solo dati cifrati: nemmeno chi gestisce Supabase può leggerli.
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

  let st = read(K_STATE, null);    // { code, house, since, last }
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
  const active = () => !!(st && st.code) && configured();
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
      const base = await crypto.subtle.importKey('raw', enc.encode(st.code), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('sbirulapp-chiave-v1'), iterations: 150000, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    })();
    return keyP;
  }
  const rowId = async (store, id) => (await sha(`${st.code}|${store}|${id}`)).slice(0, 40);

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
  async function rpc(fn, body) {
    const c = cfg(), k = c.supabaseKey;
    const headers = { 'Content-Type': 'application/json', apikey: k };
    if (!k.startsWith('sb_')) headers.Authorization = 'Bearer ' + k; // chiavi "anon" vecchio stile
    const res = await fetch(c.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) {
      let msg = ''; try { msg = (await res.json()).message || ''; } catch (e) { /* ignora */ }
      throw new Error(`server ${res.status}${msg ? ': ' + msg : ''}`);
    }
    return res.json();
  }

  // ---------- Modifiche locali ----------
  function mark(store, id) {
    if (!active() || id == null) return;
    out[store + '|' + id] = new Date().toISOString();
    save(); schedule(1500);
  }
  DB.put = async (store, obj) => { const r = await raw.put(store, obj); mark(store, obj && obj.id); return r; };
  DB.del = async (store, id) => { await raw.del(store, id); mark(store, id); };
  // "Cancella tutto" o "Ricarica dati di prova": restano su questo telefono, che esce dalla casa.
  DB.clear = async store => {
    if (active()) { leaveLocal(); setTimeout(() => toast('Questo telefono è uscito dalla casa condivisa', 'thinking'), 400); }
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
    if (typeof load !== 'function') return;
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
      error = navigator.onLine ? (e.message || 'errore') : null;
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
  async function setCode(code) {
    st = { code, house: await sha('sbirulapp-casa|' + code), since: null, last: null };
    keyP = null;
  }
  async function create() {
    await setCode(newCode()); out = {};
    await markAll(); save(); startPolling();
    await run();
    if (error) throw new Error(error);
    return pretty(st.code);
  }
  // Controlla il codice senza toccare i dati locali: true se la casa esiste.
  async function probe(input) {
    const code = clean(input);
    if (code.length !== CODE_LEN) throw new Error('Il codice ha 24 caratteri: controlla di averlo copiato tutto.');
    const prev = st, prevKey = keyP;
    await setCode(code);
    const house = st.house;
    st = prev; keyP = prevKey;
    const rows = await rpc('sbirulapp_pull', { p_household: house, p_since: null });
    return { code, found: rows.length > 0 };
  }
  // mode 'replace' = questo telefono prende i dati della casa; 'merge' = aggiunge anche i suoi
  async function join(code, mode) {
    await setCode(clean(code)); out = {};
    if (mode === 'replace') for (const s of DB.stores) await raw.clear(s);
    else await markAll();
    save(); startPolling();
    await run();
    await refreshApp();
    if (error) throw new Error(error);
  }
  function leaveLocal() { st = null; out = {}; keyP = null; save(); clearInterval(poll); emit(); }

  function status() {
    if (!configured()) return { on: false, text: 'Server non ancora collegato' };
    if (!active()) return { on: false, text: 'Dati solo su questo telefono' };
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
    configured, active, status, create, probe, join, now: run,
    leave: () => leaveLocal(),
    code: () => (st ? pretty(st.code) : ''),
    pending: () => Object.keys(out).length,
    error: () => error, skipped: () => skipped,
    on: f => listeners.push(f)
  };
})();

// ---------- Interfaccia ----------
ICONS.sync = '<path d="M19.5 9A7.5 7.5 0 0 0 6 6.6L4.5 8"/><path d="M4.5 4v4h4"/><path d="M4.5 15A7.5 7.5 0 0 0 18 17.4l1.5-1.4"/><path d="M19.5 20v-4h-4"/>';

function openSyncSheet() {
  const s = Sync.status();
  if (!Sync.configured()) {
    openSheet(`<div class="sheet-head"><div><h3>Casa condivisa</h3><p class="lead">La sincronizzazione non è ancora collegata al server.</p></div>${ch('thinking', 'none', 90)}</div>
      <div class="card"><p>Serve un progetto Supabase gratuito. Quando le chiavi sono nel file <b>config.js</b>, qui potrai creare la casa ed entrarci dagli altri telefoni.</p></div>
      <button class="btn dark block" id="sy-close">Ok</button>`, sh => { sh.querySelector('#sy-close').onclick = closeSheet; });
    return;
  }
  if (!Sync.active()) {
    openSheet(`<div class="sheet-head"><div><h3>Casa condivisa</h3><p class="lead">Dispensa, lista, calendario, spese e chat uguali su tutti i telefoni di casa.</p></div>${ch('excited', 'none', 90)}</div>
      <div class="card"><h4>Sei il primo della casa?</h4>
        <p>Crea la casa: i dati di questo telefono diventano quelli di tutti. Poi invia il codice agli altri.</p>
        <button class="btn dark block" id="sy-create">${icon('plus')} Crea la casa</button></div>
      <div class="card"><h4>Hai ricevuto un codice?</h4>
        <label class="f"><span>Codice casa</span><input id="sy-code" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
        <button class="btn line block" id="sy-join">Entra nella casa</button></div>
      <p class="vmeta" style="margin:0 6px 12px">I dati viaggiano cifrati con il codice: chi non lo ha, compreso chi gestisce il server, non può leggerli. Tienilo solo tra voi.</p>`, sh => {
      sh.querySelector('#sy-create').onclick = async e => {
        e.target.disabled = true; e.target.textContent = 'Creo la casa…';
        try { await Sync.create(); toast('Casa creata', 'excited'); openSyncSheet(); }
        catch (err) { Sync.leave(); toast(/404|function/i.test(err.message) ? 'Il database non è pronto: manca supabase.sql' : 'Non riesco a raggiungere il server', 'worried'); openSyncSheet(); }
      };
      sh.querySelector('#sy-join').onclick = async e => {
        const btn = e.target; btn.disabled = true; btn.textContent = 'Controllo il codice…';
        try {
          const r = await Sync.probe(sh.querySelector('#sy-code').value);
          if (!r.found) { toast('Nessuna casa con questo codice', 'worried'); btn.disabled = false; btn.textContent = 'Entra nella casa'; return; }
          openJoinChoice(r.code);
        } catch (err) {
          toast(err.message.startsWith('Il codice') ? err.message : 'Non riesco a raggiungere il server', 'worried');
          btn.disabled = false; btn.textContent = 'Entra nella casa';
        }
      };
    });
    return;
  }
  const pend = Sync.pending();
  openSheet(`<div class="sheet-head"><div><h3>Casa condivisa</h3><p class="lead">${esc(s.text)}${pend ? ` · ${plural(pend, 'modifica', 'modifiche')} da inviare` : ''}</p></div>${ch(s.err ? 'worried' : 'happy', 'none', 90)}</div>
    ${s.err ? `<div class="card"><p>${esc(Sync.error())}. Riprovo da solo appena possibile.</p></div>` : ''}
    <div class="card"><h4>Codice della casa</h4>
      <p style="font-size:15.5px;font-weight:600;white-space:nowrap;overflow-x:auto">${esc(Sync.code())}</p>
      <p class="vmeta">Chi ha questo codice entra nella casa e vede tutti i dati. Mandalo solo a chi vive con te.</p>
      <div class="actions"><button class="btn line" id="sy-copy">Copia</button><button class="btn dark" id="sy-share">Invia</button></div></div>
    ${Sync.skipped() ? `<p class="vmeta" style="margin:0 6px 12px">${plural(Sync.skipped(), 'file troppo grande è rimasto', 'file troppo grandi sono rimasti')} solo su questo telefono.</p>` : ''}
    <button class="btn line block" id="sy-now">${icon('sync')} Sincronizza ora</button>
    <button class="btn danger block" id="sy-leave" style="margin-top:10px">Esci dalla casa</button>
    <button class="btn dark block" id="sy-close" style="margin-top:10px">Fatto</button>`, sh => {
    const msg = `Entra nella nostra casa su SBIRULAPP.\n1) Apri ${location.origin + location.pathname}\n2) Installa: Condividi > Aggiungi alla schermata Home\n3) Nell'app tocca la tua foto in alto > Casa condivisa > incolla il codice:\n${Sync.code()}`;
    sh.querySelector('#sy-copy').onclick = async () => {
      try { await navigator.clipboard.writeText(Sync.code()); toast('Codice copiato', 'wink'); } catch (e) { toast('Copia non riuscita', 'worried'); }
    };
    sh.querySelector('#sy-share').onclick = async () => {
      if (navigator.share) { try { await navigator.share({ text: msg }); } catch (e) { /* annullato */ } }
      else { try { await navigator.clipboard.writeText(msg); toast('Messaggio copiato', 'wink'); } catch (e) { /* ignora */ } }
    };
    sh.querySelector('#sy-now').onclick = async () => { await Sync.now(); openSyncSheet(); };
    sh.querySelector('#sy-leave').onclick = async () => {
      if (!(await ask('Uscire dalla casa? I dati restano su questo telefono ma non si aggiornano più con gli altri.', 'Esci', true, 'worried'))) { openSyncSheet(); return; }
      Sync.leave(); toast('Sei uscito dalla casa', 'sleepy');
    };
    sh.querySelector('#sy-close').onclick = closeSheet;
  });
}

function openJoinChoice(code) {
  openSheet(`<div class="sheet-head"><div><h3>Casa trovata</h3><p class="lead">Cosa faccio con i dati che ci sono già su questo telefono?</p></div>${ch('excited', 'none', 90)}</div>
    <button class="btn dark block" id="jc-replace">Usa solo i dati della casa</button>
    <p class="vmeta" style="margin:6px 6px 14px">Consigliato. I dati di prova e quelli di questo telefono vengono sostituiti.</p>
    <button class="btn line block" id="jc-merge">Unisci anche i miei</button>
    <p class="vmeta" style="margin:6px 6px 14px">Aggiunge alla casa anche quello che hai inserito qui (potresti vedere doppioni).</p>
    <button class="btn line block" id="jc-cancel">Annulla</button>`, sh => {
    const go = async mode => {
      sh.querySelectorAll('button').forEach(b => { b.disabled = true; });
      sh.querySelector(mode === 'replace' ? '#jc-replace' : '#jc-merge').textContent = 'Scarico i dati della casa…';
      try {
        await Sync.join(code, mode);
        toast('Sei entrato nella casa', 'excited');
        if (typeof openProfileMenu === 'function') openProfileMenu(); else closeSheet();
      } catch (e) { toast('Scaricamento interrotto, riprovo da solo', 'worried'); closeSheet(); }
    };
    sh.querySelector('#jc-replace').onclick = () => go('replace');
    sh.querySelector('#jc-merge').onclick = () => go('merge');
    sh.querySelector('#jc-cancel').onclick = openSyncSheet;
  });
}
