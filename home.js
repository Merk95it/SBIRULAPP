// SBIRULAPP: riepilogo della home, profilo di chi usa il telefono, notifiche.
'use strict';

ICONS.bell = '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>';

// ---------- Chi usa questo telefono ----------
function meId() {
  let id = null;
  try { id = localStorage.getItem('sbirulapp-me'); } catch (e) { /* ignora */ }
  const ps = S.profiles || [];
  return ps.some(p => p.id === id) ? id : (ps[0] || {}).id;
}
const me = () => (S.profiles || []).find(p => p.id === meId());

function avatarHTML(p, size = 48) {
  if (p && p.photo) return `<img src="${esc(p.photo)}" alt="${esc(p.name)}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover">`;
  return Cheddy({ mood: 'happy', size: Math.round(size * 1.15), label: p ? p.name : 'Cheddy' });
}

function refreshHeader() {
  const p = me();
  $('#hello').textContent = p ? `Ciao ${p.name}!` : 'Ciao!';
  const av = $('#avatar');
  av.innerHTML = avatarHTML(p, 48);
  av.classList.toggle('has-photo', !!(p && p.photo));
}

// ---------- Riepilogo (in cima alla home) ----------
function homeHTML() {
  const today = ymd(new Date());
  const p = me();
  const evs = typeof eventsOn === 'function' ? eventsOn(today) : [];
  const meals = (typeof MEALS !== 'undefined' ? MEALS : []).map(([m, l]) => { const e = S.plan[`${today}|${m}`]; const r = e && recipeById(e.recipeId); return r ? { l, r } : null; }).filter(Boolean);
  const buy = toBuy().length + S.extras.filter(e => !e.done).length;
  const est = toBuy().reduce((s, i) => s + ((lastPrice(prefOf(i)) || {}).price || 0), 0);
  const myChores = (S.chores || []).filter(c => c.due <= today && choreWho(c) === (p && p.id));
  const month = today.slice(0, 7);
  const spent = (typeof visibleExpenses === 'function' ? visibleExpenses() : S.expenses || []).filter(e => e.date.slice(0, 7) === month && e.category !== 'saldo').reduce((s, e) => s + e.amount, 0);
  const debt = typeof debtLine === 'function' ? debtLine() : null;
  const out = S.items.filter(i => i.status === 'out').length;
  const low = S.items.filter(i => i.status === 'low').length;
  const mood = out ? 'worried' : myChores.length ? 'thinking' : 'happy';
  const greet = new Date().getHours() < 12 ? 'Buongiorno' : new Date().getHours() < 18 ? 'Buon pomeriggio' : 'Buonasera';

  return `
    <section class="hero viola">
      <div><h1>${greet}${p ? `,<br>${esc(p.name)}` : ''}</h1>
        <p>${[evs.length ? plural(evs.length, 'impegno', 'impegni') + ' oggi' : 'Nessun impegno oggi', buy ? `${plural(buy, 'cosa', 'cose')} da comprare` : 'lista vuota'].join(', ')}.</p></div>
      ${ch(mood, out ? 'none' : 'heart', 150)}
    </section>
    <h2 class="sec htitle">Promemoria di oggi</h2>
    <div id="homeNotes"></div>
    <div class="hgroup"><h3 class="micro">Agenda</h3>
      <button class="hcard" data-go="calendar"><span class="hic t-arancio">${icon('cal')}</span><span class="htx">
        <small>Calendario</small>
        ${evs.length ? evs.slice(0, 3).map(e => `<span class="hl"><b>${esc(e.start || 'Tutto il giorno')}</b> ${esc(e.title)}</span>`).join('') + (evs.length > 3 ? `<span class="vmeta">e altri ${evs.length - 3}</span>` : '') : '<span class="hl">Giornata libera</span>'}
      </span>${icon('chev', 'class="hchev"')}</button>
      <button class="hcard" data-go="recipes"><span class="hic t-azzurro">${icon('book')}</span><span class="htx">
        <small>A tavola</small>
        ${meals.length ? meals.map(x => `<span class="hl"><b>${esc(x.l)}</b> ${esc(x.r.name)}</span>`).join('') : '<span class="hl">Niente in programma</span>'}
      </span>${icon('chev', 'class="hchev"')}</button>
    </div>
    <div class="hgroup"><h3 class="micro">Casa</h3>
      <button class="hcard" data-go="calendar"><span class="hic t-blu">${icon('home')}</span><span class="htx">
        <small>Le tue faccende</small>
        ${myChores.length ? myChores.slice(0, 3).map(c => `<span class="hl">${esc(c.name)}</span>`).join('') : '<span class="hl">Tutto fatto</span>'}
        ${typeof wasteOn === 'function' && wasteOn(new Date()).length ? `<span class="swaste">${wasteOn(new Date()).map(id => wasteIcon(id, 20)).join('')}<span>${wasteCfg().when === 'mattina' ? 'Stamattina' : 'Stasera'} ${esc(wasteNames(wasteOn(new Date())).toLowerCase())}</span></span>` : ''}
      </span>${icon('chev', 'class="hchev"')}</button>
      <button class="hcard" data-go="todo"><span class="hic t-viola">${icon('todo')}</span><span class="htx">
        <small>Cose da fare</small>
        ${typeof myOpenTodos === 'function' && myOpenTodos().length ? myOpenTodos().sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 3).map(t => `<span class="hl">${esc(t.text)}</span>`).join('') : '<span class="hl">Niente in sospeso</span>'}
      </span>${icon('chev', 'class="hchev"')}</button>
    </div>
    <div class="hgroup"><h3 class="micro">Spesa</h3>
      <button class="hcard" data-shop="pantry"><span class="hic t-viola">${icon('home')}</span><span class="htx">
        <small>Dispensa</small>
        <span class="hl">${out ? `${plural(out, 'prodotto finito', 'prodotti finiti')}` : low ? `${plural(low, 'prodotto quasi finito', 'prodotti quasi finiti')}` : 'Non manca niente'}</span>
        <span class="vmeta">${plural(S.items.length, 'prodotto', 'prodotti')} in casa</span>
      </span>${icon('chev', 'class="hchev"')}</button>
      <button class="hcard" data-go="list" data-shop="list"><span class="hic t-rosso">${icon('bag')}</span><span class="htx">
        <small>Lista spesa</small>
        <span class="hl">${buy ? `${plural(buy, 'cosa', 'cose')} da comprare` : 'Lista vuota'}</span>
        ${buy && est ? `<span class="vmeta">circa ${eur(est)}</span>` : ''}
      </span>${icon('chev', 'class="hchev"')}</button>
    </div>
    ${typeof Tour !== 'undefined' ? Tour.footHTML() : ''}`;
}

