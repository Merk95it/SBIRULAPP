// SBIRULAPP: ricette, piano pasti settimanale e dieta di coppia.
// Usa le funzioni e lo stato definiti in app.js (S, DB, shot, icon, ch, openSheet, ...).
'use strict';

const MEALS = [['colazione', 'Colazione'], ['spuntino', 'Spuntino'], ['pranzo', 'Pranzo'], ['merenda', 'Merenda'], ['cena', 'Cena']];
const MAIN_MEALS = ['pranzo', 'cena']; // sempre visibili; gli altri compaiono quando c'è qualcosa in programma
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
// Piano: "giorno|pasto" è il pasto di tutti (insieme), "giorno|pasto|persona" è il piatto diverso di una persona.
// "slot" = "pasto" oppure "pasto|persona".
const slotMeal = slot => String(slot).split('|')[0];
const slotWho = slot => String(slot).split('|')[1] || null;
const mealLabel = m => (MEALS.find(x => x[0] === m) || [m, m])[1];
const personName = id => (S.profiles.find(p => p.id === id) || {}).name || '';
const slotLabel = slot => mealLabel(slotMeal(slot)) + (slotWho(slot) ? ` di ${personName(slotWho(slot))}` : '');
const planRecipe = (day, slot) => { const e = S.plan[`${day}|${slot}`]; return e ? recipeById(e.recipeId) : null; };
// cosa mangia una persona: il suo piatto se il pasto è diviso, altrimenti quello di tutti
function mealFor(day, meal, pid) { return (pid && planRecipe(day, `${meal}|${pid}`)) || planRecipe(day, meal); }
const mealsOfDay = day => MEALS.filter(([m]) => MAIN_MEALS.includes(m) || Object.keys(S.plan).some(k => k.startsWith(`${day}|${m}`) && recipeById(S.plan[k].recipeId)));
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
  if (!S.dietWho || (S.dietWho !== 'all' && !S.profiles.some(p => p.id === S.dietWho))) S.dietWho = 'all';
  const today = ymd(new Date());
  const week = weekOf(S.day);
  const many = S.profiles.length > 1;
  const who = S.dietWho === 'all' ? null : S.dietWho;
  const meals = mealsOfDay(S.day);
  const hidden = MEALS.filter(([m]) => !meals.some(x => x[0] === m));
  const upcoming = Object.values(S.plan).filter(p => p.date >= today && p.date <= week[6] && recipeById(p.recipeId) && !p.who);
  const cook = S.recipes.filter(r => !r.diet);
  const dietMeals = S.recipes.filter(r => r.diet);
  if (!dietMeals.length) S.rView = 'recipes';
  const shown = S.rView === 'diet' ? dietMeals : cook;
  const tonight = cook.map(r => ({ r, a: availability(r) })).filter(x => x.a.known)
    .sort((a, b) => (a.a.missing - b.a.missing) || (b.a.have - a.a.have)).slice(0, 3);
  const d = fromYmd(S.day);
  const profs = who ? S.profiles.filter(p => p.id === who) : S.profiles;

  view.innerHTML = `
    <section class="hero rosso">
      <div>
        <h1>Ricette<br>e dieta</h1>
        <p>${upcoming.length ? `${plural(upcoming.length, 'pasto pianificato', 'pasti pianificati')} da oggi a domenica.` : 'Pianifica i pasti e preparo io la spesa.'}</p>
      </div>
      ${ch('happy', 'chef', 150)}
    </section>
    ${many ? `<div class="pills" id="dietWho"><button class="pill ${who ? '' : 'active'}" data-who="all">Tutti</button>${S.profiles.map(p => `<button class="pill ${who === p.id ? 'active' : ''}" data-who="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
    <div class="days">
      ${week.map(ds => { const x = fromYmd(ds); const has = Object.keys(S.plan).some(k => k.startsWith(ds + '|') && (!who || !S.plan[k].who || S.plan[k].who === who));
        return `<button class="day ${ds === S.day ? 'active' : ''} ${ds < today ? 'past' : ''}" data-d="${ds}"><i class="${has ? 'on' : ''}"></i><span>${WEEKDAYS[x.getDay()]}</span><b>${x.getDate()}</b></button>`; }).join('')}
    </div>
    <div class="weeknav"><button class="btn sm line" data-w="-7">Settimana prima</button><button class="btn sm line" data-w="0">Oggi</button><button class="btn sm line" data-w="7">Settimana dopo</button></div>
    <h2 class="sec">${S.day === today ? 'Oggi' : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}${who ? ` <span class="vmeta">· ${esc(personName(who))}</span>` : ''}</h2>
    <div class="meals">${meals.map(([m, label], i) => mealCardHTML(S.day, m, label, i % 2 ? 't-azzurro' : 't-arancio', who)).join('')}</div>
    ${hidden.length ? `<div class="addmeals">${hidden.map(([m, l]) => `<button class="btn sm line" data-addmeal="${m}">${icon('plus')} ${l}</button>`).join('')}</div>` : ''}
    ${profs.length ? `<div class="diet ${profs.length === 1 ? 'one' : ''}">${profs.map(p => {
      const rs = meals.map(([m]) => mealFor(S.day, m, p.id)).filter(Boolean);
      const kcal = rs.reduce((t, r) => t + (r.kcal || 0), 0);
      const pct = p.kcal ? Math.min(100, Math.round(kcal / p.kcal * 100)) : 0;
      const warn = rs.filter(r => fitsProfile(r, p).length).length;
      return `<button class="dcard" data-prof="${p.id}"><div class="dtop"><b>${esc(p.name)}</b>${icon('edit')}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="vmeta">${kcal} di ${p.kcal} kcal nei pasti del giorno${(p.prefs || []).length ? ' · ' + p.prefs.map(x => TAG[x]).join(', ') : ''}</div>
        ${warn ? `<div class="warn">${plural(warn, 'pasto non adatto', 'pasti non adatti')} alla sua dieta</div>` : ''}</button>`; }).join('')}</div>` : ''}
    <button class="btn dark block" id="prepShop" style="margin-top:14px">${icon('bag')} Prepara la spesa della settimana</button>
    <button class="btn line block" id="dietPdf" style="margin-top:8px">${icon('book')} Incolla la dieta dal PDF</button>
    ${tonight.length ? `<h2 class="sec">Cosa cucino stasera?</h2><div class="hlist">${tonight.map(({ r, a }) => `
      <button class="rmini" data-open="${r.id}">${recipeShot(r)}<div><b>${esc(r.name)}</b><span class="vmeta">${availText(a)}</span></div></button>`).join('')}</div>` : ''}
    <h2 class="sec rowsec"><span>Ricettario</span><span class="rowbtns"><button class="btn sm line" id="linkRecipe">${icon('plus')} Da link</button><button class="btn sm dark" id="newRecipe">${icon('plus')} Nuova</button></span></h2>
    ${dietMeals.length ? `<div class="pills" id="rView"><button class="pill ${S.rView !== 'diet' ? 'active' : ''}" data-v="recipes">Ricette<span class="n">${cook.length}</span></button><button class="pill ${S.rView === 'diet' ? 'active' : ''}" data-v="diet">Pasti della dieta<span class="n">${dietMeals.length}</span></button></div>` : ''}
    ${shown.length ? `<div class="grid">${shown.map(r => { const a = availability(r); return `
      <button class="pcard rcard" data-open="${r.id}">
        ${recipeShot(r)}
        ${r.minutes ? `<span class="tag">${icon('clock', 'style="width:14px;height:14px"')}${r.minutes} min</span>` : ''}
        <div class="pname">${esc(r.name)}${typeof noteBadge === 'function' ? noteBadge('recipe', r.id) : ''}</div>
        <div class="pmeta">${r.kcal ? `${r.kcal} kcal · ` : r.diet ? `${mealLabel(r.meal || '')} · ` : ''}${availText(a)}</div>
        <div class="tags">${tagPills(r.tags)}</div>
      </button>`; }).join('')}</div>` : `<div class="empty">${ch('thinking', 'note', 110)}<b>Ancora nessuna ricetta</b><span>Aggiungi la prima con “Nuova”.</span></div>`}`;

  view.querySelectorAll('.day').forEach(b => b.onclick = () => { S.day = b.dataset.d; renderRecipes(); });
  view.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const n = Number(b.dataset.w); S.day = n ? ymd(addDays(fromYmd(S.day), n)) : today; renderRecipes(); });
  view.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { S.dietWho = b.dataset.who; renderRecipes(); });
  view.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.rView = b.dataset.v; renderRecipes(); });
  view.querySelectorAll('[data-slot]').forEach(b => b.onclick = ev => {
    const sp = ev.target.closest('[data-split]');
    if (sp) { ev.stopPropagation(); return splitMeal(S.day, sp.dataset.split); }
    const slot = b.dataset.slot;
    S.plan[`${S.day}|${slot}`] ? openMeal(S.day, slot) : pickRecipe(S.day, slot);
  });
  view.querySelectorAll('[data-addmeal]').forEach(b => b.onclick = () => pickRecipe(S.day, who ? `${b.dataset.addmeal}|${who}` : b.dataset.addmeal));
  view.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openRecipe(b.dataset.open));
  view.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => openProfile(b.dataset.prof));
  $('#newRecipe').onclick = () => openRecipeForm();
  $('#linkRecipe').onclick = () => openRecipeImport();
  $('#prepShop').onclick = () => prepareShopping(today, week[6]);
  $('#dietPdf').onclick = () => openDietImport();
}

