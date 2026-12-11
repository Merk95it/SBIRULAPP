// SBIRULAPP: spese mensili, spese fisse, budget, divisione "chi deve a chi", scontrino.
'use strict';

const EXP_CATS = [['spesa', 'Spesa', 'arancio'], ['casa', 'Casa e bollette', 'azzurro'], ['svago', 'Svago e uscite', 'viola'], ['trasporti', 'Trasporti', 'blu'], ['salute', 'Salute', 'rosso'], ['altro', 'Altro', 'blu']];
const ECAT = Object.fromEntries(EXP_CATS.map(([id, name, tint]) => [id, { name, tint }]));
const ym = ds => ds.slice(0, 7);
const r2 = n => Math.round(n * 100) / 100;
// spesa nascosta: la vede solo chi l'ha inserita e non entra nei conti di casa
const seesExp = e => !e.hidden || !e.owner || typeof meId !== 'function' || e.owner === meId();
const visibleExpenses = () => (S.expenses || []).filter(seesExp);
Object.assign(ICONS, { lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>' });

// ---------- Dati ----------
async function addExpense(e) {
  const x = { id: DB.uid(), date: ymd(new Date()), title: '', amount: 0, category: 'altro', paidBy: (S.profiles[0] || {}).id, split: 'half', source: 'manual', ...e };
  // chi c'era in casa quando è stata fatta la spesa: chi arriva dopo non paga le spese vecchie
  if (x.split === 'half' && !x.among) x.among = (S.profiles || []).map(p => p.id);
  if (x.date.length > 10) x.date = ymd(new Date(x.date));
  await DB.put('expenses', x);
  S.expenses = [x, ...S.expenses.filter(y => y.id !== x.id)].sort((a, b) => b.date.localeCompare(a.date));
  return x;
}

// registra le spese fisse del mese quando arriva il giorno
async function processFixed() {
  const today = ymd(new Date()); const month = ym(today); const dnum = new Date().getDate();
  let added = 0;
  for (const f of S.fixed || []) {
    if (f.lastMonth === month || dnum < f.day) continue;
    const day = String(Math.min(f.day, 28)).padStart(2, '0');
    await addExpense({ date: `${month}-${day}`, title: f.title, amount: f.amount, category: f.category, paidBy: f.paidBy, split: f.split, source: 'fixed', fixedId: f.id });
    f.lastMonth = month; await DB.put('fixed', f); added++;
  }
  return added;
}

async function firstRunMoney(a, b) {
  const month = ym(ymd(new Date()));
  const fixed = [
    { title: 'Affitto', amount: 750, category: 'casa', day: 1, paidBy: a },
    { title: 'Internet', amount: 27.9, category: 'casa', day: 5, paidBy: a },
    { title: 'Luce e gas', amount: 86.4, category: 'casa', day: 15, paidBy: b },
    { title: 'Streaming', amount: 13.99, category: 'svago', day: 20, paidBy: b }
  ];
  for (const f of fixed) await DB.put('fixed', { id: DB.uid(), split: 'half', lastMonth: '', ...f });
  await DB.put('budgets', { id: 'spesa', amount: 450 });
  await DB.put('budgets', { id: 'svago', amount: 150 });
  await DB.put('expenses', { id: DB.uid(), date: `${month}-03`, title: 'Spesa Esselunga', amount: 46.3, category: 'spesa', paidBy: a, split: 'half', source: 'manual' });
  await DB.put('expenses', { id: DB.uid(), date: `${month}-06`, title: 'Cinema', amount: 18, category: 'svago', paidBy: b, split: 'half', source: 'manual' });
}

// saldo: quanto ciascuno ha pagato in più (+) o in meno (−) della sua parte
function balances() {
  const people = S.profiles || [];
  const bal = Object.fromEntries(people.map(p => [p.id, 0]));
  for (const e of S.expenses) {
    if (!(e.paidBy in bal) || e.hidden) continue;
    bal[e.paidBy] += e.amount;
    if (e.split === 'half') { const share = (e.among || people.map(p => p.id)).filter(id => id in bal); share.forEach(id => { bal[id] -= e.amount / share.length; }); }
    else if (e.split in bal) bal[e.split] -= e.amount;
  }
  return bal;
}
// rimborsi minimi per pareggiare i conti (funziona con 2 o più persone)
function settlements() {
  const bal = balances();
  const cred = [], debt = [];
  for (const p of S.profiles || []) { const v = r2(bal[p.id] || 0); if (v > 0.009) cred.push({ p, v }); else if (v < -0.009) debt.push({ p, v: -v }); }
  cred.sort((a, b) => b.v - a.v); debt.sort((a, b) => b.v - a.v);
  const out = [];
  while (cred.length && debt.length) {
    const c = cred[0], d = debt[0], m = r2(Math.min(c.v, d.v));
    if (m >= 0.01) out.push({ debtor: d.p, creditor: c.p, amount: m, text: `${d.p.name} deve ${eur(m)} a ${c.p.name}` });
    c.v = r2(c.v - m); d.v = r2(d.v - m);
    if (c.v < 0.01) cred.shift(); if (d.v < 0.01) debt.shift();
  }
  return out;
}
function debtLine() {
  const people = S.profiles || [];
  if (people.length < 2) return null;
  const t = settlements();
  if (!t.length) return { text: people.length > 2 ? 'Siete tutti pari' : 'Siete pari', amount: 0, list: [] };
  if (t.length === 1) return { ...t[0], list: t };
  return { text: `${t.length} rimborsi per pareggiare`, amount: r2(t.reduce((s, x) => s + x.amount, 0)), list: t };
}
function openSettlements(debt) {
  if (debt.list.length === 1) return settleUp(debt.list[0]);
  openSheet(`
    <div class="sheet-head"><div><h3>Chi deve a chi</h3><p class="lead">Il minimo di passaggi per tornare pari.</p></div>${ch('thinking', 'coin', 90)}</div>
    <div class="card">${debt.list.map((t, i) => `<div class="trip"><span>${esc(t.debtor.name)} <span class="vmeta">dà a</span> ${esc(t.creditor.name)}</span><span style="display:flex;align-items:center;gap:10px"><b>${eur(t.amount)}</b><button class="btn sm dark" data-st="${i}">Salda</button></span></div>`).join('')}</div>
    <button class="btn line block" id="st-close">Chiudi</button>`, sh => {
    sh.querySelectorAll('[data-st]').forEach(b => b.onclick = () => settleUp(debt.list[Number(b.dataset.st)]));
    sh.querySelector('#st-close').onclick = closeSheet;
  });
}

// ---------- Schermata ----------
function renderExpenses() {
  const today = ymd(new Date()); const month = ym(today);
  const now = new Date();
  const allExp = visibleExpenses();
  const monthExp = allExp.filter(e => ym(e.date) === month && e.category !== 'saldo');
  const total = monthExp.reduce((s, e) => s + e.amount, 0);
  const debt = debtLine();
  const byCat = EXP_CATS.map(([id, name, tint]) => ({ id, name, tint, spent: monthExp.filter(e => e.category === id).reduce((s, e) => s + e.amount, 0), budget: S.budgets[id] || 0 }))
    .filter(c => c.spent || c.budget);
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); const k = ymd(d).slice(0, 7);
    return { k, label: d.toLocaleDateString('it-IT', { month: 'short' }), v: allExp.filter(e => ym(e.date) === k && e.category !== 'saldo').reduce((s, e) => s + e.amount, 0) }; });
  const maxM = Math.max(1, ...months.map(m => m.v));
  const prodSpend = {};
  for (const t of S.trips) for (const l of t.lines) if (l.price) prodSpend[l.name] = (prodSpend[l.name] || 0) + l.price;
  const topProd = Object.entries(prodSpend).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const monthName = now.toLocaleDateString('it-IT', { month: 'long' });
  const mood = byCat.some(c => c.budget && c.spent > c.budget) ? 'worried' : 'happy';

  view.innerHTML = `
    <section class="hero azzurro">
      <div><h1>Spese di<br>${monthName}</h1>
        <p>${eur(total)} in ${plural(monthExp.length, 'movimento', 'movimenti')}.</p></div>
      ${ch(mood, 'coin', 150)}
    </section>
    <div class="tiles">
      <div class="tile t-arancio"><small>Totale del mese</small><b>${eur(total)}</b></div>
      <button class="tile t-viola" id="settle" ${debt && debt.amount ? '' : 'disabled'}><small>Chi deve a chi</small><b class="debt">${debt ? esc(debt.text) : 'Conti solo tuoi'}</b>${debt && debt.amount ? '<span class="mini">Salda</span>' : ''}</button>
    </div>
    <div class="actions" style="margin:0 0 6px"><button class="btn dark" id="addExp">${icon('plus')} Spesa</button><button class="btn line" id="scan">${icon('receipt')} Scontrino</button></div>
    <h2 class="sec">Budget del mese</h2>
    <div class="card budgets">${(byCat.length ? byCat : EXP_CATS.slice(0, 2).map(([id, name, tint]) => ({ id, name, tint, spent: 0, budget: 0 }))).map(c => { const pct = c.budget ? Math.round(c.spent / c.budget * 100) : 0;
      const st = !c.budget ? '' : pct >= 100 ? 'out' : pct >= 80 ? 'low' : 'ok';
      return `<button class="brow" data-bud="${c.id}"><div class="btop"><b>${esc(c.name)}</b><span>${eur(c.spent)}${c.budget ? ` di ${eur(c.budget)}` : ' · tocca per un budget'}</span></div>
        <div class="bar"><i class="${st}" style="width:${Math.min(100, pct)}%"></i></div></button>`; }).join('')}
      <button class="btn sm line" id="addBud" style="margin-top:8px">${icon('plus')} Budget per un’altra categoria</button></div>
    <h2 class="sec">Ultimi 6 mesi</h2>
    <div class="card"><div class="months">${months.map(m => `<div class="mcol ${m.k === month ? 'cur' : ''}"><span class="mv">${m.v ? Math.round(m.v) : ''}</span><i style="height:${Math.round(m.v / maxM * 100)}%"></i><span>${m.label}</span></div>`).join('')}</div>
      <p class="vmeta" style="margin:8px 0 0">Euro al mese, spese fisse comprese.</p></div>
    <h2 class="sec rowsec"><span>Spese fisse</span><button class="btn sm line" id="addFixed">${icon('plus')} Fissa</button></h2>
    <div class="card">${(S.fixed || []).length ? S.fixed.slice().sort((a, b) => a.day - b.day).map(f => `<button class="trip" data-fx="${f.id}"><span>${esc(f.title)}<span class="vmeta"> · il ${f.day} del mese · paga ${esc((person(f.paidBy) || { name: '—' }).name)}${f.lastMonth === month ? ' · registrata' : ''}</span></span><b>${eur(f.amount)}</b></button>`).join('') : '<p>Affitto, bollette, abbonamenti: si registrano da soli ogni mese.</p>'}</div>
    <h2 class="sec">Movimenti di ${monthName}</h2>
    <div class="card">${allExp.filter(e => ym(e.date) === month).length ? allExp.filter(e => ym(e.date) === month).map(e => `
      <button class="trip" data-exp="${e.id}"><span><i class="dot" style="background:var(--${(ECAT[e.category] || { tint: 'viola' }).tint}-ink)"></i> ${esc(e.title || (ECAT[e.category] || { name: 'Saldo' }).name)}<span class="vmeta"> · ${fromYmd(e.date).getDate()} ${monthName.slice(0, 3)}${e.hidden ? ` · <span class="xhid">${icon('lock')} nascosta</span>` : ` · ${esc((person(e.paidBy) || { name: '—' }).name)}`}${e.hidden ? '' : e.split === 'half' ? ', a metà' : e.category === 'saldo' ? '' : ', solo ' + esc((person(e.split) || { name: '' }).name)}${e.photo ? ' · scontrino' : ''}</span></span><b>${eur(e.amount)}</b></button>`).join('') : '<p>Ancora nessuna spesa questo mese.</p>'}</div>
    ${typeof docsHTML === 'function' ? docsHTML() : ''}
    ${typeof receiptsHTML === 'function' ? receiptsHTML() : ''}
    ${topProd.length ? `<h2 class="sec">Su cosa spendiamo di più</h2><div class="card">${topProd.map(([n, v]) => `<div class="trip"><span>${esc(n)}</span><b>${eur(v)}</b></div>`).join('')}</div>` : ''}
    <button class="btn line block" id="settings" style="margin-top:6px">${icon('gear')} Impostazioni e backup</button>`;

  $('#addExp').onclick = () => openExpense(null);
  if (typeof bindReceipts === 'function') bindReceipts();
  if (typeof bindDocs === 'function') bindDocs();
  $('#scan').onclick = () => pickReceipt();
  $('#addFixed').onclick = () => openFixed(null);
  $('#addBud').onclick = () => openBudget(null);
  $('#settings').onclick = openSettings;
  const st = $('#settle'); if (st && debt && debt.amount) st.onclick = () => openSettlements(debt);
  view.querySelectorAll('[data-bud]').forEach(b => b.onclick = () => openBudget(b.dataset.bud));
  view.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => openFixed(S.fixed.find(f => f.id === b.dataset.fx)));
  view.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => openExpense(S.expenses.find(e => e.id === b.dataset.exp)));
}