function bindHome() {
  // riepiloghi delle sezioni nascoste: via, e i gruppi rimasti vuoti spariscono
  view.querySelectorAll('.hgroup [data-go]').forEach(b => { if (!sectionOn(b.dataset.go)) b.remove(); });
  view.querySelectorAll('.hgroup').forEach(g => { if (!g.querySelector('.hcard')) g.remove(); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setTab(b.dataset.go));
  view.querySelectorAll('[data-shop]').forEach(b => b.onclick = () => { S.shopView = b.dataset.shop; setTab('list'); });
  if (typeof Tour !== 'undefined') Tour.bindFoot();
}

// chi deve fare una faccenda
function choreWho(c) {
  if (c.mode === 'single') return c.owner;
  return c.turn && c.turn.length ? c.turn[(c.next || 0) % c.turn.length] : null;
}

// ---------- Notifiche ----------
const NOTIFY = [
  ['lista', 'Prodotti finiti', 'Quando qualcosa diventa rosso in dispensa'],
  ['pasti', 'Cosa si mangia', 'Pranzo e cena di oggi dal piano pasti'],
  ['eventi', 'Impegni del giorno', 'Gli eventi di oggi in calendario'],
  ['faccende', 'Le tue faccende', 'Quando tocca a te'],
  ['chat', 'Messaggi in chat', 'Quando qualcuno ti scrive nella chat di casa'],
  ['todo', 'Cose da fare', 'Il giorno della scadenza e quando sono in ritardo'],
  ['resi', 'Scadenza resi', 'Tre giorni prima che scada un reso in archivio'],
  ['promemoria', 'Promemoria per te', 'Quando qualcuno ti lascia un promemoria o sta per scadere'],
  ['raccolta', 'Raccolta differenziata', 'Il giorno in cui va portato fuori il sacco'],
  ['fisse', 'Spese fisse', 'Due giorni prima di affitto e bollette'],
  ['budget', 'Budget', 'Quando una categoria supera l’80%']
];
function notifyPrefs() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem('sbirulapp-notify') || 'null'); } catch (e) { /* ignora */ }
  return p || { lista: true, pasti: true, eventi: true, faccende: true, chat: true, todo: true, resi: true, promemoria: true, raccolta: true, fisse: true, budget: false };
}
function saveNotifyPrefs(p) { try { localStorage.setItem('sbirulapp-notify', JSON.stringify(p)); } catch (e) { /* ignora */ } }
const canNotify = () => 'Notification' in window;

