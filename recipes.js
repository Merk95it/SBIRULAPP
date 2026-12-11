// SBIRULAPP: ricette, piano pasti settimanale e dieta di coppia.
// Usa le funzioni e lo stato definiti in app.js (S, DB, shot, icon, ch, openSheet, ...).
'use strict';

const MEALS = [['pranzo', 'Pranzo'], ['cena', 'Cena']];
const TAGS = [['vegetariana', 'Vegetariana'], ['vegana', 'Vegana'], ['senzaglutine', 'Senza glutine'], ['senzalattosio', 'Senza lattosio'], ['leggera', 'Leggera']];
const TAG = Object.fromEntries(TAGS);
// una preferenza di dieta è rispettata da una ricetta con almeno uno di questi tag
const PREF_OK = { vegetariana: ['vegetariana', 'vegana'], vegana: ['vegana'], senzaglutine: ['senzaglutine'], senzalattosio: ['senzalattosio', 'vegana'], leggera: ['leggera'] };
const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

const ymd = d => d.toLocaleDateString('sv-SE'); // data locale YYYY-MM-DD
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function weekOf(dayStr) { // lunedì → domenica
  const d = fromYmd(dayStr); const shift = (d.getDay() + 6) % 7;
  const mon = addDays(d, -shift);
  return Array.from({ length: 7 }, (_, i) => ymd(addDays(mon, i)));
}

// ---------- Ricette di prova (con i vostri prodotti) ----------
const SEED_RECIPES = [
  { id: 'seed-r-tortiglioni', name: 'Tortiglioni al pomodoro e grana', minutes: 20, servings: 2, kcal: 480, tags: ['vegetariana'],
    ingredients: [['Tortiglioni integrali', '160 g', 'seed-tortiglioni'], ['Passata di pomodoro', '300 g', 'seed-mutti'], ['Formaggio grattugiato', '30 g', 'seed-biraghi'], ['Basilico', 'qualche foglia'], ['Olio extravergine', '2 cucchiai'], ['Aglio', '1 spicchio']],
    steps: 'Soffriggi l’aglio nell’olio, aggiungi la passata e cuoci 10 minuti con un pizzico di sale.\nCuoci i tortiglioni in acqua salata, scolali al dente.\nSalta la pasta nel sugo, spegni e aggiungi basilico e grana.' },
  { id: 'seed-r-venere-gamberi', name: 'Riso Venere con gamberi e zucchine', minutes: 45, servings: 2, kcal: 520, tags: ['senzaglutine', 'senzalattosio'],
    ingredients: [['Riso Venere', '160 g', 'seed-venere'], ['Gamberi', '200 g'], ['Zucchine', '2'], ['Aglio', '1 spicchio'], ['Olio extravergine', '2 cucchiai'], ['Limone', '1/2']],
    steps: 'Lessa il riso Venere per 40 minuti e scolalo.\nTaglia le zucchine a cubetti e saltale in padella con olio e aglio.\nAggiungi i gamberi per 3 minuti, poi il riso e una scorza di limone.' },
  { id: 'seed-r-venere-freddo', name: 'Insalata di riso Venere', minutes: 45, servings: 2, kcal: 450, tags: ['vegetariana', 'senzaglutine', 'leggera'],
    ingredients: [['Riso Venere', '150 g', 'seed-venere'], ['Pomodorini', '200 g'], ['Mozzarella', '1'], ['Rucola', '1 mazzetto'], ['Olio extravergine', '2 cucchiai']],
    steps: 'Lessa il riso Venere, scolalo e lascialo raffreddare.\nTaglia pomodorini e mozzarella.\nUnisci tutto con la rucola e condisci con olio e sale.' },
  { id: 'seed-r-patate-burger', name: 'Hamburger con patate al forno', minutes: 25, servings: 2, kcal: 650, tags: ['senzalattosio'],
    ingredients: [['Patate al forno', '300 g', 'seed-mccain'], ['Hamburger di manzo', '2'], ['Insalata', '1 cespo'], ['Olio extravergine', '1 cucchiaio']],
    steps: 'Inforna le patate a 200 gradi per circa 20 minuti.\nCuoci gli hamburger in padella 4 minuti per lato.\nServi con insalata condita.' },
  { id: 'seed-r-toast', name: 'Toast burro d’arachidi e fragole', minutes: 5, servings: 2, kcal: 380, tags: ['vegetariana', 'senzalattosio'],
    ingredients: [['Pane integrale', '4 fette'], ['Burro d’arachidi', '40 g', 'seed-peanut'], ['Confettura di fragole', '40 g', 'seed-hero']],
    steps: 'Tosta il pane.\nSpalma burro d’arachidi e confettura.' }
];
const SEED_PROFILES = [
  { id: 'seed-prof-a', name: 'Merk', kcal: 2200, prefs: [], order: 0 },
  { id: 'seed-prof-b', name: 'Partner', kcal: 1800, prefs: [], order: 1 }
];