const catOpts = sel => EXP_CATS.map(([id, n]) => `<option value="${id}" ${sel === id ? 'selected' : ''}>${n}</option>`).join('');
// con una sola persona in casa i due selettori restano nascosti
const payerSeg = (id, sel, label = 'Ha pagato') => { const ps = S.profiles || []; const on = ps.some(p => p.id === sel) ? sel : (ps[0] || {}).id;
  return `<div ${ps.length < 2 ? 'hidden' : ''}><span class="f"><span>${label}</span></span><div class="seg ppl" id="${id}">${ps.map(p => `<button type="button" data-s="${p.id}" class="${on === p.id ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div></div>`; };
const splitSeg = (id, sel) => { const ps = S.profiles || []; const on = ps.some(p => p.id === sel) ? sel : 'half';
  return `<div ${ps.length < 2 ? 'hidden' : ''}><span class="f"><span>Si divide</span></span><div class="seg ppl" id="${id}"><button type="button" data-s="half" class="${on === 'half' ? 'on' : ''}">${ps.length > 2 ? 'Tra tutti' : 'A metà'}</button>${ps.map(p => `<button type="button" data-s="${p.id}" class="${on === p.id ? 'on' : ''}">Solo ${esc(p.name)}</button>`).join('')}</div></div>`; };

function openExpense(e, prefill = {}) {
  const x = e ? { ...e } : { date: ymd(new Date()), title: '', amount: null, category: 'spesa', paidBy: null, split: 'half', ...prefill };
  openSheet(`
    <div class="sheet-head"><div><h3>${e ? 'Spesa' : 'Nuova spesa'}</h3><p class="lead">${x.source === 'trip' ? 'Dalla lista della spesa.' : x.source === 'fixed' ? 'Spesa fissa del mese.' : 'Chi ha pagato e come si divide.'}</p></div>${ch('happy', 'coin', 90)}</div>
    ${x.photo ? `<div class="shot photo detail-shot"><img src="${esc(x.photo)}" alt="Scontrino"></div>` : ''}
    ${x.tripId && (S.trips || []).some(t => t.id === x.tripId) ? `<button class="btn line block" id="x-trip" style="margin-bottom:12px">${icon('bag')} Cosa abbiamo comprato</button>` : ''}
    <label class="f"><span>Descrizione</span><input id="x-title" value="${esc(x.title)}" placeholder="es. Pizza sabato"></label>
    <div class="three">
      <label class="f"><span>Importo €</span><input id="x-amount" inputmode="decimal" value="${x.amount != null ? String(x.amount.toFixed(2)).replace('.', ',') : ''}" placeholder="0,00"></label>
      <label class="f" style="grid-column:span 2"><span>Giorno</span><input id="x-date" type="date" value="${x.date}"></label>
    </div>
    <label class="f"><span>Categoria</span><select id="x-cat">${catOpts(x.category)}</select></label>
    <label class="toggle xhidtog"><span><b>${icon('lock')} Spesa nascosta</b><span class="vmeta">La vedi solo tu${(S.profiles || []).length > 1 ? ': gli altri non la vedono e non entra in chi deve a chi' : ''}. Utile per un regalo a sorpresa.</span></span><input type="checkbox" id="x-hidden" ${x.hidden ? 'checked' : ''}><i></i></label>
    <div id="x-share" ${x.hidden ? 'hidden' : ''}>
    ${payerSeg('x-paid', x.paidBy)}
    ${splitSeg('x-split', x.split)}
    </div>
    <div class="actions"><button class="btn line" id="x-cancel">Annulla</button><button class="btn dark" id="x-save">Salva</button></div>
    ${e ? '<button class="btn danger block" id="x-del" style="margin-top:10px">Elimina</button>' : ''}
  `, sh => {
    segBind(sh.querySelector('#x-paid')); segBind(sh.querySelector('#x-split'));
    const hid = sh.querySelector('#x-hidden');
    hid.onchange = () => { sh.querySelector('#x-share').hidden = hid.checked; };
    sh.querySelector('#x-cancel').onclick = closeSheet;
    sh.querySelector('#x-save').onclick = async () => {
      const amount = parsePrice(sh.querySelector('#x-amount').value);
      if (amount == null) return toast('Inserisci l’importo', 'thinking');
      await addExpense({ ...x, id: e ? e.id : DB.uid(), title: sh.querySelector('#x-title').value.trim() || ECAT[sh.querySelector('#x-cat').value].name, amount,
        date: sh.querySelector('#x-date').value || x.date, category: sh.querySelector('#x-cat').value,
        paidBy: hid.checked ? meId() : segValue(sh.querySelector('#x-paid')), split: hid.checked ? meId() : segValue(sh.querySelector('#x-split')),
        hidden: hid.checked, owner: hid.checked ? (x.owner || meId()) : null });
      closeSheet(); render(); toast(hid.checked ? 'Spesa nascosta salvata: la vedi solo tu' : 'Spesa salvata', 'happy');
    };
    const tb = sh.querySelector('#x-trip'); if (tb) tb.onclick = () => openTrip(x.tripId, () => openExpense(e));
    const del = sh.querySelector('#x-del');
    if (del) del.onclick = async () => {
      if (!(await ask(`Eliminare ${x.title} da ${eur(x.amount)}?`, 'Elimina', true, 'worried'))) return openExpense(e);
      await DB.del('expenses', x.id); S.expenses = S.expenses.filter(y => y.id !== x.id); render();
    };
  });
}

async function settleUp(debt) {
  if (!(await ask(`${debt.debtor.name} dà ${eur(debt.amount)} a ${debt.creditor.name}?${(S.profiles || []).length > 2 ? '' : ' Il saldo torna a zero.'}`, 'Saldato'))) return;
  await addExpense({ title: `Saldo ${debt.debtor.name} → ${debt.creditor.name}`, amount: r2(debt.amount), category: 'saldo', paidBy: debt.debtor.id, split: debt.creditor.id, source: 'settle' });
  render(); toast(settlements().length ? 'Saldo registrato' : 'Conti pari', 'excited');
}

function openFixed(f) {
  const x = f ? { ...f } : { id: DB.uid(), title: '', amount: null, category: 'casa', day: 1, paidBy: null, split: 'half', lastMonth: '' };
  openSheet(`
    <h3>${f ? 'Spesa fissa' : 'Nuova spesa fissa'}</h3><p class="lead">Si registra da sola ogni mese, nel giorno scelto.</p>
    <label class="f"><span>Cosa</span><input id="f-title" value="${esc(x.title)}" placeholder="es. Affitto"></label>
    <div class="two">
      <label class="f"><span>Importo €</span><input id="f-amount" inputmode="decimal" value="${x.amount != null ? String(x.amount.toFixed(2)).replace('.', ',') : ''}"></label>
      <label class="f"><span>Giorno del mese</span><input id="f-day" inputmode="numeric" value="${x.day}"></label>
    </div>
    <label class="f"><span>Categoria</span><select id="f-cat">${catOpts(x.category)}</select></label>
    ${payerSeg('f-paid', x.paidBy, 'Paga')}
    ${splitSeg('f-split', x.split)}
    <div class="actions"><button class="btn line" id="f-cancel">Annulla</button><button class="btn dark" id="f-save">Salva</button></div>
    ${f ? '<button class="btn danger block" id="f-del" style="margin-top:10px">Elimina spesa fissa</button>' : ''}
  `, sh => {
    segBind(sh.querySelector('#f-paid')); segBind(sh.querySelector('#f-split'));
    sh.querySelector('#f-cancel').onclick = closeSheet;
    sh.querySelector('#f-save').onclick = async () => {
      x.title = sh.querySelector('#f-title').value.trim(); x.amount = parsePrice(sh.querySelector('#f-amount').value);
      if (!x.title || x.amount == null) return toast('Servono nome e importo', 'thinking');
      x.day = Math.min(31, Math.max(1, parseInt(sh.querySelector('#f-day').value, 10) || 1));
      x.category = sh.querySelector('#f-cat').value; x.paidBy = segValue(sh.querySelector('#f-paid')); x.split = segValue(sh.querySelector('#f-split'));
      await DB.put('fixed', x); S.fixed = [...S.fixed.filter(y => y.id !== x.id), x];
      const n = await processFixed(); closeSheet(); render(); toast(n ? 'Salvata e registrata per questo mese' : 'Spesa fissa salvata', 'happy');
    };
    const del = sh.querySelector('#f-del');
    if (del) del.onclick = async () => { await DB.del('fixed', x.id); S.fixed = S.fixed.filter(y => y.id !== x.id); closeSheet(); render(); };
  });
}

function openBudget(cat) {
  openSheet(`
    <h3>Budget mensile</h3><p class="lead">La barra diventa gialla all’80% e rossa quando lo superate.</p>
    <label class="f"><span>Categoria</span><select id="b-cat">${catOpts(cat || 'svago')}</select></label>
    <label class="f"><span>Budget al mese €</span><input id="b-amount" inputmode="decimal" value="${cat && S.budgets[cat] ? String(S.budgets[cat]).replace('.', ',') : ''}" placeholder="0 per toglierlo"></label>
    <div class="actions"><button class="btn line" id="b-cancel">Annulla</button><button class="btn dark" id="b-save">Salva</button></div>
  `, sh => {
    sh.querySelector('#b-cancel').onclick = closeSheet;
    sh.querySelector('#b-save').onclick = async () => {
      const c = sh.querySelector('#b-cat').value; const v = parsePrice(sh.querySelector('#b-amount').value) || 0;
      if (v) { await DB.put('budgets', { id: c, amount: v }); S.budgets[c] = v; } else { await DB.del('budgets', c); delete S.budgets[c]; }
      closeSheet(); render();
    };
  });
}

// ---------- Scontrino ----------
const SKIP = /(SUBTOT|TOTALE|TOTAL|RESTO|CONTANT|PAGAMENT|CARTA|BANCOMAT|IVA|SCONTO|RESO|CASSA|SCONTRINO|DOCUMENTO|EURO\s*$|P\.?\s*IVA|NUMERO|ARTICOLI|PEZZI|DATA|ORA)/i;
function parseReceipt(text) {
  const lines = text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let total = null;
  for (const l of lines) {
    const m = l.match(/(TOTALE(?: COMPLESSIVO| EURO)?|IMPORTO PAGATO|TOTAL)\D*(\d+[.,]\d{2})/i);
    if (m && !/SUBTOT/i.test(l)) { const v = parseFloat(m[2].replace(',', '.')); if (total == null || v > total) total = v; }
  }
  const items = [];
  for (const l of lines) {
    if (SKIP.test(l)) continue;
    const m = l.match(/^(.{3,}?)\s+[€]?\s*(-?\d+[.,]\d{2})\s*[A-Z%*]{0,2}\d{0,2}%?$/);
    if (!m) continue;
    const price = parseFloat(m[2].replace(',', '.'));
    if (price <= 0 || price > 500) continue;
    const name = m[1].replace(/^\d+\s*[xX*]\s*/, '').replace(/[^\p{L}\d' ]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (name.length < 3) continue;
    items.push({ name, price });
  }
  if (total == null && items.length) total = r2(items.reduce((s, i) => s + i.price, 0));
  return { total, items };
}
const tokens = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3);
function matchItem(name) {
  const t = tokens(name); let best = null, bestScore = 0;
  for (const it of S.items) {
    const p = prefOf(it); const words = tokens(`${it.name} ${p ? p.brand : ''}`);
    let score = 0;
    for (const a of t) if (words.some(w => w === a || (a.length >= 4 && (w.startsWith(a) || a.startsWith(w.slice(0, 4)))))) score++;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return bestScore ? best : null;
}

let tessLoading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tessLoading) tessLoading = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = () => res(window.Tesseract); s.onerror = () => { tessLoading = null; rej(new Error('script')); };
    document.head.appendChild(s);
  });
  return tessLoading;
}