// Una card per pasto. Con "Tutti": un piatto unico (insieme) oppure le righe di ciascuno se il pasto è diviso.
// Con una persona scelta: solo il suo piatto.
function mealCardHTML(day, m, label, tint, who) {
  const many = S.profiles.length > 1;
  const info = r => r.diet
    ? `<span class="minfo">${plural(r.ingredients.length, 'alimento', 'alimenti')} della dieta${r.kcal ? ` · ${r.kcal} kcal` : ''}</span>`
    : `<span class="minfo">${icon('clock')} ${r.minutes} min${r.kcal ? ` · ${r.kcal} kcal` : ''}</span>`;
  const filled = (r, tag, slot, extra = '') => { const a = availability(r);
    return `<button class="meal ${tint}" data-slot="${slot}">
      <span class="mini">${tag}</span><b>${esc(r.name)}</b>${info(r)}
      ${r.diet ? '' : `<span class="minfo">${a.missing ? `<i class="dot out"></i>${plural(a.missing, 'ingrediente finito', 'ingredienti finiti')}` : `<i class="dot"></i>In dispensa c’è quasi tutto`}</span>`}${extra}
    </button>`; };
  const empty = (tag, q, slot) => `<button class="meal empty ${tint}" data-slot="${slot}"><span class="mini">${tag}</span><b>${q}</b><span class="addc">${icon('plus')}</span></button>`;
  const shared = planRecipe(day, m);
  if (who) {
    const own = planRecipe(day, `${m}|${who}`);
    const r = own || shared;
    if (!r) return empty(label, `Cosa mangia ${esc(personName(who))}?`, `${m}|${who}`);
    return filled(r, `${label}${many ? (own ? ` · solo ${esc(personName(who))}` : ' · insieme') : ''}`, own ? `${m}|${who}` : m);
  }
  const split = many && S.profiles.some(p => planRecipe(day, `${m}|${p.id}`));
  if (split) {
    return `<div class="meal split ${tint}"><span class="mini">${label} · diviso</span>
      ${S.profiles.map(p => { const own = planRecipe(day, `${m}|${p.id}`); const r = own || shared;
        return `<button class="mrow" data-slot="${own || !shared ? `${m}|${p.id}` : m}"><span class="who">${esc(p.name)}</span><b>${r ? esc(r.name) : 'Da scegliere'}</b></button>`; }).join('')}
    </div>`;
  }
  if (!shared) return empty(label, 'Cosa mangiamo?', m);
  return filled(shared, `${label}${many ? ' · insieme' : ''}`, m, many ? `<span class="splitbtn" data-split="${m}">Dividi</span>` : '');
}

