// Alexa: la skill "Casa Cheddy" risponde sulle cose di casa.
//
// Alexa non riceve mai la chiave della casa. Se in una casa si accende Alexa, il telefono prepara
// una copia a parte, solo con le sezioni scelte nel menu, e la manda al server (sbirulapp_alexa_put).
// Mai dentro: documenti e file, importi delle bollette, scontrini, chat, spese nascoste e cose da fare personali.
// Delle bollette Alexa sa solo cosa scade e quando.
// Impostazioni condivise nella casa: settings { id: 'alexa', on, sec: { calendario, faccende, pasti, dispensa, promemoria, bollette, spese } }
'use strict';

ICONS.alexa = '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 15.5c.9-3.6 2-6 3.5-7.5 1.5 1.5 2.6 3.9 3.5 7.5M9.6 12.6h4.8"/>';

const Alexa = (() => {
  const SKILL = 'Casa Cheddy';
  const SECS = [
    ['calendario', 'Calendario', 'Impegni e compleanni'],
    ['faccende', 'Faccende e raccolta', 'A chi tocca e quale sacco portare fuori'],
    ['pasti', 'Pasti e dieta', 'Cosa si mangia, dal piano pasti'],
    ['dispensa', 'Dispensa e lista spesa', 'Cosa manca, cosa sta finendo, cosa comprare'],
    ['promemoria', 'Promemoria e cose da fare', 'Solo quelli di casa, non le tue cose personali'],
    ['bollette', 'Scadenze bollette', 'Solo cosa scade e quando, niente importi né documenti'],
    ['spese', 'Conti di casa', 'Chi deve quanto a chi (senza spese nascoste)']
  ];
  const K_LINK = 'sbirulapp-alexa-link', K_SENT = 'sbirulapp-alexa-sent';
  const REDIRECT_OK = /^https:\/\/(layla\.amazon\.com|pitangui\.amazon\.com|alexa\.amazon\.co\.jp)\//;
  const REFRESH_MS = 6 * 3600 * 1000;   // anche senza modifiche, ogni 6 ore (le date "oggi/domani" scorrono)

  let timer = null, started = false, busy = false;

  const cfg = () => (S.settings && S.settings.alexa) || { id: 'alexa', on: false, sec: {} };
  const secOn = k => cfg().sec[k] !== false;
  const isOn = () => !!cfg().on;
  const ready = () => typeof Sync !== 'undefined' && Sync.active() && Sync.houseId();

  // ---------- Collegamento dall'app Alexa ----------
  // Amazon apre l'app con ?client_id=..&redirect_uri=..&state=..&response_type=code
  (() => {
    const q = new URLSearchParams(location.search);
    const redirect = q.get('redirect_uri');
    if (!redirect || !q.get('state') || q.get('response_type') !== 'code') return;
    try { sessionStorage.setItem(K_LINK, JSON.stringify({ redirect, state: q.get('state') })); } catch (e) { /* ignora */ }
    history.replaceState(null, '', location.pathname + location.hash);
  })();
  function pendingLink() { try { return JSON.parse(sessionStorage.getItem(K_LINK) || 'null'); } catch (e) { return null; } }
  function clearLink() { try { sessionStorage.removeItem(K_LINK); } catch (e) { /* ignora */ } }
  function backToAlexa(link, params) {
    clearLink();
    const u = new URL(link.redirect);
    u.searchParams.set('state', link.state);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    location.href = u.href;
  }

  function openLinkSheet() {
    const link = pendingLink(); if (!link) return;
    if (!REDIRECT_OK.test(link.redirect)) { clearLink(); toast('Collegamento Alexa non valido', 'worried'); return; }
    if (!ready()) {
      openSheet(`<div class="sheet-head"><div><h3>Collega Alexa</h3><p class="lead">Per collegare Alexa serve una casa condivisa e internet.</p></div>${ch('worried', 'none', 90)}</div>
        <button class="btn dark block" id="al-x">Chiudi</button>`, sh => { sh.querySelector('#al-x').onclick = () => { closeSheet(); backToAlexa(link, { error: 'access_denied' }); }; });
      return;
    }
    const on = SECS.filter(([k]) => secOn(k));
    openSheet(`<div class="sheet-head"><div><h3>Collegare Alexa a ${esc(Sync.houseName())}?</h3><p class="lead">Alexa potrà rispondere su queste cose di casa. Le puoi cambiare quando vuoi dal menu profilo, alla voce Alexa.</p></div>${ch('excited', 'none', 90)}</div>
      <div class="card" style="padding:10px 16px">${on.map(([, t, d]) => `<div style="padding:6px 0"><div class="vname">${esc(t)}</div><div class="vmeta">${esc(d)}</div></div>`).join('') || '<p class="vmeta">Nessuna sezione scelta.</p>'}</div>
      <p class="vmeta" style="margin:-4px 6px 12px">Alexa non vede mai documenti, importi delle bollette, scontrini, chat e le tue cose da fare personali.</p>
      <div class="actions"><button class="btn line" id="al-no">Annulla</button><button class="btn dark" id="al-yes">Collega</button></div>`, sh => {
      sh.querySelector('#al-no').onclick = () => { closeSheet(); backToAlexa(link, { error: 'access_denied' }); };
      sh.querySelector('#al-yes').onclick = async () => {
        const b = sh.querySelector('#al-yes'); b.disabled = true; b.textContent = 'Collego…';
        try {
          if (!isOn()) await setCfg({ on: true });
          await push(true);
          const code = randomCode();
          await Auth.rpc('sbirulapp_alexa_code', { p_house: Sync.houseId(), p_code_hash: await sha(code), p_redirect: link.redirect });
          backToAlexa(link, { code });
        } catch (e) {
          b.disabled = false; b.textContent = 'Collega';
          toast(e.offline ? 'Serve internet per collegare Alexa' : (e.message || 'Collegamento non riuscito'), 'worried');
        }
      };
    });
  }

  const enc = new TextEncoder();
  async function sha(s) {
    const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }
  function randomCode() {
    const b = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }

  // ---------- Copia per Alexa ----------
  const name = id => ((S.profiles || []).find(p => p.id === id) || {}).name || '';
  function build() {
    const today = new Date(), t0 = ymd(today);
    const out = { v: 1, people: (S.profiles || []).map(p => p.name), sec: {} };
    for (const [k] of SECS) out.sec[k] = secOn(k);

    if (secOn('calendario')) {
      out.events = [];
      for (let i = 0; i < 60; i++) {
        const ds = ymd(addDays(today, i));
        for (const e of eventsOn(ds)) {
          const bday = e.kind === 'birthday';
          out.events.push({ d: ds, t: e.start || '', end: e.end || '', title: e.title, who: bday ? '' : whoName(e.who), bday, age: bday ? bdayAge(e, ds) : 0 });
        }
      }
    }
    if (secOn('faccende')) {
      out.chores = (S.chores || []).map(ch_ => ({ name: ch_.name, due: ch_.due || '', who: name(choreWho(ch_)), every: ch_.every || 0 }));
      const w = wasteCfg(), days = {};
      for (let d = 0; d < 7; d++) days[d] = ((w.days || {})[d] || []).map(id => (wasteType(id) || [])[1]).filter(Boolean);
      const wc = wasteChore();
      out.waste = { days, when: w.when || 'sera', who: wc ? name(choreWho(wc)) : '' };
    }
    if (secOn('pasti')) {
      const last = ymd(addDays(today, 14));
      out.meals = Object.values(S.plan || {}).map(p => {
        const [d, meal, who] = String(p.id).split('|');
        const r = recipeById(p.recipeId);
        return r && d >= t0 && d <= last ? { d, meal, who: who ? name(who) : '', name: r.name } : null;
      }).filter(Boolean);
    }
    if (secOn('dispensa')) {
      out.pantry = (S.items || []).map(i => ({ n: i.name, s: i.status }));
      out.list = [...toBuy().map(i => i.name), ...(S.extras || []).filter(e => !e.done).map(e => e.name)];
    }
    if (secOn('promemoria')) {
      out.notes = (S.notes || []).filter(n => !n.done).map(n => ({ text: n.text, to: n.to === 'all' ? '' : name(n.to), from: name(n.author), due: n.due || '', time: n.time || '' }));
      out.todos = (S.todos || []).filter(t => t.scope === 'shared' && !t.done).map(t => ({ text: t.text, due: t.due || '', time: t.time || '' }));
    }
    if (secOn('bollette')) {
      // solo cosa e quando: niente importi, file o note
      const BILL = { luce: 'la bolletta della luce', gas: 'la bolletta del gas', acqua: "la bolletta dell'acqua", internet: 'la bolletta di internet', rifiuti: 'la tassa rifiuti', condominio: 'le spese condominiali' };
      out.bills = (S.docs || []).filter(d => d.due && !d.paid).map(d => ({ what: BILL[d.tag] || d.title || 'una bolletta', due: d.due }))
        .sort((a, b) => a.due.localeCompare(b.due));
    }
    if (secOn('spese') && typeof settlements === 'function') {
      out.money = settlements().map(s => ({ from: s.debtor.name, to: s.creditor.name, amount: s.amount }));
    }
    return out;
  }

  async function push(force) {
    if (!ready() || !isOn() || busy) return;
    if (!navigator.onLine) return;
    busy = true;
    try {
      const data = build();
      const txt = JSON.stringify(data);
      const key = Sync.houseId() + '|' + (await sha(txt));
      let sent = null; try { sent = JSON.parse(localStorage.getItem(K_SENT) || 'null'); } catch (e) { /* ignora */ }
      if (!force && sent && sent.key === key && Date.now() - sent.at < REFRESH_MS) return;
      data.at = new Date().toISOString();
      await Auth.rpc('sbirulapp_alexa_put', { p_house: Sync.houseId(), p_data: data });
      try { localStorage.setItem(K_SENT, JSON.stringify({ key, at: Date.now() })); } catch (e) { /* ignora */ }
    } catch (e) { /* riprovo al prossimo giro */ } finally { busy = false; }
  }
  const schedule = (ms = 3000) => { clearTimeout(timer); timer = setTimeout(() => push(false), ms); };

  async function setCfg(patch) {
    const c = { ...cfg(), ...patch, sec: { ...cfg().sec, ...(patch.sec || {}) }, id: 'alexa' };
    await DB.put('settings', c);
    S.settings.alexa = c;
  }

  // ---------- Menu profilo ----------
  function menuHTML() {
    if (!(typeof Sync !== 'undefined' && Sync.hasHouse())) {
      return `<p class="vmeta" style="margin:4px 6px 12px">Alexa funziona con una casa condivisa: accedi con il tuo account e crea o entra in una casa.</p>`;
    }
    const on = isOn();
    return `<div class="card" style="padding:6px 16px">
        <label class="toggle"><span><b>Alexa può rispondere</b><span class="vmeta">Per tutta la casa “${esc(Sync.houseName())}”</span></span><input type="checkbox" data-ax="on" ${on ? 'checked' : ''}><i></i></label>
        ${SECS.map(([k, t, d]) => `<label class="toggle ${on ? '' : 'off'}"><span><b>${t}</b><span class="vmeta">${d}</span></span><input type="checkbox" data-axs="${k}" ${secOn(k) ? 'checked' : ''} ${on ? '' : 'disabled'}><i></i></label>`).join('')}
      </div>
      <p class="vmeta" style="margin:-4px 6px 8px">Alexa non vede mai documenti, importi delle bollette, scontrini, chat, spese nascoste e cose da fare personali.</p>
      <p class="vmeta" style="margin:0 6px 8px" id="ax-status">${on ? 'Controllo…' : ''}</p>
      <div class="card" style="padding:12px 16px"><div class="vname">Come si collega</div>
        <div class="vmeta">Nell’app Alexa apri Altro → Skill e giochi, cerca “${SKILL}”, tocca Attiva e accedi con il tuo account SBIRULAPP. Poi prova: “Alexa, chiedi a ${SKILL.toLowerCase()} cosa si mangia stasera”.</div></div>
      ${on ? `<button class="btn danger block" id="ax-off" style="margin:0 0 12px">Scollega tutti i dispositivi Alexa</button>` : ''}`;
  }
  function bindMenu(sh, reopen) {
    const st = sh.querySelector('#ax-status');
    if (st && isOn() && ready()) {
      Auth.rpc('sbirulapp_alexa_status', { p_house: Sync.houseId() }).then(rows => {
        const r = rows && rows[0]; if (!r || !st.isConnected) return;
        const when = r.updated_at ? new Date(r.updated_at).toLocaleString('it-IT', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
        st.textContent = `${r.devices ? (r.devices === 1 ? 'Collegata a 1 account Alexa' : `Collegata a ${r.devices} account Alexa`) : 'Nessun account Alexa collegato'}${when ? ` · dati aggiornati ${when}` : ''}`;
      }).catch(() => { if (st.isConnected) st.textContent = 'Serve internet per vedere lo stato.'; });
    }
    const master = sh.querySelector('[data-ax="on"]');
    if (master) master.onchange = async () => {
      if (master.checked) {
        await setCfg({ on: true });
        await push(true);
        toast('Alexa attiva per la casa', 'excited');
      } else {
        if (!(await ask('Spegnere Alexa per tutta la casa? I dati preparati per Alexa vengono cancellati e tutti i dispositivi Alexa scollegati.', 'Spegni', true, 'worried'))) { reopen(); return; }
        try { await Auth.rpc('sbirulapp_alexa_off', { p_house: Sync.houseId() }); }
        catch (e) { toast(e.offline ? 'Serve internet per spegnere Alexa' : e.message, 'worried'); reopen(); return; }
        await setCfg({ on: false });
        try { localStorage.removeItem(K_SENT); } catch (e) { /* ignora */ }
        toast('Alexa spenta', 'wink');
      }
      reopen();
    };
    sh.querySelectorAll('[data-axs]').forEach(box => box.onchange = async () => {
      await setCfg({ sec: { [box.dataset.axs]: box.checked } });
      push(true);
    });
    const off = sh.querySelector('#ax-off');
    if (off) off.onclick = () => { const m = sh.querySelector('[data-ax="on"]'); m.checked = false; m.onchange(); };
  }

  // ---------- Avvio ----------
  function start() {
    if (started) return; started = true;
    const put = DB.put, del = DB.del;
    DB.put = async (store, obj) => { const r = await put(store, obj); if (isOn()) schedule(); return r; };
    DB.del = async (store, id) => { await del(store, id); if (isOn()) schedule(); };
    if (typeof Sync !== 'undefined') Sync.on(() => { if (isOn()) schedule(5000); });
    setInterval(() => { if (document.visibilityState === 'visible' && isOn()) push(false); }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isOn()) schedule(2000); });
    window.addEventListener('online', () => { if (isOn()) schedule(2000); });
    schedule(4000);
    if (pendingLink()) setTimeout(openLinkSheet, 600);
  }

  return { start, menuHTML, bindMenu, push, build, SKILL };
})();