function pickReceipt() {
  openSheet(`
    <div class="sheet-head"><div><h3>Foto dello scontrino</h3><p class="lead">Leggo totale e prodotti, aggiorno i prezzi e divido la spesa.</p></div>${ch('thinking', 'search', 90)}</div>
    ${photoPickerHTML(null, 'Scatta lo scontrino dritto e ben illuminato')}
    <div id="ocr-status" class="vmeta" style="margin:0 6px 10px"></div>
    <div class="actions"><button class="btn line" id="o-cancel">Annulla</button><button class="btn dark" id="o-read">Leggi scontrino</button></div>
    <button class="btn line block" id="o-manual" style="margin-top:10px">Inserisco io il totale</button>
  `, sh => {
    const pick = sh.querySelector('.photo-pick');
    const status = sh.querySelector('#ocr-status');
    sh.querySelector('#o-cancel').onclick = closeSheet;
    sh.querySelector('#o-manual').onclick = () => openExpense(null, { title: 'Spesa', category: 'spesa', photo: pick.dataset.photo || null, source: 'receipt' });
    sh.querySelector('#o-read').onclick = async () => {
      const file = pick.querySelector('input').files[0];
      if (!file) return toast('Prima scatta la foto', 'thinking');
      const photo = pick.dataset.photo || await compressPhoto(file, 1000);
      status.textContent = 'Preparo la lettura…';
      let text = '';
      try {
        const T = await loadTesseract();
        const big = await compressPhoto(file, 1800);
        const res = await T.recognize(big, 'ita', { logger: m => { if (m.status === 'recognizing text') status.textContent = `Leggo lo scontrino… ${Math.round(m.progress * 100)}%`; else if (m.status) status.textContent = 'Scarico il lettore (solo la prima volta)…'; } });
        text = res.data.text || '';
      } catch (err) {
        status.textContent = 'Non riesco a leggere lo scontrino adesso: serve la rete la prima volta, e nell’anteprima non è permessa. Inserisci il totale a mano.';
        return;
      }
      reviewReceipt(parseReceipt(text), photo);
    };
  });
}