// "Dividi": una persona mangia una cosa diversa dagli altri
function splitMeal(day, m) {
  openSheet(`
    <div class="sheet-head"><div><h3>${mealLabel(m)} diviso</h3><p class="lead">Chi mangia una cosa diversa? Gli altri restano con il piatto di tutti.</p></div>${ch('thinking', 'note', 90)}</div>
    <div class="checks">${S.profiles.map(p => `<button class="variant" data-p="${p.id}"><div><div class="vname">${esc(p.name)}</div><div class="vmeta">${planRecipe(day, `${m}|${p.id}`) ? esc(planRecipe(day, `${m}|${p.id}`).name) : 'Scegli il suo piatto'}</div></div><span class="btn sm dark">Scegli</span></button>`).join('')}</div>
  `, sh => sh.querySelectorAll('[data-p]').forEach(b => b.onclick = () => pickRecipe(day, `${m}|${b.dataset.p}`)));
}

// ---------- Piano pasti ----------
function pickRecipe(day, slot) {
  const label = slotLabel(slot);
  const dlabel = fromYmd(day).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' });
  // prima i pasti della dieta pensati per questo pasto, poi le ricette
  const fit = r => r.diet ? (r.meal === slotMeal(slot) ? 0 : 2) : 1;
  const ranked = S.recipes.map(r => ({ r, a: availability(r) })).sort((x, y) => fit(x.r) - fit(y.r) || x.a.missing - y.a.missing || x.r.name.localeCompare(y.r.name, 'it'));
  openSheet(`
    <div class="sheet-head"><div><h3>${label}</h3><p class="lead">${dlabel}: scegli una ricetta.</p></div>${ch('thinking', 'note', 90)}</div>
    ${ranked.map(({ r, a }) => { const warns = S.profiles.filter(p => fitsProfile(r, p).length).map(p => p.name);
      return `<div class="variant" data-pick="${r.id}">${recipeShot(r)}
      <div><div class="vname">${esc(r.name)}</div><div class="vmeta">${r.diet ? `pasto della dieta · ${mealLabel(r.meal || '').toLowerCase()}` : `${r.minutes} min · ${r.kcal} kcal`} · ${availText(a)}${warns.length ? ` · non adatta a ${esc(warns.join(' e '))}` : ''}</div></div>
      <button class="btn sm dark">Scegli</button></div>`; }).join('') || '<p class="lead">Prima aggiungi una ricetta.</p>'}
    <button class="btn line block" id="pk-new" style="margin-top:6px">${icon('plus')} Nuova ricetta</button>
  `, sh => {
    sh.querySelectorAll('[data-pick]').forEach(el => el.onclick = async () => {
      const e = { id: `${day}|${slot}`, date: day, meal: slotMeal(slot), recipeId: el.dataset.pick };
      if (slotWho(slot)) e.who = slotWho(slot);
      await DB.put('plan', e); S.plan[e.id] = e; closeSheet(); render();
      toast(`${recipeById(e.recipeId).name} in programma`, 'excited');
    });
    sh.querySelector('#pk-new').onclick = () => openRecipeForm(null, { day, meal: slot });
  });
}