async function seedRecipes() {
  for (const r of SEED_RECIPES) {
    await DB.put('recipes', { ...r, photo: null, ingredients: r.ingredients.map(([name, qty, itemId]) => ({ name, qty, itemId: S.items.some(i => i.id === itemId) ? itemId : (S.items.find(i => i.name === name) || {}).id || null })) });
  }
  for (const p of SEED_PROFILES) await DB.put('profiles', p);
  const today = ymd(new Date());
  const t1 = ymd(addDays(new Date(), 1));
  await DB.put('plan', { id: `${today}|cena`, date: today, meal: 'cena', recipeId: 'seed-r-tortiglioni' });
  await DB.put('plan', { id: `${t1}|pranzo`, date: t1, meal: 'pranzo', recipeId: 'seed-r-venere-freddo' });
  await DB.put('plan', { id: `${t1}|cena`, date: t1, meal: 'cena', recipeId: 'seed-r-patate-burger' });
}

async function firstRunRecipes() {
  let flag = null;
  try { flag = localStorage.getItem('sbirulapp-recipes'); } catch (e) { /* storage non disponibile */ }
  if (flag === 'v1') return;
  if (!S.recipes.length && !S.profiles.length) { await seedRecipes(); await load(); }
  try { localStorage.setItem('sbirulapp-recipes', 'v1'); } catch (e) { /* ignora */ }
}

// ---------- Utilità ----------
const recipeById = id => S.recipes.find(r => r.id === id);
function itemFor(ing) {
  if (ing.itemId) { const i = S.items.find(x => x.id === ing.itemId); if (i) return i; }
  const n = ing.name.trim().toLowerCase();
  return S.items.find(i => i.name.toLowerCase() === n) || null;
}
// stato di un ingrediente: ok / low / out (dalla dispensa) oppure 'unknown'
function ingStatus(ing) { const i = itemFor(ing); return i ? i.status : 'unknown'; }
function availability(r) {
  const known = r.ingredients.filter(g => ingStatus(g) !== 'unknown');
  const have = known.filter(g => ingStatus(g) !== 'out');
  return { have: have.length, known: known.length, missing: known.length - have.length, unknown: r.ingredients.length - known.length, total: r.ingredients.length };
}
// frase breve sulla disponibilità
const availText = a => a.missing ? `manca ${plural(a.missing, 'cosa', 'cose')}` : a.unknown ? `dispensa ok, ${a.unknown} da controllare` : 'hai tutto';
// ingredienti base che di solito ci sono: in "Prepara la spesa" partono senza spunta
const STAPLES = ['olio', 'sale', 'pepe', 'aglio', 'zucchero', 'aceto', 'farina'];
const isStaple = n => STAPLES.some(w => n.toLowerCase().startsWith(w));
function fitsProfile(r, prof) {
  const bad = (prof.prefs || []).filter(p => !(PREF_OK[p] || [p]).some(t => (r.tags || []).includes(t)));
  return bad;
}
function scaleQty(qty, factor) {
  if (factor === 1) return qty;
  return String(qty).replace(/^(\d+(?:[.,]\d+)?)(\/(\d+))?/, (m, n, frac, den) => {
    let v = parseFloat(n.replace(',', '.')); if (den) v = v / Number(den);
    const out = Math.round(v * factor * 10) / 10;
    return String(out).replace('.', ',');
  });
}
const recipeShot = (r, cls = '') => r.photo
  ? `<div class="shot photo ${cls}"><img src="${esc(r.photo)}" alt="" loading="lazy"></div>`
  : `<div class="shot t-${['arancio', 'viola', 'azzurro', 'rosso', 'blu'][[...r.name].reduce((s, c) => s + c.charCodeAt(0), 0) % 5]} ${cls}"><span class="ini">${esc(r.name.charAt(0).toUpperCase())}</span></div>`;
const tagPills = tags => (tags || []).map(t => `<span class="mini">${esc(TAG[t] || t)}</span>`).join('');