function reviewReceipt(parsed, photo) {
  const rows = parsed.items.map(i => ({ ...i, item: matchItem(i.name) }));
  const opts = sel => `<option value="">Non salvare il prezzo</option>${S.items.slice().sort((a, b) => a.name.localeCompare(b.name, 'it')).map(i => `<option value="${i.id}" ${sel && sel.id === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}`;
  openSheet(`
    <div class="sheet-head"><div><h3>Controlla lo scontrino</h3><p class="lead">${rows.length ? `${plural(rows.length, 'riga letta', 'righe lette')}. Collega i prodotti per aggiornare lo storico prezzi.` : 'Non ho trovato righe con prezzo: inserisci almeno il totale.'}</p></div>${ch(rows.length ? 'excited' : 'worried', 'none', 90)}</div>
    <div class="two">
      <label class="f"><span>Totale €</span><input id="rc-total" inputmode="decimal" value="${parsed.total != null ? parsed.total.toFixed(2).replace('.', ',') : ''}"></label>
      <label class="f"><span>Negozio</span><input id="rc-shop" value="${esc(lastShop())}" placeholder="es. Esselunga"></label>
    </div>
    ${rows.map((r, i) => `<div class="rcrow" data-i="${i}"><div><b>${esc(r.name)}</b><select class="rc-item">${opts(r.item)}</select></div><input class="rc-price" inputmode="decimal" value="${r.price.toFixed(2).replace('.', ',')}"></div>`).join('')}
    ${payerSeg('rc-paid', null)}
    <div class="actions"><button class="btn line" id="rc-cancel">Annulla</button><button class="btn dark" id="rc-save">Salva</button></div>
  `, sh => {
    segBind(sh.querySelector('#rc-paid'));
    sh.querySelector('#rc-cancel').onclick = closeSheet;
    sh.querySelector('#rc-save').onclick = async () => {
      const total = parsePrice(sh.querySelector('#rc-total').value);
      if (total == null) return toast('Inserisci il totale', 'thinking');
      const shop = sh.querySelector('#rc-shop').value.trim(); const date = nowIso(); let n = 0;
      for (const row of sh.querySelectorAll('.rcrow')) {
        const id = row.querySelector('.rc-item').value; const price = parsePrice(row.querySelector('.rc-price').value);
        if (!id || price == null) continue;
        const it = S.items.find(x => x.id === id); const p = prefOf(it); if (!p) continue;
        p.prices = [...(p.prices || []), { date, price, shop }]; if (shop) p.shop = shop; await DB.put('products', p); n++;
      }
      await addExpense({ title: `Spesa${shop ? ' ' + shop : ''}`, amount: total, category: 'spesa', paidBy: segValue(sh.querySelector('#rc-paid')), split: 'half', source: 'receipt', photo });
      closeSheet(); render(); toast(`Scontrino salvato${n ? `, ${plural(n, 'prezzo aggiornato', 'prezzi aggiornati')}` : ''}`, 'excited');
    };
  });
}