async function sendNotice(title, body) {
  if (canNotify() && Notification.permission === 'granted') {
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) { await reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png' }); return; }
      new Notification(title, { body, icon: 'icon-192.png' }); return;
    } catch (e) { /* passa al messaggio in app */ }
  }
  toast(`${title}: ${body}`, 'wink');
}

// controlla cosa notificare all'apertura dell'app, una volta al giorno per tipo
async function checkNotifications() {
  const prefs = notifyPrefs(); const today = ymd(new Date()); const p = me();
  let sent = {};
  try { sent = JSON.parse(localStorage.getItem('sbirulapp-notified') || '{}'); } catch (e) { /* ignora */ }
  const once = async (key, title, body) => {
    const k = `${key}|${today}`; if (sent[k]) return;
    sent[k] = 1; await sendNotice(title, body);
  };
  const out = S.items.filter(i => i.status === 'out');
  const on = k => typeof sectionOn !== 'function' || sectionOn(k);
  if (prefs.lista && on('list') && out.length) await once('lista', 'Prodotti finiti', `${out.slice(0, 3).map(i => i.name).join(', ')}${out.length > 3 ? ' e altri' : ''}: sono in lista.`);
  if (prefs.pasti && on('recipes') && typeof MEALS !== 'undefined') {
    const m = MEALS.map(([k, l]) => { const e = S.plan[`${today}|${k}`]; const r = e && recipeById(e.recipeId); return r ? `${l}: ${r.name}` : null; }).filter(Boolean);
    if (m.length) await once('pasti', 'Oggi a tavola', m.join(' · '));
  }
  if (prefs.eventi && on('calendar') && typeof eventsOn === 'function') {
    const evs = eventsOn(today).filter(e => e.who === 'both' || !p || e.who === p.id);
    if (evs.length) await once('eventi', 'Impegni di oggi', evs.map(e => `${e.start || ''} ${e.title}`.trim()).join(' · '));
  }
  if (prefs.faccende && on('calendar') && p) {
    const mine = (S.chores || []).filter(c => c.due <= today && choreWho(c) === p.id);
    if (mine.length) await once('faccende', 'Tocca a te', mine.map(c => c.name).join(', '));
  }
  if (prefs.chat !== false && typeof Chat !== 'undefined' && p) {
    for (const m of Chat.unread()) {
      const k = `msg|${m.id}`; if (sent[k]) continue; sent[k] = 1;
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') await sendNotice(m.kind === 'event' ? 'Fatto' : `Messaggio da ${(person(m.from) || {}).name || 'casa'}`, m.sticker ? 'Ti ha mandato un adesivo di Cheddy' : m.text);
    }
  }
  if (prefs.promemoria !== false && typeof openNotes === 'function' && p) {
    for (const n of openNotes().filter(n => n.author !== p.id && (n.to === p.id || n.to === 'all'))) {
      const k = `note|${n.id}`; if (sent[k]) continue; sent[k] = 1;
      const d = noteDueInfo(n); const au = person(n.author);
      await sendNotice(`Promemoria${au ? ' da ' + au.name : ''}`, `${n.text}${d ? ' (' + d.text + ')' : ''}`);
    }
  }
  if (prefs.raccolta !== false && on('calendar') && typeof wasteOn === 'function') {
    const t = wasteOn(today);
    if (t.length) { const c = wasteChore(); const who = c && choreWho(c);
      await once('raccolta', `${wasteCfg().when === 'mattina' ? 'Stamattina' : 'Stasera'} porta fuori`, `${wasteNames(t)}${who && p && who !== p.id && person(who) ? ` (tocca a ${person(who).name})` : ''}`); }
  }
  if (prefs.todo !== false && on('todo') && typeof myOpenTodos === 'function') {
    const due = myOpenTodos().filter(t => t.due && t.due <= today);
    if (due.length) await once('todo', 'Cose da fare oggi', due.slice(0, 3).map(t => t.text).join(' · ') + (due.length > 3 ? ' e altre' : ''));
  }
  if (prefs.resi !== false && on('more') && typeof S.receipts !== 'undefined') {
    const soon = (S.receipts || []).filter(r => r.returnBy && r.returnBy >= today && r.returnBy <= ymd(addDays(new Date(), 3)));
    if (soon.length) await once('resi', 'Reso in scadenza', soon.map(r => `${r.title || r.shop || 'scontrino'} entro il ${fromYmd(r.returnBy).getDate()}`).join(' · '));
  }
  if (prefs.fisse && on('more')) {
    const d = new Date().getDate(); const soon = (S.fixed || []).filter(f => f.day - d > 0 && f.day - d <= 2);
    if (soon.length) await once('fisse', 'Spese fisse in arrivo', soon.map(f => `${f.title} ${eur(f.amount)} il ${f.day}`).join(' · '));
  }
  if (prefs.budget && on('more') && typeof EXP_CATS !== 'undefined') {
    const month = today.slice(0, 7);
    const over = EXP_CATS.filter(([id]) => S.budgets[id]).map(([id, n]) => ({ n, pct: (typeof visibleExpenses === 'function' ? visibleExpenses() : S.expenses || []).filter(e => e.category === id && e.date.slice(0, 7) === month).reduce((s, e) => s + e.amount, 0) / S.budgets[id] })).filter(x => x.pct >= 0.8);
    if (over.length) await once('budget', 'Budget', over.map(x => `${x.n} al ${Math.round(x.pct * 100)}%`).join(' · '));
  }
  try { localStorage.setItem('sbirulapp-notified', JSON.stringify(Object.fromEntries(Object.entries(sent).filter(([k]) => k.endsWith(today) || k.startsWith('note|') || k.startsWith('msg|'))))); } catch (e) { /* ignora */ }
}