// ---------- Schermata ----------
function renderRecipes() {
  if (!S.day) S.day = ymd(new Date());
  const today = ymd(new Date());
  const week = weekOf(S.day);
  const dayPlan = MEALS.map(([m, label]) => ({ m, label, entry: S.plan[`${S.day}|${m}`] }));
  const dayKcal = dayPlan.reduce((s, x) => s + ((x.entry && recipeById(x.entry.recipeId)) || { kcal: 0 }).kcal, 0);
  const upcoming = Object.values(S.plan).filter(p => p.date >= today && p.date <= week[6] && recipeById(p.recipeId));
  const tonight = S.recipes.map(r => ({ r, a: availability(r) })).filter(x => x.a.known)
    .sort((a, b) => (a.a.missing - b.a.missing) || (b.a.have - a.a.have)).slice(0, 3);
  const d = fromYmd(S.day);

  view.innerHTML = `
    <section class="hero rosso">
      <div>
        <h1>Ricette<br>e dieta</h1>
        <p>${upcoming.length ? `${plural(upcoming.length, 'pasto pianificato', 'pasti pianificati')} da oggi a domenica.` : 'Pianifica i pasti e preparo io la spesa.'}</p>
      </div>
      ${ch('happy', 'chef', 150)}
    </section>
    <div class="days">
      ${week.map(ds => { const x = fromYmd(ds); const has = MEALS.some(([m]) => S.plan[`${ds}|${m}`]);
        return `<button class="day ${ds === S.day ? 'active' : ''} ${ds < today ? 'past' : ''}" data-d="${ds}"><i class="${has ? 'on' : ''}"></i><span>${WEEKDAYS[x.getDay()]}</span><b>${x.getDate()}</b></button>`; }).join('')}
    </div>
    <div class="weeknav"><button class="btn sm line" data-w="-7">Settimana prima</button><button class="btn sm line" data-w="0">Oggi</button><button class="btn sm line" data-w="7">Settimana dopo</button></div>
    <h2 class="sec">${S.day === today ? 'Oggi' : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}</h2>
    <div class="meals">
      ${dayPlan.map(({ m, label, entry }, i) => { const r = entry && recipeById(entry.recipeId);
        if (!r) return `<button class="meal empty ${i ? 't-azzurro' : 't-arancio'}" data-meal="${m}"><span class="mini">${label}</span><b>Cosa mangiamo?</b><span class="addc">${icon('plus')}</span></button>`;
        const a = availability(r);
        return `<button class="meal ${i ? 't-azzurro' : 't-arancio'}" data-meal="${m}" data-r="${r.id}">
          <span class="mini">${label}</span><b>${esc(r.name)}</b>
          <span class="minfo">${icon('clock')} ${r.minutes} min · ${r.kcal} kcal</span>
          <span class="minfo">${a.missing ? `<i class="dot out"></i>${plural(a.missing, 'ingrediente finito', 'ingredienti finiti')}` : `<i class="dot"></i>In dispensa c’è quasi tutto`}</span>
        </button>`; }).join('')}
    </div>
    ${S.profiles.length ? `<div class="diet">${S.profiles.map(p => { const pct = p.kcal ? Math.min(100, Math.round(dayKcal / p.kcal * 100)) : 0;
      const warn = dayPlan.filter(x => x.entry && recipeById(x.entry.recipeId) && fitsProfile(recipeById(x.entry.recipeId), p).length).length;
      return `<button class="dcard" data-prof="${p.id}"><div class="dtop"><b>${esc(p.name)}</b>${icon('edit')}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="vmeta">${dayKcal} di ${p.kcal} kcal tra pranzo e cena${(p.prefs || []).length ? ' · ' + p.prefs.map(x => TAG[x]).join(', ') : ''}</div>
        ${warn ? `<div class="warn">${plural(warn, 'pasto non adatto', 'pasti non adatti')} alla sua dieta</div>` : ''}</button>`; }).join('')}</div>` : ''}
    <button class="btn dark block" id="prepShop" style="margin-top:14px">${icon('bag')} Prepara la spesa della settimana</button>
    ${tonight.length ? `<h2 class="sec">Cosa cucino stasera?</h2><div class="hlist">${tonight.map(({ r, a }) => `
      <button class="rmini" data-open="${r.id}">${recipeShot(r)}<div><b>${esc(r.name)}</b><span class="vmeta">${availText(a)}</span></div></button>`).join('')}</div>` : ''}
    <h2 class="sec rowsec"><span>Ricettario</span><button class="btn sm dark" id="newRecipe">${icon('plus')} Nuova</button></h2>
    ${S.recipes.length ? `<div class="grid">${S.recipes.map(r => { const a = availability(r); return `
      <button class="pcard rcard" data-open="${r.id}">
        ${recipeShot(r)}
        <span class="tag">${icon('clock', 'style="width:14px;height:14px"')}${r.minutes} min</span>
        <div class="pname">${esc(r.name)}${typeof noteBadge === 'function' ? noteBadge('recipe', r.id) : ''}</div>
        <div class="pmeta">${r.kcal} kcal · ${availText(a)}</div>
        <div class="tags">${tagPills(r.tags)}</div>
      </button>`; }).join('')}</div>` : `<div class="empty">${ch('thinking', 'note', 110)}<b>Ancora nessuna ricetta</b><span>Aggiungi la prima con “Nuova”.</span></div>`}`;

  view.querySelectorAll('.day').forEach(b => b.onclick = () => { S.day = b.dataset.d; renderRecipes(); });
  view.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const n = Number(b.dataset.w); S.day = n ? ymd(addDays(fromYmd(S.day), n)) : today; renderRecipes(); });
  view.querySelectorAll('.meal').forEach(b => b.onclick = () => b.dataset.r ? openMeal(S.day, b.dataset.meal) : pickRecipe(S.day, b.dataset.meal));
  view.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openRecipe(b.dataset.open));
  view.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => openProfile(b.dataset.prof));
  $('#newRecipe').onclick = () => openRecipeForm();
  $('#prepShop').onclick = () => prepareShopping(today, week[6]);
}