function openMeal(day, slot) {
  const e = S.plan[`${day}|${slot}`];
  if (e) openRecipe(e.recipeId, { day, meal: slot });
}

// "Prepara la spesa": raccoglie gli ingredienti dei pasti in programma, segna cosa c'è già
async function prepareShopping(from, to) {
  const nobody = p => !p.who && S.profiles.length > 1 && S.profiles.every(x => S.plan[`${p.date}|${p.meal}|${x.id}`]);
  const entries = Object.values(S.plan).filter(p => p.date >= from && p.date <= to && recipeById(p.recipeId) && !nobody(p)).sort((a, b) => a.id.localeCompare(b.id));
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
      ${ctx ? `<span class="mini" style="margin-bottom:6px">${esc(slotLabel(ctx.meal))}, ${fromYmd(ctx.day).toLocaleDateString('it-IT', { weekday: 'long' })}</span>` : ''}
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
    <div class="sheet-head"><div><h3>${r && r.id ? 'Modifica ricetta' : r ? 'Controlla la ricetta' : 'Nuova ricetta'}</h3><p class="lead">${r && r.source && !r.id ? `Presa da ${esc(r.site || 'internet')}: correggi quello che vuoi, poi salva.` : 'Gli ingredienti scritti come in dispensa si collegano da soli.'}</p></div>${ch('happy', 'chef', 90)}</div>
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
    sh.querySelector('#r-cancel').onclick = () => r && r.id ? openRecipe(r.id) : closeSheet();
    sh.querySelector('#r-save').onclick = async () => {
      sync();
      const name = sh.querySelector('#r-name').value.trim();
      if (!name) return toast('Scrivi il nome della ricetta', 'thinking');
      const rec = {
        id: r && r.id ? r.id : DB.uid(), name,
        photo: sh.querySelector('.photo-pick').dataset.photo || (r && r.photo) || null,
        minutes: parseInt(sh.querySelector('#r-min').value, 10) || 0,
        servings: parseInt(sh.querySelector('#r-serv').value, 10) || 2,
        kcal: parseInt(sh.querySelector('#r-kcal').value, 10) || 0,
        tags: [...tags],
        ingredients: ings.filter(g => g.name.trim()).map(g => ({ name: g.name.trim(), qty: g.qty.trim(), itemId: g.itemId || (S.items.find(i => i.name.toLowerCase() === g.name.trim().toLowerCase()) || {}).id || null })),
        steps: sh.querySelector('#r-steps').value.trim(),
        ...(r && r.source ? { source: r.source, site: r.site || '' } : {}),
        ...(r && r.diet ? { diet: true, meal: r.meal || '', sig: r.sig || '' } : {})
      };
      await DB.put('recipes', rec);
      S.recipes = [...S.recipes.filter(x => x.id !== rec.id), rec].sort((a, b) => a.name.localeCompare(b.name, 'it'));
      if (planCtx) { const e = { id: `${planCtx.day}|${planCtx.meal}`, date: planCtx.day, meal: slotMeal(planCtx.meal), recipeId: rec.id }; if (slotWho(planCtx.meal)) e.who = slotWho(planCtx.meal); await DB.put('plan', e); S.plan[e.id] = e; }
      render(); openRecipe(rec.id); toast('Ricetta salvata', 'excited');
    };
  });
}