// ---------- Menu profilo ----------
function openProfileMenu() {
  const ps = S.profiles || [];
  const myId = meId();
  const prefs = notifyPrefs();
  const perm = canNotify() ? Notification.permission : 'unsupported';
  openSheet(`
    <div class="pm-head">${avatarHTML(me(), 72)}<div><h3>${esc((me() || { name: 'Profilo' }).name)}</h3><p class="lead" style="margin:0">Profilo, notifiche e impostazioni</p></div></div>
    <div ${ps.length < 2 ? 'hidden' : ''}><div class="sub">Su questo telefono sono</div>
    <div class="seg ppl" id="pm-me">${ps.map(p => `<button type="button" data-s="${p.id}" class="${p.id === myId ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div></div>
    <div class="sub">${ps.length === 1 ? 'In casa' : `In casa siete in ${ps.length}`}</div>
    ${ps.map(p => `<button class="variant pm-row" data-edit="${p.id}"><div class="pm-av">${avatarHTML(p, 52)}</div><div><div class="vname">${esc(p.name)}${p.id === myId ? '<span class="best" style="background:var(--viola);color:var(--ink)">tu</span>' : ''}</div><div class="vmeta">Nome, foto${ps.length > 1 ? ' o togli dalla casa' : ''}</div></div>${icon('edit')}</button>`).join('')}
    <button class="btn line block" id="pm-add" style="margin-bottom:6px">${icon('plus')} Aggiungi persona</button>
    ${typeof Sync !== 'undefined' && Sync.hasHouse() ? `<div class="sub">${esc(Sync.houseName())}</div>
    <button class="variant pm-row" id="pm-sync"><div class="pm-av" style="display:grid;place-items:center">${icon('sync', 'style="width:26px;height:26px"')}</div><div><div class="vname">Condividi la casa</div><div class="vmeta">QR code o link per far entrare i familiari · ${esc(Sync.status().text)}</div></div>${icon('chev')}</button>` : ''}
    <div class="sub">Aspetto</div>
    <div class="seg" id="themeSeg">${THEMES.map(([k, l]) => `<button type="button" data-s="${k}" class="${themePref() === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="sub">Sezioni visibili su questo telefono</div>
    <div class="card" style="padding:6px 16px">
      <label class="toggle"><span><b>Dispensa</b><span class="vmeta">Sempre attiva, è la home</span></span><input type="checkbox" checked disabled><i></i></label>
      ${SECTIONS.map(([k, t, d]) => `<label class="toggle"><span><b>${t}</b><span class="vmeta">${d}</span></span><input type="checkbox" data-sec="${k}" ${sectionOn(k) ? 'checked' : ''}><i></i></label>`).join('')}
    </div>
    <p class="vmeta" style="margin:-4px 6px 12px">Spegnere una sezione la nasconde soltanto: i dati restano e tornano visibili quando la riaccendi.</p>
    ${foldHTML('notifiche', 'bell', 'Notifiche', `${NOTIFY.filter(([k]) => prefs[k]).length} di ${NOTIFY.length} attive`, `
    <div class="card" style="padding:6px 16px">
      ${NOTIFY.map(([k, t, d]) => `<label class="toggle"><span><b>${t}</b><span class="vmeta">${d}</span></span><input type="checkbox" data-n="${k}" ${prefs[k] ? 'checked' : ''}><i></i></label>`).join('')}
    </div>
    <p class="vmeta" style="margin:-4px 6px 12px">${perm === 'granted' ? 'Notifiche del telefono attive.' : perm === 'denied' ? 'Le notifiche sono bloccate nelle impostazioni dell’iPhone: le vedrai dentro l’app.' : 'Arrivano quando apri l’app. Sull’iPhone servono l’app installata nella schermata Home e il tuo permesso.'} Ad app chiusa non arrivano ancora.</p>`)}
    ${typeof Alexa !== 'undefined' ? foldHTML('alexa', 'alexa', 'Alexa', S.settings && S.settings.alexa && S.settings.alexa.on ? 'Attiva per la casa' : 'Spenta', Alexa.menuHTML()) : ''}
    ${typeof Tour !== 'undefined' ? `<button class="btn line block" id="pm-tour" style="margin-bottom:12px;display:flex;align-items:center;justify-content:center;gap:8px;overflow:hidden"><span style="display:inline-flex;margin:-14px 0 -14px -8px">${Cheddy({ mood: 'wink', size: 40 })}</span>Rivedi il tutorial</button>` : ''}
    ${typeof Auth !== 'undefined' && Auth.user() ? `<div class="sub">Account</div>
    <div class="card" style="padding:12px 16px"><div class="vname">@${esc(Auth.username())}</div><div class="vmeta">${esc(Auth.email())}</div>
      <button class="btn line block" id="pm-logout" style="margin-top:10px">Esci dall’account</button></div>` : ''}
    <button class="btn line block" id="pm-settings">${icon('gear')} Backup e dati di prova</button>
    <button class="btn dark block" id="pm-close" style="margin-top:10px">Fatto</button>
  `, sh => {
    segBind(sh.querySelector('#pm-me'), id => { try { localStorage.setItem('sbirulapp-me', id); } catch (e) { /* ignora */ } if (typeof Chat !== 'undefined') Chat.refresh(); refreshHeader(); render(); openProfileMenu(); });
    sh.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openPersonEdit(b.dataset.edit));
    sh.querySelector('#pm-add').onclick = () => openPersonEdit(null);
    sh.querySelectorAll('[data-n]').forEach(box => box.onchange = async () => {
      const p = notifyPrefs(); p[box.dataset.n] = box.checked; saveNotifyPrefs(p);
      if (box.checked && canNotify() && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch (e) { /* non disponibile */ }
      }
    });
    sh.querySelector('#pm-settings').onclick = openSettings;
    const ps2 = sh.querySelector('#pm-sync'); if (ps2) ps2.onclick = openShareSheet;
    const tb = sh.querySelector('#pm-tour'); if (tb) tb.onclick = () => { closeSheet(); Tour.start(); };
    const lo = sh.querySelector('#pm-logout'); if (lo) lo.onclick = () => Gate.logout(true);
    segBind(sh.querySelector('#themeSeg'), setTheme);
    sh.querySelectorAll('[data-sec]').forEach(box => box.onchange = () => {
      setSection(box.dataset.sec, box.checked);
      if (!box.checked && S.tab === box.dataset.sec) setTab('pantry'); else render();
      toast(box.checked ? 'Sezione di nuovo visibile' : 'Sezione nascosta', 'wink');
    });
    bindFolds(sh);
    if (typeof Alexa !== 'undefined') Alexa.bindMenu(sh, openProfileMenu);
    sh.querySelector('#pm-close').onclick = closeSheet;
  });
}

// Sottomenu a tendina: si aprono toccando la freccia, e restano aperti finché il menu è aperto
const FOLDS_OPEN = new Set();
function foldHTML(id, ic, title, meta, body) {
  const open = FOLDS_OPEN.has(id);
  return `<div class="fold ${open ? 'open' : ''}" data-fold="${id}">
    <button type="button" class="fold-head" aria-expanded="${open}"><span class="fold-ic">${icon(ic)}</span><span><b>${title}</b><span class="vmeta">${esc(meta)}</span></span><span class="fold-arrow">${icon('chev')}</span></button>
    <div class="fold-body">${body}</div></div>`;
}
function bindFolds(root) {
  root.querySelectorAll('[data-fold]').forEach(f => {
    f.querySelector('.fold-head').onclick = () => {
      const open = f.classList.toggle('open');
      f.querySelector('.fold-head').setAttribute('aria-expanded', open);
      if (open) FOLDS_OPEN.add(f.dataset.fold); else FOLDS_OPEN.delete(f.dataset.fold);
    };
  });
}

function openPersonEdit(id) {
  const isNew = !id;
  const p = isNew ? { id: DB.uid(), name: '', kcal: 2000, prefs: [], photo: null, order: Math.max(-1, ...S.profiles.map(x => x.order || 0)) + 1 } : S.profiles.find(x => x.id === id);
  openSheet(`
    <h3>${isNew ? 'Nuova persona' : 'Profilo'}</h3><p class="lead">${isNew ? 'Entra nei turni delle faccende, nelle spese divise e nel calendario.' : 'Nome e foto si vedono in calendario, faccende e spese.'}</p>
    <label class="photo-pick round-pick" ${p.photo ? `data-photo="${esc(p.photo)}"` : ''}>
      <div class="pp-inner">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<div class="pp">${icon('camera', 'style="width:28px;height:28px"')}<span>Foto profilo</span></div>`}</div>
      <input type="file" accept="image/*" aria-label="Foto profilo">
    </label>
    <label class="f"><span>Nome</span><input id="pe-name" value="${esc(p.name)}" placeholder="es. Giulia"></label>
    <div class="actions">${p.photo ? '<button class="btn line" id="pe-nophoto">Togli foto</button>' : ''}<button class="btn line" id="pe-cancel">Annulla</button><button class="btn dark" id="pe-save">${isNew ? 'Aggiungi' : 'Salva'}</button></div>
    ${!isNew && S.profiles.length > 1 ? '<button class="btn danger block" id="pe-remove" style="margin-top:10px">Togli dalla casa</button>' : ''}
  `, sh => {
    const rmp = sh.querySelector('#pe-remove'); if (rmp) rmp.onclick = () => removePerson(p);
    let removed = false;
    const rm = sh.querySelector('#pe-nophoto');
    if (rm) rm.onclick = () => { removed = true; const pk = sh.querySelector('.photo-pick'); delete pk.dataset.photo; pk.querySelector('.pp-inner').innerHTML = `<div class="pp">${icon('camera', 'style="width:28px;height:28px"')}<span>Foto profilo</span></div>`; rm.remove(); };
    sh.querySelector('#pe-cancel').onclick = openProfileMenu;
    sh.querySelector('#pe-save').onclick = async () => {
      p.name = sh.querySelector('#pe-name').value.trim() || p.name;
      if (!p.name) return toast('Scrivi un nome', 'thinking');
      const ph = sh.querySelector('.photo-pick').dataset.photo;
      p.photo = ph || (removed ? null : p.photo || null);
      await DB.put('profiles', p);
      if (isNew) await addPerson(p);
      if (typeof Chat !== 'undefined') Chat.refresh();
      refreshHeader(); render(); openProfileMenu(); toast(isNew ? `${p.name} ora fa parte della casa` : 'Profilo aggiornato', isNew ? 'love' : 'happy');
    };
  });
}

// ---------- Persone della casa ----------
// chi entra va nei turni a rotazione; le spese già fatte restano divise tra chi c'era
async function addPerson(p) {
  const before = S.profiles.filter(x => x.id !== p.id).map(x => x.id);
  for (const e of S.expenses || []) {
    if (e.split !== 'half' || e.among) continue;
    e.among = before; await DB.put('expenses', e);
  }
  S.profiles = [...S.profiles.filter(x => x.id !== p.id), p].sort((a, b) => (a.order || 0) - (b.order || 0));
  for (const c of S.chores || []) {
    if (c.mode === 'single' || !c.turn || c.turn.includes(p.id)) continue;
    c.turn.push(p.id); await DB.put('chores', c);
  }
}

async function removePerson(p) {
  const bal = typeof balances === 'function' ? balances()[p.id] || 0 : 0;
  const own = (S.events || []).filter(e => e.who === p.id).length;
  const msg = `Togliere ${p.name} dalla casa?` + (Math.abs(bal) >= 0.01 ? ` Ha un saldo di ${eur(Math.abs(bal))} ${bal > 0 ? 'a credito' : 'da dare'}: meglio saldare prima.` : '') + (own ? ` I suoi ${plural(own, 'impegno', 'impegni')} in calendario verranno cancellati.` : '') + ' Le spese passate restano nello storico.';
  if (!(await ask(msg, 'Togli', true, 'worried'))) return openPersonEdit(p.id);
  const rest = S.profiles.filter(x => x.id !== p.id);
  await DB.del('profiles', p.id);
  S.profiles = rest;
  for (const c of S.chores || []) {
    const cur = choreWho(c);
    c.turn = (c.turn || []).filter(id => id !== p.id);
    if (!c.turn.length) c.turn = rest.map(x => x.id);
    if (c.mode === 'single' && c.owner === p.id) c.owner = rest[0].id;
    if (c.mode !== 'single') c.next = cur === p.id ? (c.next || 0) % c.turn.length : Math.max(0, c.turn.indexOf(cur));
    await DB.put('chores', c);
  }
  for (const n of (S.notes || []).filter(n => n.to === p.id)) { n.to = 'all'; await DB.put('notes', n); }
  for (const e of (S.events || []).filter(e => e.who === p.id)) await DB.del('events', e.id);
  S.events = (S.events || []).filter(e => e.who !== p.id);
  for (const f of S.fixed || []) {
    if (f.paidBy !== p.id && f.split !== p.id) continue;
    if (f.paidBy === p.id) f.paidBy = rest[0].id;
    if (f.split === p.id) f.split = 'half';
    await DB.put('fixed', f);
  }
  refreshHeader(); render(); openProfileMenu(); toast(`${p.name} non è più in casa`, 'sleepy');
}