// ---------- Piano pasti ----------
function pickRecipe(day, meal) {
  const label = MEALS.find(m => m[0] === meal)[1];
  const dlabel = fromYmd(day).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' });
  const ranked = S.recipes.map(r => ({ r, a: availability(r) })).sort((x, y) => x.a.missing - y.a.missing || x.r.name.localeCompare(y.r.name, 'it'));
  openSheet(`
    <div class="sheet-head"><div><h3>${label}</h3><p class="lead">${dlabel}: scegli una ricetta.</p></div>${ch('thinking', 'note', 90)}</div>
    ${ranked.map(({ r, a }) => { const warns = S.profiles.filter(p => fitsProfile(r, p).length).map(p => p.name);
      return `<div class="variant" data-pick="${r.id}">${recipeShot(r)}
      <div><div class="vname">${esc(r.name)}</div><div class="vmeta">${r.minutes} min · ${r.kcal} kcal · ${availText(a)}${warns.length ? ` · non adatta a ${esc(warns.join(' e '))}` : ''}</div></div>
      <button class="btn sm dark">Scegli</button></div>`; }).join('') || '<p class="lead">Prima aggiungi una ricetta.</p>'}
    <button class="btn line block" id="pk-new" style="margin-top:6px">${icon('plus')} Nuova ricetta</button>
  `, sh => {
    sh.querySelectorAll('[data-pick]').forEach(el => el.onclick = async () => {
      const e = { id: `${day}|${meal}`, date: day, meal, recipeId: el.dataset.pick };
      await DB.put('plan', e); S.plan[e.id] = e; closeSheet(); render();
      toast(`${recipeById(e.recipeId).name} in programma`, 'excited');
    });
    sh.querySelector('#pk-new').onclick = () => openRecipeForm(null, { day, meal });
  });
}

function openMeal(day, meal) {
  const e = S.plan[`${day}|${meal}`];
  openRecipe(e.recipeId, { day, meal });
}

// "Prepara la spesa": raccoglie gli ingredienti dei pasti in programma, segna cosa c'è già
async function prepareShopping(from, to) {
  const entries = Object.values(S.plan).filter(p => p.date >= from && p.date <= to && recipeById(p.recipeId)).sort((a, b) => a.id.localeCompare(b.id));
  if (!entries.length) return toast('Nessun pasto in programma da oggi a domenica', 'thinking');
  const map = new Map();
  for (const e of entries) for (const g of recipeById(e.recipeId).ingredients) {
    const it = itemFor(g); const key = it ? 'i:' + it.id : 'n:' + g.name.trim().toLowerCase();
    if (!map.has(key)) map.set(key, { name: it ? it.name : g.name.trim(), item: it, uses: [] });
    map.get(key).uses.push(`${g.qty || ''}`.trim());
  }
  const rows = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const extrasNames = new Set(S.extras.filter(x => !x.done).map(x => x.name.toLowerCase()));
  openSheet(`
    <div class="sheet-head"><div><h3>Prepara la spesa</h3><p class="lead">${plural(entries.length, 'pasto', 'pasti')} fino a domenica. Togli la spunta a ciò che avete già.</p></div>${ch('happy', 'basket', 90)}</div>
    <div class="checks">${rows.map((r, i) => { const inList = r.item ? r.item.status !== 'ok' : extrasNames.has(r.name.toLowerCase());
      const need = r.item ? r.item.status !== 'ok' : !isStaple(r.name);
      return `<label class="check"><input type="checkbox" data-i="${i}" ${need ? 'checked' : ''}><span class="cbox">${icon('check')}</span>
        <span><b>${esc(r.name)}</b><span class="vmeta">${esc(r.uses.filter(Boolean).join(' + ') || '')}${r.item ? ` · in dispensa: ${STATUS_LABEL[r.item.status].toLowerCase()}` : ' · non è in dispensa'}${inList ? ' · già in lista' : ''}</span></span></label>`; }).join('')}</div>
    <div class="actions"><button class="btn line" id="ps-no">Annulla</button><button class="btn dark" id="ps-ok">Metti in lista</button></div>
  `, sh => {
    sh.querySelector('#ps-no').onclick = closeSheet;
    sh.querySelector('#ps-ok').onclick = async () => {
      let n = 0;
      for (const box of sh.querySelectorAll('input[data-i]')) {
        if (!box.checked) continue;
        const r = rows[Number(box.dataset.i)];
        if (r.item) { if (r.item.status === 'ok') { r.item.status = 'low'; await saveItem(r.item); n++; } }
        else if (!extrasNames.has(r.name.toLowerCase())) {
          const e = { id: DB.uid(), name: r.name, done: false, createdAt: nowIso() };
          await DB.put('extras', e); S.extras.push(e); extrasNames.add(r.name.toLowerCase()); n++;
        }
      }
      closeSheet(); render();
      toast(n ? `${plural(n, 'cosa aggiunta', 'cose aggiunte')} alla lista` : 'La lista aveva già tutto', 'excited');
    };
  });
}