// ---------- Ricetta da un link ----------
// Il server (funzione Supabase "import-recipe") apre la pagina e legge la scheda ricetta che i siti pubblicano per Google.
// Qui si mostra solo una bozza: si salva dopo averla controllata.
const linkInText = t => { const m = String(t || '').match(/https?:\/\/[^\s<>"']+/i); return m ? m[0].replace(/[).,;]+$/, '') : ''; };

function openRecipeImport(prefill = '') {
  openSheet(`
    <div class="sheet-head"><div><h3>Ricetta da un link</h3><p class="lead">Copia il link da GialloZafferano, Cucchiaio d’Argento, Benedetta o altri siti di ricette. Prima di salvare puoi correggere tutto.</p></div>${ch('thinking', 'chef', 90)}</div>
    <label class="f"><span>Link della ricetta</span><input id="ri-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://ricette.giallozafferano.it/..." value="${esc(prefill)}"></label>
    <div class="actions">
      <button class="btn line" id="ri-paste">Incolla</button>
      <button class="btn dark" id="ri-go">Importa</button>
    </div>
    <p class="vmeta" id="ri-msg" style="margin:10px 4px 0"></p>
  `, sh => {
    const inp = sh.querySelector('#ri-url'), go = sh.querySelector('#ri-go'), msg = sh.querySelector('#ri-msg');
    sh.querySelector('#ri-paste').onclick = async () => {
      try { const t = await navigator.clipboard.readText(); const u = linkInText(t); if (u) { inp.value = u; go.click(); } else msg.textContent = 'Negli appunti non c’è un link.'; }
      catch (e) { inp.focus(); msg.textContent = 'Tieni premuto nel campo e scegli Incolla.'; }
    };
    inp.onkeydown = e => { if (e.key === 'Enter') go.click(); };
    go.onclick = async () => {
      const url = linkInText(inp.value) || (/^[\w-]+(\.[\w-]+)+\//.test(inp.value.trim()) ? 'https://' + inp.value.trim() : '');
      if (!url) { msg.textContent = 'Scrivi o incolla un link che inizia con https://'; return; }
      go.disabled = true; go.textContent = 'Leggo la ricetta…'; msg.textContent = '';
      try {
        const draft = await fetchRecipeFromLink(url);
        openRecipeForm(draft);
        toast('Ricetta trovata, controllala e salva', 'excited');
      } catch (e) {
        go.disabled = false; go.textContent = 'Importa';
        msg.textContent = e.message || 'Non ci sono riuscito, riprova.';
      }
    };
    if (prefill) go.click();
  });
}

async function fetchRecipeFromLink(url) {
  const cfg = window.SBIRULAPP_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseKey) throw new Error('Serve il server Supabase (config.js) per leggere i link.');
  if (!navigator.onLine) throw new Error('Sei offline: per leggere un link serve la rete.');
  let res, data = {};
  try {
    res = await fetch(`${cfg.supabaseUrl.replace(/\/$/, '')}/functions/v1/import-recipe`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseKey }, body: JSON.stringify({ url })
    });
    data = await res.json().catch(() => ({}));
  } catch (e) { throw new Error('Il server non risponde, riprova tra poco.'); }
  if (!res.ok || !data.recipe) {
    if (data.error) throw new Error(data.error);
    if (res.status === 404) throw new Error('La funzione “import-recipe” non è ancora attiva sul server Supabase.');
    throw new Error('Non riesco a leggere questa pagina.');
  }
  const x = data.recipe;
  let photo = null;
  if (x.photo) { try { photo = await compressPhoto(await (await fetch(x.photo)).blob()); } catch (e) { photo = null; } }
  const byName = n => (S.items.find(i => i.name.toLowerCase() === n.toLowerCase()) || {}).id || null;
  return {
    id: null, name: x.name || '', photo,
    minutes: x.minutes || '', servings: x.servings || 2, kcal: x.kcal || '',
    tags: (x.tags || []).filter(t => TAG[t]),
    ingredients: (x.ingredients || []).map(g => ({ name: g.name, qty: g.qty || '', itemId: byName(g.name) })),
    steps: (x.steps || []).join('\n'),
    source: x.source || url, site: x.site || ''
  };
}

// ---------- Dieta ----------
// ---------- Dieta dal PDF: lettura del testo incollato ----------
// Riconosce giorni (Lunedì..., "Giorno 1") e pasti (Colazione, Spuntino, Pranzo, Merenda, Cena) e divide gli alimenti.
const DIET_DAYS = [['lunedi', 0], ['lun', 0], ['martedi', 1], ['mar', 1], ['mercoledi', 2], ['mer', 2], ['giovedi', 3], ['gio', 3], ['venerdi', 4], ['ven', 4], ['sabato', 5], ['sab', 5], ['domenica', 6], ['dom', 6]];
const DIET_MEALS = [
  [/^(prima\s+)?colazion[ei]/, 'colazione'],
  [/^(spuntino|merenda)\s+(del\s+)?(pomeriggio|pomeridian[oa])|^(meta|a\s+meta)\s+pomeriggio/, 'merenda'],
  [/^merenda/, 'merenda'],
  [/^(spuntino|snack)(\s+(di|del|a)?\s*(meta\s+)?mattin[ao]|\s+mattutino)?|^(meta|a\s+meta)\s+mattin[ao]/, 'spuntino'],
  [/^pranz[oi]/, 'pranzo'],
  [/^cen[ae]\b/, 'cena']
];
const dietNorm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ' ');
function dietDayOf(line) {
  const n = dietNorm(line).replace(/^[\s\-–•*#>|]+/, '').trim();
  let m = n.match(/^(?:(\d)\s*[°ºo^]?\s*giorno|giorno\s*(\d))\b/);
  if (m) { const d = Number(m[1] || m[2]); if (d >= 1 && d <= 7) return { day: d - 1, rest: n.replace(m[0], '') }; }
  for (const [w, d] of DIET_DAYS) {
    const re = new RegExp(`^${w}${w.length <= 3 ? '\\.?' : ''}(?![a-z])`);
    if (re.test(n)) { const rest = n.replace(re, '').replace(/^[\s:.\-–]+/, ''); if (w.length > 3 || rest.length < 2 || /^\d/.test(rest)) return { day: d, rest }; }
  }
  return null;
}
function dietMealOf(text) {
  const n = dietNorm(text).replace(/^[\s\-–•*#>|]+/, '');
  for (const [re, meal] of DIET_MEALS) {
    const m = n.match(re);
    if (m) {
      // il resto della riga dopo l'intestazione (es. "Pranzo: pasta 80 g")
      let cut = m[0].length;
      const after = text.replace(/^[\s\-–•*#>|]+/, '').slice(cut);
      const hm = after.match(/^\s*(?:\(?\s*(?:ore\s*)?\d{1,2}[:.]\d{2}\s*\)?)?\s*[:.\-–]?\s*/);
      return { meal, rest: after.slice(hm ? hm[0].length : 0) };
    }
  }
  return null;
}
const DIET_QTY = '(?:\\d+(?:[.,]\\d+)?|½|mezz[oa])\\s*(?:kg|g|gr|grammi|ml|l|cl|dl|cucchia(?:i|io|ini|ino)|tazz(?:a|e|ina|ine)|vasett[oi]|fett[ae]|pz|pezzi|porzion[ei]|bicchier[ei]|spicch(?:io|i))\\.?(?![a-zà-ù])';
function dietItem(raw) {
  const s = raw.replace(/^(?:[\-–•*·]+|o(?=\s))\s*/, '').replace(/\s+/g, ' ').trim().replace(/[.;:]+$/, '');
  if (!s || s.length < 2) return null;
  let m = s.match(/^(.+?)[\s,]+(q\.?\s?b\.?|a piacere|a volont[aà]|quanto basta)$/i);
  if (m) return { name: m[1], qty: m[2] };
  m = s.match(new RegExp(`^(${DIET_QTY})\\s+(?:di\\s+|d['’]\\s*)?(.+)$`, 'i'));
  if (m) return { name: m[2], qty: m[1] };
  m = s.match(new RegExp(`^(.+?)\\s*[:(]?\\s*(${DIET_QTY})\\s*\\)?\\s*(.*)$`, 'i'));
  if (m && !/^\d/.test(m[1])) return { name: `${m[1]} ${m[3]}`.replace(/\s+/g, ' ').replace(/[\s:,(]+$/, '').trim(), qty: m[2] };
  m = s.match(/^(\d+)\s+(.+)$/);
  if (m) return { name: m[2], qty: m[1] };
  m = s.match(/^(.+?)\s+(\d+)$/);
  if (m) return { name: m[1], qty: m[2] };
  return { name: s, qty: '' };
}
// separa gli alimenti di una riga: virgole, punti e virgola, "+", " e " tra due quantità
function dietSplit(text) {
  return text.split(/\s*(?:;|\+|,(?![\d])|\s•\s|\s-\s|\s–\s)\s*/).map(x => x.trim()).filter(Boolean);
}
function parseDietText(text) {
  const days = {}; // day -> meal -> [items]
  let day = null, meal = null, sawDay = false;
  const add = (d, m, s) => {
    for (const part of dietSplit(s)) {
      const it = dietItem(part); if (!it) continue;
      it.name = it.name.charAt(0).toUpperCase() + it.name.slice(1);
      ((days[d] = days[d] || {})[m] = days[d][m] || []).push(it);
    }
  };
  for (let line of String(text || '').replace(/\r/g, '').split('\n')) {
    line = line.replace(/\t+/g, ' ').trim();
    if (!line) continue;
    const dd = dietDayOf(line);
    if (dd) { day = dd.day; sawDay = true; meal = null; line = dd.rest ? line.slice(line.length - dd.rest.length) : ''; if (!line.trim()) continue; }
    const mm = dietMealOf(line);
    if (mm) { meal = mm.meal; if (mm.rest.trim()) add(sawDay ? day : 'all', meal, mm.rest); continue; }
    if (meal && (sawDay ? day !== null : true)) add(sawDay ? day : 'all', meal, line);
  }
  // "Colazione: come lunedì" copia il pasto di quel giorno
  for (const d of Object.keys(days)) for (const m of Object.keys(days[d])) {
    const l = days[d][m];
    if (l.length === 1 && /^come\s/i.test(l[0].name)) { const ref = dietDayOf(l[0].name.replace(/^come\s+(il\s+)?/i, '')); if (ref && days[ref.day] && days[ref.day][m]) days[d][m] = days[ref.day][m].map(x => ({ ...x })); }
  }
  return { days, perDay: sawDay };
}

// pasto della dieta → ricetta "leggera" (solo alimenti), riusata se uguale
const dietSig = (meal, items) => meal + '#' + items.map(g => `${g.name.toLowerCase()}:${String(g.qty).toLowerCase()}`).join('|');
function dietName(items) {
  const names = items.map((g, i) => i ? g.name.charAt(0).toLowerCase() + g.name.slice(1) : g.name);
  return names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
}

function openDietImport() {
  const myId = typeof meId === 'function' ? meId() : null;
  let forWho = S.profiles.length > 1 ? (S.profiles.some(p => p.id === myId) ? myId : 'insieme') : 'insieme';
  let from = 'this', weeks = 1, parsed = { days: {}, perDay: false };
  const DN = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  openSheet(`
    <div class="sheet-head"><div><h3>Dieta dal PDF</h3><p class="lead">Apri il PDF della dieta, tieni premuto sul testo, “Seleziona tutto”, Copia e incolla qui. Ogni pasto diventa una ricetta e va nel piano.</p></div>${ch('thinking', 'note', 90)}</div>
    <label class="f"><span>Testo della dieta</span><textarea id="di-text" rows="8" placeholder="LUNEDÌ&#10;Colazione: latte 200 ml, fette biscottate 30 g&#10;Pranzo: pasta integrale 80 g, verdure a piacere&#10;Cena: pollo 150 g, pane 50 g"></textarea></label>
    <button class="btn line block" id="di-paste" style="margin-bottom:12px">Incolla</button>
    ${S.profiles.length > 1 ? `<span class="f"><span>Di chi è questa dieta</span></span>
    <div class="pills wrap" id="di-who"><button class="pill" data-w="insieme">Di tutti, insieme</button>${S.profiles.map(p => `<button class="pill" data-w="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
    <span class="f"><span>Da quando</span></span>
    <div class="pills wrap" id="di-from"><button class="pill" data-f="this">Questa settimana</button><button class="pill" data-f="next">Dalla prossima</button></div>
    <span class="f"><span>Per quante settimane</span></span>
    <div class="pills wrap" id="di-weeks">${[1, 2, 4].map(n => `<button class="pill" data-n="${n}">${n === 1 ? '1 settimana' : n + ' settimane'}</button>`).join('')}</div>
    <div id="di-prev" class="diprev"></div>
    <div class="actions"><button class="btn line" id="di-cancel">Annulla</button><button class="btn dark" id="di-ok" disabled>Compila la dieta</button></div>
  `, sh => {
    const ta = sh.querySelector('#di-text'), prev = sh.querySelector('#di-prev'), ok = sh.querySelector('#di-ok');
    const pills = () => {
      sh.querySelectorAll('#di-who .pill').forEach(b => b.classList.toggle('active', b.dataset.w === forWho));
      sh.querySelectorAll('#di-from .pill').forEach(b => b.classList.toggle('active', b.dataset.f === from));
      sh.querySelectorAll('#di-weeks .pill').forEach(b => b.classList.toggle('active', Number(b.dataset.n) === weeks));
    };
    const show = () => {
      parsed = parseDietText(ta.value);
      const keys = Object.keys(parsed.days);
      const n = keys.reduce((t, k) => t + Object.keys(parsed.days[k]).length, 0);
      ok.disabled = !n;
      if (!ta.value.trim()) { prev.innerHTML = ''; return; }
      if (!n) { prev.innerHTML = `<div class="warn">Non trovo i pasti. Servono le parole Colazione, Spuntino, Pranzo, Merenda o Cena, e i giorni scritti come “Lunedì” o “Giorno 1”. Se il PDF è una tabella, copia un giorno alla volta.</div>`; return; }
      const order = parsed.perDay ? keys.map(Number).sort((a, b) => a - b) : ['all'];
      prev.innerHTML = `<div class="sub">${parsed.perDay ? `Ho trovato ${plural(keys.length, 'giorno', 'giorni')}` : 'Stesso menu tutti i giorni'} · ${plural(n, 'pasto', 'pasti')}</div>` + order.map(k => `
        <div class="diday"><b>${k === 'all' ? 'Ogni giorno' : DN[k]}</b>${MEALS.filter(([m]) => parsed.days[k][m]).map(([m, l]) => `<div class="vmeta"><span>${l}:</span> ${esc(parsed.days[k][m].map(g => g.qty ? `${g.name} ${g.qty}` : g.name).join(', '))}</div>`).join('')}</div>`).join('')
        + `<p class="vmeta">Se qualcosa non torna correggi il testo qui sopra: l’anteprima si aggiorna.</p>`;
    };
    pills();
    ta.oninput = show;
    sh.querySelector('#di-paste').onclick = async () => { try { ta.value = await navigator.clipboard.readText(); show(); } catch (e) { ta.focus(); toast('Tieni premuto nel riquadro e scegli Incolla', 'thinking'); } };
    sh.querySelectorAll('#di-who .pill').forEach(b => b.onclick = () => { forWho = b.dataset.w; pills(); });
    sh.querySelectorAll('#di-from .pill').forEach(b => b.onclick = () => { from = b.dataset.f; pills(); });
    sh.querySelectorAll('#di-weeks .pill').forEach(b => b.onclick = () => { weeks = Number(b.dataset.n); pills(); });
    sh.querySelector('#di-cancel').onclick = closeSheet;
    ok.onclick = async () => {
      ok.disabled = true;
      const today = ymd(new Date());
      const mon = fromYmd(weekOf(today)[0]);
      const start = addDays(mon, from === 'next' ? 7 : 0);
      const bySig = new Map(S.recipes.filter(r => r.diet && r.sig).map(r => [r.sig, r]));
      let made = 0, planned = 0;
      for (let w = 0; w < weeks; w++) for (let i = 0; i < 7; i++) {
        const date = ymd(addDays(start, w * 7 + i));
        if (date < today) continue;
        const day = parsed.days[parsed.perDay ? i : 'all'];
        if (!day) continue;
        for (const [m] of MEALS) {
          const items = day[m]; if (!items || !items.length) continue;
          const sig = dietSig(m, items);
          let r = bySig.get(sig);
          if (!r) {
            r = { id: DB.uid(), name: dietName(items), diet: true, meal: m, sig, photo: null, minutes: 0, servings: 1, kcal: 0, tags: [], steps: '',
              ingredients: items.map(g => ({ name: g.name, qty: g.qty, itemId: (S.items.find(x => x.name.toLowerCase() === g.name.toLowerCase()) || {}).id || null })) };
            await DB.put('recipes', r); S.recipes.push(r); bySig.set(sig, r); made++;
          }
          const slot = forWho === 'insieme' ? m : `${m}|${forWho}`;
          const e = { id: `${date}|${slot}`, date, meal: m, recipeId: r.id };
          if (forWho !== 'insieme') e.who = forWho;
          await DB.put('plan', e); S.plan[e.id] = e; planned++;
        }
      }
      S.recipes.sort((a, b) => a.name.localeCompare(b.name, 'it'));
      if (forWho !== 'insieme') S.dietWho = forWho;
      S.day = ymd(start) < today ? today : ymd(start);
      closeSheet(); render();
      toast(planned ? `Dieta compilata: ${plural(planned, 'pasto', 'pasti')}${made ? `, ${plural(made, 'nuovo pasto', 'nuovi pasti')} nel ricettario` : ''}` : 'Nessun giorno da compilare', planned ? 'excited' : 'thinking');
    };
  });
}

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
    <p class="vmeta" style="margin:0 6px 10px">Le calorie contano una porzione di ogni pasto in programma per questa persona.</p>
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