// ---------- Ricetta ----------
function openRecipe(id, ctx = null) {
  const r = recipeById(id);
  if (!r) return;
  let servings = r.servings || 2;
  const draw = (keep = 0) => {
    const f = servings / (r.servings || 2);
    const missing = r.ingredients.filter(g => ingStatus(g) === 'out');
    const warns = S.profiles.map(p => ({ p, bad: fitsProfile(r, p) })).filter(x => x.bad.length);
    openSheet(`
      ${r.photo ? recipeShot(r, 'detail-shot') : ''}
      ${ctx ? `<span class="mini" style="margin-bottom:6px">${MEALS.find(m => m[0] === ctx.meal)[1]} di ${fromYmd(ctx.day).toLocaleDateString('it-IT', { weekday: 'long' })}</span>` : ''}
      <h3>${esc(r.name)}</h3>
      <div class="facts"><span>${icon('clock')} ${r.minutes} min</span><span>${icon('flame')} ${r.kcal} kcal</span>
        <span class="stepper">${icon('users')}<button data-s="-1" aria-label="Meno porzioni">−</button><b>${servings}</b><button data-s="1" aria-label="Più porzioni">+</button></span></div>
      <div class="tags" style="margin:4px 0 6px">${tagPills(r.tags)}</div>
      ${warns.map(w => `<div class="warn">Non adatta a ${esc(w.p.name)}: ${w.bad.map(b => TAG[b].toLowerCase()).join(', ')}</div>`).join('')}
      <div class="sub">Ingredienti</div>
      <div class="ings">${r.ingredients.map(g => { const st = ingStatus(g); return `<div class="ing"><i class="dot ${st === 'unknown' ? 'unk' : st}"></i><span>${esc(g.name)}</span><b>${esc(scaleQty(g.qty || '', f))}</b></div>`; }).join('')}</div>
      <div class="vmeta" style="margin:6px 4px 0">Pallino grigio: non è in dispensa, controllate voi.</div>
      ${r.steps ? `<div class="sub">Preparazione</div><ol class="steps">${r.steps.split('\n').filter(Boolean).map((s, i) => `<li><span>${esc(s)}</span>${stepTimerHTML(r.id, i, s)}</li>`).join('')}</ol>` : ''}
      ${typeof noteButton === 'function' ? noteButton('recipe', r.id) : ''}
      <div class="actions" style="flex-wrap:wrap">
        ${missing.length ? `<button class="btn dark" id="r-miss" style="flex-basis:100%">${icon('bag')} ${plural(missing.length, 'ingrediente finito', 'ingredienti finiti')}: già in lista</button>` : ''}
        <button class="btn line" id="r-plan">${ctx ? 'Cambia ricetta' : 'Aggiungi al piano'}</button>
        ${ctx ? '<button class="btn line" id="r-unplan">Togli dal piano</button>' : ''}
        <button class="btn line" id="r-edit">Modifica</button>
      </div>
      <button class="btn danger block" id="r-del" style="margin-top:10px">Elimina ricetta</button>
    `, sh => {
      sh.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { servings = Math.max(1, servings + Number(b.dataset.s)); draw($('#sheet').scrollTop); });
      const miss = sh.querySelector('#r-miss'); if (miss) miss.onclick = () => { closeSheet(); setTab('list'); };
      sh.querySelector('#r-plan').onclick = () => ctx ? pickRecipe(ctx.day, ctx.meal) : planThis(r);
      if (typeof bindNoteButton === 'function') bindNoteButton(sh, () => openRecipe(id, ctx));
      bindStepTimers(sh);
      const un = sh.querySelector('#r-unplan');
      if (un) un.onclick = async () => { const k = `${ctx.day}|${ctx.meal}`; await DB.del('plan', k); delete S.plan[k]; closeSheet(); render(); };
      sh.querySelector('#r-edit').onclick = () => openRecipeForm(r);
      sh.querySelector('#r-del').onclick = async () => {
        if (!(await ask(`Eliminare la ricetta ${r.name}? Sparisce anche dal piano.`, 'Elimina', true, 'worried'))) return openRecipe(id, ctx);
        await DB.del('recipes', r.id); S.recipes = S.recipes.filter(x => x.id !== r.id);
        for (const p of Object.values(S.plan)) if (p.recipeId === r.id) { await DB.del('plan', p.id); delete S.plan[p.id]; }
        render(); toast('Ricetta eliminata', 'sleepy');
      };
    });
    $('#sheet').scrollTop = keep;
  };
  draw();
}

// sceglie giorno e pasto per una ricetta
function planThis(r) {
  const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(new Date(), i)));
  openSheet(`
    <h3>Quando?</h3><p class="lead">${esc(r.name)}</p>
    <div class="slots">${days.map(ds => `<div class="slotday"><b>${fromYmd(ds).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' })}</b>
      ${MEALS.map(([m, l]) => { const busy = S.plan[`${ds}|${m}`]; return `<button class="pill ${busy ? '' : ''}" data-slot="${ds}|${m}">${l}${busy ? ' (occupato)' : ''}</button>`; }).join('')}</div>`).join('')}</div>
  `, sh => sh.querySelectorAll('[data-slot]').forEach(b => b.onclick = async () => {
    const [date, meal] = b.dataset.slot.split('|');
    const e = { id: b.dataset.slot, date, meal, recipeId: r.id };
    await DB.put('plan', e); S.plan[e.id] = e; S.day = date; closeSheet(); render();
    toast('Aggiunta al piano', 'excited');
  }));
}

function openRecipeForm(r = null, planCtx = null) {
  const ings = r ? r.ingredients.map(g => ({ ...g })) : [{ name: '', qty: '', itemId: null }, { name: '', qty: '', itemId: null }];
  const tags = new Set(r ? r.tags : []);
  const pantryNames = S.items.map(i => i.name).sort((a, b) => a.localeCompare(b, 'it'));
  const ingRow = (g, i) => `<div class="ingrow" data-i="${i}"><input class="ing-n" list="pantry-names" placeholder="Ingrediente" value="${esc(g.name)}"><input class="ing-q" placeholder="Quantità" value="${esc(g.qty)}"><button type="button" class="round sm" data-rm="${i}" aria-label="Togli">${icon('close')}</button></div>`;
  openSheet(`
    <div class="sheet-head"><div><h3>${r ? 'Modifica ricetta' : 'Nuova ricetta'}</h3><p class="lead">Gli ingredienti scritti come in dispensa si collegano da soli.</p></div>${ch('happy', 'chef', 90)}</div>
    ${photoPickerHTML(r && r.photo, 'Foto del piatto (facoltativa)')}
    <label class="f"><span>Nome</span><input id="r-name" value="${esc(r ? r.name : '')}" placeholder="es. Pasta al pesto"></label>
    <div class="three">
      <label class="f"><span>Minuti</span><input id="r-min" inputmode="numeric" value="${r ? r.minutes : ''}" placeholder="20"></label>
      <label class="f"><span>Porzioni</span><input id="r-serv" inputmode="numeric" value="${r ? r.servings : 2}"></label>
      <label class="f"><span>Kcal a porzione</span><input id="r-kcal" inputmode="numeric" value="${r ? r.kcal : ''}" placeholder="500"></label>
    </div>
    <span class="f"><span>Adatta a</span></span>
    <div class="pills wrap" id="r-tags">${TAGS.map(([t, l]) => `<button type="button" class="pill ${tags.has(t) ? 'active' : ''}" data-t="${t}">${l}</button>`).join('')}</div>
    <span class="f"><span>Ingredienti</span></span>
    <datalist id="pantry-names">${pantryNames.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="r-ings">${ings.map(ingRow).join('')}</div>
    <button type="button" class="btn line block" id="r-addIng" style="margin-bottom:12px">${icon('plus')} Ingrediente</button>
    <label class="f"><span>Preparazione, un passaggio per riga</span><textarea id="r-steps" rows="5">${esc(r ? r.steps : '')}</textarea></label>
    <div class="actions"><button class="btn line" id="r-cancel">Annulla</button><button class="btn dark" id="r-save">Salva</button></div>
  `, sh => {
    const box = sh.querySelector('#r-ings');
    const sync = () => box.querySelectorAll('.ingrow').forEach(row => { const g = ings[Number(row.dataset.i)]; const nn = row.querySelector('.ing-n').value; if (nn !== g.name) g.itemId = null; g.name = nn; g.qty = row.querySelector('.ing-q').value; });
    const redraw = () => { box.innerHTML = ings.map(ingRow).join(''); bindRm(); };
    const bindRm = () => box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { sync(); ings.splice(Number(b.dataset.rm), 1); redraw(); });
    bindRm();
    sh.querySelector('#r-addIng').onclick = () => { sync(); ings.push({ name: '', qty: '', itemId: null }); redraw(); box.querySelector('.ingrow:last-child .ing-n').focus(); };
    sh.querySelectorAll('#r-tags .pill').forEach(b => b.onclick = () => { const t = b.dataset.t; tags.has(t) ? tags.delete(t) : tags.add(t); b.classList.toggle('active'); });
    sh.querySelector('#r-cancel').onclick = () => r ? openRecipe(r.id) : closeSheet();
    sh.querySelector('#r-save').onclick = async () => {
      sync();
      const name = sh.querySelector('#r-name').value.trim();
      if (!name) return toast('Scrivi il nome della ricetta', 'thinking');
      const rec = {
        id: r ? r.id : DB.uid(), name,
        photo: sh.querySelector('.photo-pick').dataset.photo || (r && r.photo) || null,
        minutes: parseInt(sh.querySelector('#r-min').value, 10) || 0,
        servings: parseInt(sh.querySelector('#r-serv').value, 10) || 2,
        kcal: parseInt(sh.querySelector('#r-kcal').value, 10) || 0,
        tags: [...tags],
        ingredients: ings.filter(g => g.name.trim()).map(g => ({ name: g.name.trim(), qty: g.qty.trim(), itemId: g.itemId || (S.items.find(i => i.name.toLowerCase() === g.name.trim().toLowerCase()) || {}).id || null })),
        steps: sh.querySelector('#r-steps').value.trim()
      };
      await DB.put('recipes', rec);
      S.recipes = [...S.recipes.filter(x => x.id !== rec.id), rec].sort((a, b) => a.name.localeCompare(b.name, 'it'));
      if (planCtx) { const e = { id: `${planCtx.day}|${planCtx.meal}`, date: planCtx.day, meal: planCtx.meal, recipeId: rec.id }; await DB.put('plan', e); S.plan[e.id] = e; }
      render(); openRecipe(rec.id); toast('Ricetta salvata', 'excited');
    };
  });
}

// ---------- Dieta ----------
function openProfile(id) {
  const p = S.profiles.find(x => x.id === id);
  const prefs = new Set(p.prefs || []);
  openSheet(`
    <div class="sheet-head"><div><h3>Dieta di ${esc(p.name)}</h3><p class="lead">Calorie del giorno e preferenze: le ricette non adatte vengono segnalate.</p></div>${ch('wink', 'heart', 90)}</div>
    <div class="two">
      <label class="f"><span>Nome</span><input id="p-name" value="${esc(p.name)}"></label>
      <label class="f"><span>Kcal al giorno</span><input id="p-kcal" inputmode="numeric" value="${p.kcal || ''}"></label>
    </div>
    <span class="f"><span>Mangia solo ricette</span></span>
    <div class="pills wrap" id="p-prefs">${TAGS.map(([t, l]) => `<button type="button" class="pill ${prefs.has(t) ? 'active' : ''}" data-t="${t}">${l}</button>`).join('')}</div>
    <p class="vmeta" style="margin:0 6px 10px">Le calorie del piano contano una porzione di pranzo e una di cena.</p>
    <div class="actions"><button class="btn line" id="p-cancel">Annulla</button><button class="btn dark" id="p-save">Salva</button></div>
  `, sh => {
    sh.querySelectorAll('#p-prefs .pill').forEach(b => b.onclick = () => { const t = b.dataset.t; prefs.has(t) ? prefs.delete(t) : prefs.add(t); b.classList.toggle('active'); });
    sh.querySelector('#p-cancel').onclick = closeSheet;
    sh.querySelector('#p-save').onclick = async () => {
      p.name = sh.querySelector('#p-name').value.trim() || p.name;
      p.kcal = parseInt(sh.querySelector('#p-kcal').value, 10) || 0;
      p.prefs = [...prefs];
      await DB.put('profiles', p); closeSheet(); render(); toast(`Dieta di ${p.name} aggiornata`, 'happy');
    };
  });
}

// ---------- Timer nei passaggi ----------
// Un timer per passaggio: parte dai minuti scritti nel testo (es. "cuoci 10 minuti"), si cambia con − e +.
// Continua anche chiudendo la ricetta: la barretta in basso mostra quanto manca.
const RTIMERS = {}; // chiave "ricetta|passaggio" -> { end, min, done, rid, label }
const RTMIN = {};   // minuti scelti prima di avviare
function stepMinutes(text) {
  const h = text.match(/(\d+(?:[.,]\d+)?)\s*or[ae]\b/i);
  const m = text.match(/(\d+)\s*(?:-\s*\d+\s*)?(?:minuti|minuto|min\b|')/i);
  const v = (h ? parseFloat(h[1].replace(',', '.')) * 60 : 0) + (m ? parseInt(m[1], 10) : 0);
  return v > 0 ? Math.min(600, Math.round(v)) : 0;
}
const fmtClock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); };

function stepTimerHTML(rid, i, text) {
  const k = `${rid}|${i}`; const t = RTIMERS[k];
  const min = RTMIN[k] || stepMinutes(text) || 5;
  let inner;
  if (t && t.done) inner = `<span class="st-clock done">Tempo scaduto</span><button type="button" class="btn sm dark" data-tk="${k}" data-ta="ok">OK</button>`;
  else if (t) inner = `<span class="st-clock" data-tclock="${k}">${fmtClock(t.end - Date.now())}</span><button type="button" class="btn sm danger" data-tk="${k}" data-ta="stop">Stop</button>`;
  else inner = `<button type="button" class="round xs" data-tk="${k}" data-ta="-1" aria-label="Un minuto in meno">−</button>
    <button type="button" class="btn sm line st-go" data-tk="${k}" data-ta="start" data-min="${min}">${icon('clock')} Avvia ${min} min</button>
    <button type="button" class="round xs" data-tk="${k}" data-ta="1" aria-label="Un minuto in più">+</button>`;
  return `<div class="stimer ${t ? (t.done ? 'is-done' : 'is-on') : ''}" data-tbox="${k}" data-text="${esc(text)}">${inner}</div>`;
}

function bindStepTimers(root) {
  root.querySelectorAll('[data-tbox]').forEach(box => {
    box.querySelectorAll('[data-ta]').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const k = b.dataset.tk; const a = b.dataset.ta; const text = box.dataset.text; const [rid] = k.split('|');
      if (a === '-1' || a === '1') RTMIN[k] = Math.max(1, Math.min(600, (RTMIN[k] || stepMinutes(text) || 5) + Number(a)));
      if (a === 'start') {
        const min = Number(b.dataset.min) || 5;
        const r = recipeById(rid);
        RTIMERS[k] = { end: Date.now() + min * 60000, min, rid, label: `${r ? r.name : 'Ricetta'}, passaggio ${Number(k.split('|')[1]) + 1}` };
        timerAudio(true);
        if ('Notification' in window && Notification.permission === 'default' && Notification.requestPermission) Notification.requestPermission().catch(() => {});
        toast(`Timer avviato: ${min} min`, 'excited');
      }
      if (a === 'stop' || a === 'ok') delete RTIMERS[k];
      refreshStepTimer(k);
      timerTick();
    });
  });
}
function refreshStepTimer(k) {
  const box = document.querySelector(`[data-tbox="${k}"]`); if (!box) return;
  const [rid, i] = k.split('|');
  box.outerHTML = stepTimerHTML(rid, Number(i), box.dataset.text);
  const nb = document.querySelector(`[data-tbox="${k}"]`); if (nb) bindStepTimers(nb.parentElement);
}

let timerAC = null;
function timerAudio(unlock) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!timerAC) timerAC = new AC();
    if (timerAC.state === 'suspended') timerAC.resume();
    if (unlock) return;
    const t0 = timerAC.currentTime;
    for (let n = 0; n < 6; n++) {
      const o = timerAC.createOscillator(); const g = timerAC.createGain();
      o.type = 'sine'; o.frequency.value = n % 2 ? 660 : 880;
      g.gain.setValueAtTime(0.0001, t0 + n * 0.32); g.gain.exponentialRampToValueAtTime(0.35, t0 + n * 0.32 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n * 0.32 + 0.26);
      o.connect(g).connect(timerAC.destination); o.start(t0 + n * 0.32); o.stop(t0 + n * 0.32 + 0.3);
    }
  } catch (e) { /* audio non disponibile */ }
}

let timerIv = null;
function timerTick() {
  const now = Date.now();
  for (const [k, t] of Object.entries(RTIMERS)) {
    if (t.done) continue;
    if (t.end <= now) {
      t.done = true; refreshStepTimer(k);
      timerAudio(false);
      if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
      if (typeof sendNotice === 'function' && document.visibilityState !== 'visible') sendNotice('Timer finito', t.label);
      else toast(`Tempo scaduto: ${t.label}`, 'excited');
    } else {
      const el = document.querySelector(`[data-tclock="${k}"]`); if (el) el.textContent = fmtClock(t.end - now);
    }
  }
  timerBar();
  const running = Object.values(RTIMERS).some(t => !t.done);
  if (running && !timerIv) timerIv = setInterval(timerTick, 500);
  if (!running && timerIv) { clearInterval(timerIv); timerIv = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') timerTick(); });

// barretta in basso con i timer attivi, visibile anche fuori dalla ricetta
function timerBar() {
  let bar = document.getElementById('rtimerBar');
  const list = Object.entries(RTIMERS);
  if (!list.length) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'rtimerBar'; bar.className = 'rtbar'; document.body.append(bar); }
  const html = list.map(([k, t]) => `<button type="button" class="rtpill ${t.done ? 'done' : ''}" data-rt="${k}">${icon('clock')}<b>${t.done ? 'Finito' : fmtClock(t.end - Date.now())}</b><span>${esc(t.label)}</span></button>`).join('');
  if (bar.dataset.h !== html) {
    bar.innerHTML = html; bar.dataset.h = html;
    bar.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { const t = RTIMERS[b.dataset.rt]; if (t) { if (S.tab !== 'recipes') setTab('recipes'); openRecipe(t.rid); } });
  }
}
