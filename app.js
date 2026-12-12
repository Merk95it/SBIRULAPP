// SBIRULAPP v2: dispensa con foto e prezzi, semaforo, lista spesa automatica, mascotte Cheddy.
'use strict';

// ---------- Costanti ----------
const CATEGORIES = [
  ['frutta', 'Frutta e verdura', 'azzurro'],
  ['pane', 'Pane e forno', 'arancio'],
  ['latticini', 'Latticini e formaggi', 'azzurro'],
  ['carne', 'Carne e pesce', 'rosso'],
  ['secca', 'Pasta, riso e conserve', 'arancio'],
  ['colazione', 'Colazione e dolci', 'viola'],
  ['surgelati', 'Surgelati', 'blu'],
  ['bevande', 'Bevande', 'azzurro'],
  ['casa', 'Casa e pulizia', 'blu'],
  ['igiene', 'Igiene e cura', 'viola'],
  ['altro', 'Altro', 'viola']
];
const CAT = Object.fromEntries(CATEGORIES.map(([id, name, tint]) => [id, { name, tint }]));
const UNITS = ['pz', 'g', 'kg', 'ml', 'l'];
const STATUS_LABEL = { ok: 'C’è', low: 'Quasi finito', out: 'Finito' };
const NEXT_STATUS = { ok: 'low', low: 'out', out: 'ok' };

// Icone a linea (niente emoji)
const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  bag: '<path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  todo: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.2 2.4 2.4 4.8-5.2"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  chart: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  dots: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  book: '<path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/><path d="M9 8h5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.5 1 2.5 2 3 0-3 0-5.5.5-8z"/>',
  users: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="10" r="2.5"/><path d="M16 14.5a4.5 4.5 0 0 1 4.5 4.5"/>',
  edit: '<path d="M5 19h4L19 9l-4-4L5 15z"/>',
  'chev-l': '<path d="M14.5 6 8.5 12l6 6"/>',
  'chev-r': '<path d="m9.5 6 6 6-6 6"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/>',
  repeat: '<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>'
};
const icon = (n, extra = '') => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${ICONS[n]}</svg>`;

// Prodotti di prova (foto scattate da Merk, prezzi stimati a dicembre 2026)
const SEED = [
  { name: 'Burro d’arachidi', category: 'colazione', status: 'low', brand: 'Fiorentini Peanut Butter Creamy', size: 350, unit: 'g', price: 3.49, photo: 'img/peanut.webp' },
  { name: 'Tortiglioni integrali', category: 'secca', status: 'ok', brand: 'Primia', size: 500, unit: 'g', price: 0.89, photo: 'img/tortiglioni.webp' },
  { name: 'Riso Venere', category: 'secca', status: 'ok', brand: 'Scotti', size: 500, unit: 'g', price: 3.99, photo: 'img/venere.webp' },
  { name: 'Confettura di fragole', category: 'colazione', status: 'out', brand: 'Hero Light', size: 280, unit: 'g', price: 2.69, photo: 'img/hero.webp' },
  { name: 'Passata di pomodoro', category: 'secca', status: 'ok', brand: 'Mutti, 2 bottiglie', size: 1400, unit: 'g', price: 2.79, photo: 'img/mutti.webp' },
  { name: 'Patate al forno', category: 'surgelati', status: 'low', brand: 'McCain Chef Gourmet', size: 500, unit: 'g', price: 3.29, photo: 'img/mccain.webp' },
  { name: 'Formaggio grattugiato', category: 'latticini', status: 'ok', brand: 'Gran Biraghi', size: 120, unit: 'g', price: 2.39, photo: 'img/biraghi.webp' }
];
const SEED_SHOP = 'Prezzo stimato';

const S = { tab: 'pantry', filter: 'all', q: '', searchOpen: false, items: [], products: {}, extras: [], cart: {}, trips: [], recipes: [], plan: {}, profiles: [], day: null };

const $ = sel => document.querySelector(sel);
const view = $('#view');
const eur = n => (n == null || isNaN(n)) ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parsePrice = v => { const n = parseFloat(String(v).replace(',', '.').replace(/[^\d.]/g, '')); return isNaN(n) ? null : Math.round(n * 100) / 100; };
const nowIso = () => new Date().toISOString();
const fmtDate = iso => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: '2-digit' });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ch = (mood, prop, size, label) => Cheddy({ mood, prop, size, label: label || 'Cheddy' });

// ---------- Dati ----------
async function load() {
  const [items, products, extras, cart, trips, recipes, plan, profiles, events, chores, expenses, fixed, budgets, settings, notes, messages, receipts, todos, docs, cards] = await Promise.all(DB.stores.map(s => DB.all(s)));
  S.events = events; S.chores = chores; S.expenses = expenses.sort((a, b) => b.date.localeCompare(a.date)); S.fixed = fixed;
  S.budgets = Object.fromEntries(budgets.map(b => [b.id, b.amount]));
  S.notes = notes || [];
  S.messages = messages || [];
  S.receipts = receipts || [];
  S.todos = todos || [];
  S.docs = docs || [];
  S.cards = cards || [];
  S.settings = Object.fromEntries((settings || []).map(x => [x.id, x]));
  S.recipes = recipes.sort((a, b) => a.name.localeCompare(b.name, 'it'));
  S.plan = Object.fromEntries(plan.map(p => [p.id, p]));
  S.profiles = profiles.sort((a, b) => (a.order || 0) - (b.order || 0));
  S.items = items;
  S.products = Object.fromEntries(products.map(p => [p.id, p]));
  S.extras = extras.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  S.cart = Object.fromEntries(cart.map(c => [c.id, c]));
  S.trips = trips.sort((a, b) => b.date.localeCompare(a.date));
}

const productsOf = item => Object.values(S.products).filter(p => p.itemId === item.id);
const prefOf = item => S.products[item.productId] || productsOf(item)[0];
const lastPrice = p => p && p.prices && p.prices.length ? p.prices[p.prices.length - 1] : null;
const toBuy = () => S.items.filter(i => i.status === 'low' || i.status === 'out');

function unitPrice(p, price) {
  if (!p || price == null || !p.size) return null;
  const size = Number(p.size);
  if (!size) return null;
  switch (p.unit) {
    case 'g': return { v: price / (size / 1000), u: '/kg' };
    case 'kg': return { v: price / size, u: '/kg' };
    case 'ml': return { v: price / (size / 1000), u: '/l' };
    case 'l': return { v: price / size, u: '/l' };
    default: return size > 1 ? { v: price / size, u: '/pz' } : null;
  }
}
const sizeLabel = p => p && p.size ? `${String(p.size).replace('.', ',')} ${p.unit}` : '';
async function saveItem(item) { item.updatedAt = nowIso(); await DB.put('items', item); }

async function seed() {
  const date = new Date(Date.now() - 7 * 864e5).toISOString();
  for (const s of SEED) {
    const key = s.photo.replace('img/', '').replace('.webp', '');
    const item = { id: 'seed-' + key, name: s.name, category: s.category, status: s.status, productId: null };
    const p = { id: 'seed-' + key + '-p', itemId: item.id, brand: s.brand, photo: s.photo, size: s.size, unit: s.unit, shop: SEED_SHOP, prices: [{ date, price: s.price, shop: SEED_SHOP }], createdAt: date };
    item.productId = p.id;
    await DB.put('products', p);
    await saveItem(item);
  }
}

// Al primo avvio carica i prodotti di prova; sostituisce i vecchi esempi senza foto della v1.
async function firstRun() {
  let flag = null;
  try { flag = localStorage.getItem('sbirulapp-seed'); } catch (e) { /* storage non disponibile */ }
  if (flag === 'v2') return;
  const oldDemo = ['Latte', 'Uova', 'Pasta spaghetti', 'Caffè', 'Banane', 'Detersivo piatti'];
  const onlyOldDemo = S.items.length && S.items.every(i => oldDemo.includes(i.name));
  if (!S.items.length || onlyOldDemo) {
    for (const s of DB.stores) await DB.clear(s);
    await seed();
    await load();
  }
  try { localStorage.setItem('sbirulapp-seed', 'v2'); } catch (e) { /* ignora */ }
}

// ---------- Foto ----------
async function compressPhoto(file, max = 800) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let data = c.toDataURL('image/webp', 0.75);
    if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', 0.75);
    return data;
  } finally { URL.revokeObjectURL(url); }
}

function bindPhotoPicker(root) {
  root.querySelectorAll('.photo-pick').forEach(pick => {
    const input = pick.querySelector('input');
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      const data = await compressPhoto(f);
      pick.dataset.photo = data;
      pick.querySelector('.pp-inner').innerHTML = `<img src="${data}" alt="">`;
    });
  });
}
const photoPickerHTML = (photo, label = 'Scatta o scegli una foto') => `
  <label class="photo-pick" ${photo ? `data-photo="${esc(photo)}"` : ''}>
    <div class="pp-inner">${photo ? `<img src="${esc(photo)}" alt="">` : `<div class="pp">${icon('camera', 'style="width:30px;height:30px"')}<span>${label}</span></div>`}</div>
    <input type="file" accept="image/*" capture="environment" aria-label="${label}">
  </label>`;

const tintOf = item => (CAT[item.category] || CAT.altro).tint;
function shot(p, item, cls = '') {
  const inner = p && p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<span class="ini">${esc(item.name.trim().charAt(0).toUpperCase())}</span>`;
  return `<div class="shot ${p && p.photo ? 'photo' : 't-' + tintOf(item)} ${cls}">${inner}</div>`;
}

// ---------- Navigazione ----------
function setTab(tab) {
  if (typeof sectionOn === 'function' && tab !== 'pantry' && tab !== 'list' && !sectionOn(tab)) tab = 'pantry';
  S.tab = tab;
  document.querySelectorAll('.tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  render();
  window.scrollTo({ top: 0 });
}

function render() {
  const n = toBuy().length + S.extras.filter(e => !e.done).length;
  const badge = $('#listBadge');
  badge.hidden = n === 0;
  badge.textContent = n;
  const tb = $('#todoBadge');
  if (tb && typeof myOpenTodos === 'function') { const t = myOpenTodos().filter(x => x.due && x.due <= ymd(new Date())).length; tb.hidden = !t; tb.textContent = t; }
  if (S.tab === 'pantry') renderHome();
  else if (S.tab === 'list') renderShop();
  else if (S.tab === 'recipes') renderRecipes();
  else if (S.tab === 'calendar') renderCalendar();
  else if (S.tab === 'todo') renderTodo();
  else renderExpenses();
  if (typeof mountNotes === 'function') mountNotes();
  if (typeof ChScene !== 'undefined') ChScene.mount();
}

function toast(msg, mood = 'happy') {
  const t = $('#toast');
  t.innerHTML = `${ch(mood, 'none', 36)}<span>${esc(msg)}</span>`;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 2400);
}

// ---------- Home ----------
function renderHome() {
  view.innerHTML = typeof homeHTML === 'function' ? homeHTML() : '';
  if (typeof bindHome === 'function') bindHome();
}

// ---------- Spesa: Dispensa | Lista spesa ----------
function showPantry() { S.shopView = 'pantry'; if (S.tab !== 'list') setTab('list'); else { render(); window.scrollTo({ top: 0 }); } }
function shopSwitchHTML(pos) {
  const v = S.shopView || 'list';
  const out = S.items.filter(i => i.status === 'out').length; const low = S.items.filter(i => i.status === 'low').length;
  const open = toBuy().filter(i => !S.cart[i.id]).length + S.extras.filter(e => !e.done).length;
  return `<div class="shopsw ${pos}">
    <button class="ssw t-viola ${v === 'pantry' ? 'on' : ''}" data-sv="pantry">${icon('home')}<span><b>Dispensa</b><small>${plural(S.items.length, 'prodotto', 'prodotti')}${out ? ` · ${out} ${out === 1 ? 'finito' : 'finiti'}` : low ? ` · ${low} in esaurimento` : ''}</small></span></button>
    <button class="ssw t-arancio ${v === 'list' ? 'on' : ''}" data-sv="list">${icon('bag')}<span><b>Lista spesa</b><small>${open ? `${plural(open, 'cosa', 'cose')} da prendere` : 'niente da prendere'}</small></span></button>
  </div>`;
}
function renderShop() {
  if (!sectionOn('list')) S.shopView = 'pantry';
  if ((S.shopView || 'list') === 'pantry') renderPantry(); else renderList();
  if (sectionOn('list')) {
    view.insertAdjacentHTML('afterbegin', shopSwitchHTML('top'));
    view.insertAdjacentHTML('beforeend', shopSwitchHTML('bottom'));
    view.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { if (S.shopView === b.dataset.sv && !b.closest('.bottom')) return; S.shopView = b.dataset.sv; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
  mountShopSearch();
}

// ---------- Cerca in dispensa e lista, con suggerimenti ----------
function mountShopSearch() {
  const hero = view.querySelector('.hero'); if (!hero || !S.items.length && !S.extras.length) return;
  const inList = (S.shopView || 'list') === 'list' && sectionOn('list');
  hero.insertAdjacentHTML('afterend', `<div class="ssearch" id="ssearch">
    <span class="ssi">${icon('search')}</span>
    <input id="shopQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="${inList ? 'Cerca nella lista o in dispensa' : 'Cerca in dispensa, es. latte'}" value="${esc(S.q)}" aria-label="Cerca">
    <button type="button" class="ssx" id="shopQx" aria-label="Cancella" ${S.q ? '' : 'hidden'}>${icon('close')}</button>
    <div class="sugg" id="shopSugg" role="listbox" hidden></div></div>
    <p class="vmeta ssnone" id="ssNone" hidden></p>`);
  const inp = $('#shopQ'), box = $('#shopSugg'), x = $('#shopQx');
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const brandOf = i => (prefOf(i) || {}).brand || '';
  const score = (name, brand, q) => { const n = norm(name), b = norm(brand); if (n.startsWith(q)) return 0; if (n.split(/\s+/).some(w => w.startsWith(q))) return 1; if (n.includes(q)) return 2; if (b.includes(q)) return 3; return -1; };
  const listed = id => toBuy().some(i => i.id === id);
  const filter = () => {
    const q = norm(inp.value.trim()); let shown = 0;
    view.querySelectorAll('.pcard[data-id], .row-card[data-item], .row-card[data-extra]').forEach(el => {
      const it = el.dataset.id || el.dataset.item ? S.items.find(i => i.id === (el.dataset.id || el.dataset.item)) : null;
      const ex = el.dataset.extra ? S.extras.find(e => e.id === el.dataset.extra) : null;
      const ok = !q || (it ? score(it.name, brandOf(it), q) >= 0 : ex ? norm(ex.name).includes(q) : true);
      el.hidden = !ok; if (ok) shown++;
    });
    view.querySelectorAll('.sub').forEach(h => { let n = h.nextElementSibling, any = false; while (n && !n.classList.contains('sub') && n.classList.contains('row-card')) { if (!n.hidden) any = true; n = n.nextElementSibling; } if (h.nextElementSibling && h.nextElementSibling.classList.contains('row-card')) h.hidden = !any; });
    const none = $('#ssNone'); none.hidden = !q || shown > 0;
    if (q && !shown) none.textContent = inList ? `“${inp.value.trim()}” non è in lista: scegli un suggerimento o aggiungilo.` : `Nessun prodotto con “${inp.value.trim()}” in dispensa.`;
  };
  const suggest = () => {
    const raw = inp.value.trim(); const q = norm(raw);
    x.hidden = !raw;
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const hits = S.items.map(i => ({ i, s: score(i.name, brandOf(i), q) })).filter(h => h.s >= 0).sort((a, b) => a.s - b.s || a.i.name.localeCompare(b.i.name, 'it')).slice(0, 6);
    const ex = inList ? S.extras.filter(e => norm(e.name).includes(q)).slice(0, 3) : [];
    const exact = S.items.some(i => norm(i.name) === q) || S.extras.some(e => norm(e.name) === q);
    const where = i => listed(i.id) ? (S.cart[i.id] ? 'nel carrello' : 'in lista') : STATUS_LABEL[i.status].toLowerCase();
    box.innerHTML = hits.map(({ i }) => `<button type="button" class="sg" data-sgi="${i.id}"><i class="dot ${i.status}"></i><span><b>${esc(i.name)}</b>${brandOf(i) ? `<small>${esc(brandOf(i))}</small>` : ''}</span><em>${inList && !listed(i.id) ? 'metti in lista' : esc(where(i))}</em></button>`).join('')
      + ex.map(e => `<button type="button" class="sg" data-sge="${e.id}"><i class="dot unk"></i><span><b>${esc(e.name)}</b><small>aggiunto a mano</small></span><em>${e.done ? 'preso' : 'in lista'}</em></button>`).join('')
      + (!exact ? (inList ? `<button type="button" class="sg add" data-sgn="1">${icon('plus')}<span><b>Aggiungi “${esc(raw)}” alla lista</b></span></button>`
        : `<button type="button" class="sg add" data-sgp="1">${icon('plus')}<span><b>Nuovo prodotto “${esc(raw)}”</b></span></button>`) : '');
    box.hidden = !box.innerHTML;
    box.querySelectorAll('.sg').forEach(b => b.onmousedown = ev => ev.preventDefault());
    box.querySelectorAll('[data-sgi]').forEach(b => b.onclick = () => pickItem(S.items.find(i => i.id === b.dataset.sgi)));
    box.querySelectorAll('[data-sge]').forEach(b => b.onclick = () => { clear(); flash(`[data-extra="${b.dataset.sge}"]`); });
    const nb = box.querySelector('[data-sgn]'); if (nb) nb.onclick = async () => { const e = { id: DB.uid(), name: raw, done: false, createdAt: nowIso() }; await DB.put('extras', e); S.extras.push(e); S.q = ''; render(); toast(`${raw} aggiunto alla lista`, 'happy'); };
    const np = box.querySelector('[data-sgp]'); if (np) np.onclick = () => { clear(); openNewProduct(raw); };
  };
  const clear = () => { inp.value = ''; S.q = ''; box.hidden = true; x.hidden = true; filter(); inp.blur(); };
  const flash = sel => { const el = view.querySelector(sel); if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
  const pickItem = async item => {
    if (!item) return;
    if (!inList) { clear(); return openDetail(item.id); }
    if (listed(item.id)) { clear(); return flash(`[data-item="${item.id}"]`); }
    item.status = 'out'; await saveItem(item); S.q = ''; render();
    toast(`${item.name} messo in lista`, 'wink'); setTimeout(() => flash(`[data-item="${item.id}"]`), 60);
  };
  inp.oninput = () => { S.q = inp.value; suggest(); filter(); };
  inp.onfocus = suggest;
  inp.onblur = () => setTimeout(() => { box.hidden = true; }, 150);
  inp.onkeydown = e => { if (e.key === 'Enter') { const f = box.querySelector('.sg'); if (f) f.click(); } if (e.key === 'Escape') clear(); };
  x.onclick = () => { clear(); render(); };
  filter();
  if (S.searchFocus) { S.searchFocus = false; inp.focus(); inp.scrollIntoView({ block: 'center' }); }
}

// ---------- Dispensa ----------
function renderPantry() {
  const counts = { ok: 0, low: 0, out: 0 };
  S.items.forEach(i => counts[i.status]++);
  const q = S.q.trim().toLowerCase();
  const usedCats = CATEGORIES.filter(([id]) => S.items.some(i => i.category === id));
  let items = S.items.filter(i => S.filter === 'all' || (S.filter === 'buy' ? i.status !== 'ok' : i.category === S.filter));
  if (q) items = items.filter(i => {
    const p = prefOf(i);
    return i.name.toLowerCase().includes(q) || (p && (p.brand || '').toLowerCase().includes(q));
  });
  items.sort((a, b) => a.name.localeCompare(b.name, 'it'));

  if (!S.items.length) {
    view.innerHTML = `
      <section class="hero viola"><div><h1>La dispensa<br>è vuota</h1><p>Tocca + per aggiungere il primo prodotto con foto e prezzo.</p></div>${ch('sleepy', 'zzz', 150)}</section>
      <button class="btn line block" id="demo">Carica i prodotti di prova</button>`;
    $('#demo').onclick = async () => { await seed(); await load(); render(); toast('Prodotti di prova caricati', 'excited'); };
    return;
  }

  const mood = counts.out ? 'worried' : counts.low ? 'thinking' : 'happy';
  const line = counts.out ? (counts.out === 1 ? '1 prodotto è finito, l’ho messo in lista.' : `${counts.out} prodotti sono finiti, li ho messi in lista.`)
    : counts.low ? `${plural(counts.low, 'prodotto sta', 'prodotti stanno')} per finire.` : 'Tutto in ordine, non manca niente.';
  view.innerHTML = `
    <section class="hero viola"><div><h1>La<br>dispensa</h1><p>${line}</p></div>${ch(mood, counts.out ? 'none' : 'heart', 150)}</section>
    <div class="stats" id="pantry-top" style="margin:0 4px 12px">
      <span class="stat"><i class="dot"></i>${counts.ok} ci sono</span><span class="stat"><i class="dot low"></i>${counts.low} ${counts.low === 1 ? 'quasi finito' : 'quasi finiti'}</span><span class="stat"><i class="dot out"></i>${counts.out} ${counts.out === 1 ? 'finito' : 'finiti'}</span></div>
    <button class="btn dark block" id="addProd" style="margin:-4px 0 16px">${icon('plus')} Aggiungi prodotto</button>
    <div class="pills" role="tablist">
      <button class="pill ${S.filter === 'all' ? 'active' : ''}" data-f="all">Tutto<span class="n">${S.items.length}</span></button>
      <button class="pill ${S.filter === 'buy' ? 'active' : ''}" data-f="buy">Da ricomprare<span class="n">${counts.low + counts.out}</span></button>
      ${usedCats.map(([id, name]) => `<button class="pill ${S.filter === id ? 'active' : ''}" data-f="${id}">${name}</button>`).join('')}
    </div>
    <div class="grid">${items.map(cardHTML).join('')}</div>
    ${items.length ? '<p class="hint">Tocca un prodotto per segnarlo: giallo se sta finendo, rosso se è finito.</p>' : `<div class="empty">${ch('thinking', 'search', 110)}<b>Nessun prodotto trovato</b></div>`}`;

  $('#addProd').onclick = () => openNewProduct();
  view.querySelectorAll('.pill').forEach(c => c.onclick = () => { S.filter = c.dataset.f; render(); });
  view.querySelectorAll('.pcard').forEach(el => {
    el.onclick = e => {
      const id = el.dataset.id;
      if (e.target.closest('.more-btn')) return openDetail(id);
      cycleStatus(id);
    };
  });
}

function cardHTML(item) {
  const p = prefOf(item);
  const lp = lastPrice(p);
  const up = lp ? unitPrice(p, lp.price) : null;
  return `
    <button class="pcard ${item.status}" data-id="${item.id}" aria-label="${esc(item.name)}, ${STATUS_LABEL[item.status]}">
      ${shot(p, item)}
      <span class="tag"><i class="dot ${item.status}"></i>${STATUS_LABEL[item.status]}</span>
      <span class="more-btn" role="button" aria-label="Dettagli e prezzi">${icon('dots')}</span>
      <div class="pname">${esc(item.name)}${typeof noteBadge === 'function' ? noteBadge('item', item.id) : ''}</div>
      <div class="pmeta">${esc([p && p.brand, sizeLabel(p)].filter(Boolean).join(' · ')) || '&nbsp;'}</div>
      <div class="pprice">${lp ? eur(lp.price) : '—'}${up ? `<small>${eur(up.v)}${up.u}</small>` : ''}</div>
    </button>`;
}

async function cycleStatus(id) {
  const item = S.items.find(i => i.id === id);
  item.status = NEXT_STATUS[item.status];
  await saveItem(item);
  if (navigator.vibrate) navigator.vibrate(12);
  const msg = { ok: `${item.name}: di nuovo in dispensa`, low: `${item.name} sta finendo, aggiunto in lista`, out: `${item.name} è finito, in cima alla lista` }[item.status];
  toast(msg, item.status === 'ok' ? 'happy' : item.status === 'low' ? 'thinking' : 'worried');
  render();
}

// ---------- Foglio modale ----------
function openSheet(html, onMount) {
  const sheet = $('#sheet');
  sheet.innerHTML = `<div class="grab"></div>${html}`;
  sheet.hidden = false;
  sheet.scrollTop = 0;
  $('#sheetBackdrop').hidden = false;
  document.body.style.overflow = 'hidden';
  document.documentElement.classList.add('sheet-open');
  bindPhotoPicker(sheet);
  if (onMount) onMount(sheet);
}
function closeSheet() {
  $('#sheet').style.transform = ''; $('#sheet').style.transition = ''; $('#sheetBackdrop').style.opacity = '';
  $('#sheet').hidden = true;
  $('#sheetBackdrop').hidden = true;
  document.body.style.overflow = '';
  document.documentElement.classList.remove('sheet-open');
}
$('#sheetBackdrop').onclick = closeSheet;

// trascina il foglio verso il basso per chiuderlo (come su iPhone)
(() => {
  const sh = $('#sheet'), bd = $('#sheetBackdrop');
  let y0 = 0, t0 = 0, dy = 0, drag = false, armed = false;
  sh.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    armed = sh.scrollTop <= 0; drag = false; dy = 0;
    y0 = e.touches[0].clientY; t0 = Date.now();
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (!armed) return;
    dy = e.touches[0].clientY - y0;
    if (!drag && dy > 8 && sh.scrollTop <= 0) { drag = true; sh.style.transition = 'none'; }
    if (!drag) { if (dy < 0) armed = false; return; }
    e.preventDefault();
    const d = Math.max(0, dy - 8);
    sh.style.transform = `translateY(${d}px)`;
    bd.style.opacity = String(Math.max(0, 1 - d / 400));
  }, { passive: false });
  const end = () => {
    if (!drag) return;
    drag = false; armed = false;
    const v = dy / Math.max(1, Date.now() - t0);
    sh.style.transition = 'transform .22s ease-out';
    if (dy > 130 || (dy > 50 && v > 0.55)) {
      sh.style.transform = 'translateY(105%)'; bd.style.opacity = '0';
      setTimeout(closeSheet, 200);
    } else { sh.style.transform = ''; bd.style.opacity = ''; }
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
})();

function ask(msg, okLabel = 'Conferma', danger = false, mood = 'thinking') {
  return new Promise(resolve => {
    openSheet(`<div class="sheet-head"><h3 style="font-size:21px">${esc(msg)}</h3>${ch(mood, 'none', 90)}</div>
      <div class="actions"><button class="btn line" id="ask-no">Annulla</button><button class="btn ${danger ? 'danger' : 'dark'}" id="ask-yes">${esc(okLabel)}</button></div>`, sheet => {
      sheet.querySelector('#ask-no').onclick = () => { closeSheet(); resolve(false); };
      sheet.querySelector('#ask-yes').onclick = () => { closeSheet(); resolve(true); };
    });
  });
}

const catOptions = sel => CATEGORIES.map(([id, name]) => `<option value="${id}" ${sel === id ? 'selected' : ''}>${name}</option>`).join('');
const unitOptions = sel => UNITS.map(u => `<option ${sel === u ? 'selected' : ''}>${u}</option>`).join('');
const segHTML = (id, sel) => `<div class="seg" id="${id}">${['ok', 'low', 'out'].map(s => `<button type="button" data-s="${s}" class="${sel === s ? 'on' : ''}"><i class="dot ${s}"></i>${STATUS_LABEL[s]}</button>`).join('')}</div>`;
function segBind(seg, onChange) {
  seg.querySelectorAll('button').forEach(b => b.onclick = () => {
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    if (onChange) onChange(b.dataset.s);
  });
}
const segValue = seg => seg.querySelector('button.on').dataset.s;
function lastShop() {
  const all = Object.values(S.products).flatMap(p => p.prices || []).filter(p => p.shop && p.shop !== SEED_SHOP).sort((a, b) => b.date.localeCompare(a.date));
  return all[0] ? all[0].shop : '';
}

// Nuovo prodotto
function openNewProduct(prefillName = '') {
  openSheet(`
    <div class="sheet-head"><div><h3>Nuovo prodotto</h3><p class="lead">Foto, marca e prezzo pagato.</p></div>${ch('happy', 'note', 96)}</div>
    ${photoPickerHTML(null)}
    <label class="f"><span>Nome</span><input id="f-name" placeholder="es. Latte parzialmente scremato" value="${esc(prefillName)}"></label>
    <label class="f"><span>Reparto</span><select id="f-cat">${catOptions(CAT[S.filter] ? S.filter : 'altro')}</select></label>
    <div class="two">
      <label class="f"><span>Marca</span><input id="f-brand" placeholder="es. Granarolo"></label>
      <label class="f"><span>Negozio</span><input id="f-shop" placeholder="es. Esselunga" value="${esc(lastShop())}"></label>
    </div>
    <div class="three">
      <label class="f"><span>Prezzo €</span><input id="f-price" inputmode="decimal" placeholder="1,29"></label>
      <label class="f"><span>Formato</span><input id="f-size" inputmode="decimal" placeholder="1"></label>
      <label class="f"><span>Unità</span><select id="f-unit">${unitOptions('pz')}</select></label>
    </div>
    <label class="f"><span>In dispensa</span></label>
    ${segHTML('f-status', 'ok')}
    <div class="actions"><button class="btn line" id="cancel">Annulla</button><button class="btn dark" id="save">Salva</button></div>
  `, sheet => {
    segBind(sheet.querySelector('#f-status'));
    sheet.querySelector('#cancel').onclick = closeSheet;
    sheet.querySelector('#save').onclick = async () => {
      const name = $('#f-name').value.trim();
      if (!name) return toast('Scrivi il nome del prodotto', 'thinking');
      const item = { id: DB.uid(), name, category: $('#f-cat').value, status: segValue(sheet.querySelector('#f-status')), productId: null };
      const prod = newProductFromForm(sheet, item.id);
      item.productId = prod.id;
      await DB.put('products', prod);
      await saveItem(item);
      S.products[prod.id] = prod;
      S.items.push(item);
      closeSheet();
      toast(`${name} aggiunto`, 'excited');
      showPantry();
    };
  });
}

function newProductFromForm(sheet, itemId) {
  const price = parsePrice(sheet.querySelector('#f-price').value);
  const shop = sheet.querySelector('#f-shop').value.trim();
  return {
    id: DB.uid(), itemId,
    brand: sheet.querySelector('#f-brand').value.trim(),
    photo: sheet.querySelector('.photo-pick').dataset.photo || null,
    size: parsePrice(sheet.querySelector('#f-size').value),
    unit: sheet.querySelector('#f-unit').value,
    shop,
    prices: price != null ? [{ date: nowIso(), price, shop }] : [],
    createdAt: nowIso()
  };
}

// Dettaglio prodotto
function openDetail(id) {
  const item = S.items.find(i => i.id === id);
  const pref = prefOf(item);
  const variants = productsOf(item);
  const ups = variants.map(v => { const lp = lastPrice(v); return { v, up: lp ? (unitPrice(v, lp.price) || { v: lp.price }).v : Infinity }; });
  const best = ups.length > 1 ? ups.reduce((a, b) => (b.up < a.up ? b : a)).v.id : null;
  const history = variants.flatMap(v => (v.prices || []).map(pr => ({ ...pr, brand: v.brand }))).sort((a, b) => a.date.localeCompare(b.date));

  openSheet(`
    ${shot(pref, item, 'detail-shot')}
    <h3>${esc(item.name)}</h3>
    <p class="lead">${esc([pref && pref.brand, sizeLabel(pref)].filter(Boolean).join(' · '))}</p>
    ${segHTML('d-status', item.status)}
    <div class="sub">Marche e formati</div>
    ${variants.map(v => {
      const lp = lastPrice(v); const up = lp ? unitPrice(v, lp.price) : null; const isPref = v.id === (pref && pref.id);
      return `<div class="variant ${isPref ? 'pref' : ''}" data-v="${v.id}">
        ${shot(v, item)}
        <div><div class="vname">${esc(v.brand || 'Senza marca')}${v.id === best ? '<span class="best">più conveniente</span>' : ''}</div>
          <div class="vmeta">${esc([sizeLabel(v), v.shop].filter(Boolean).join(' · '))}${up ? ` · ${eur(up.v)}${up.u}` : ''}</div></div>
        <div style="text-align:right"><div class="vname">${lp ? eur(lp.price) : '—'}</div>
          ${isPref ? '<div class="vmeta">preferito</div>' : '<button class="btn sm line" data-pref>Usa</button>'}</div>
      </div>`;
    }).join('')}
    <button class="btn line block" id="d-addvar">${icon('camera')} Aggiungi altra marca o formato</button>
    ${history.length ? `<div class="sub">Storico prezzi</div><div class="spark-card">${sparkline(history)}
      <table class="hist">${history.slice().reverse().slice(0, 12).map(h => { const t = tripOf(h.date, item.id);
        return `<tr ${t ? `class="htrip" data-trip="${t.id}"` : ''}><td>${fmtDate(h.date)}</td><td>${esc(h.brand || '')}${h.shop ? ' · ' + esc(h.shop) : ''}${t ? `<span class="hsee">vedi la spesa: ${plural(t.lines.length, 'prodotto', 'prodotti')}, ${eur(t.total)} ${icon('chev')}</span>` : ''}</td><td>${eur(h.price)}</td></tr>`; }).join('')}</table></div>` : ''}
    ${typeof noteButton === 'function' ? noteButton('item', item.id) : ''}
    <div class="actions" style="margin-top:16px">
      <button class="btn danger" id="d-del">Elimina</button>
      <button class="btn line" id="d-edit">Modifica</button>
      <button class="btn dark" id="d-close">Fatto</button>
    </div>
  `, sheet => {
    segBind(sheet.querySelector('#d-status'), async s => { item.status = s; await saveItem(item); render(); });
    sheet.querySelectorAll('[data-pref]').forEach(b => b.onclick = async () => {
      item.productId = b.closest('.variant').dataset.v; await saveItem(item); render(); openDetail(id);
    });
    sheet.querySelector('#d-addvar').onclick = () => openVariantForm(item, { afterSave: () => openDetail(id) });
    sheet.querySelectorAll('[data-trip]').forEach(r => r.onclick = () => openTrip(r.dataset.trip, () => openDetail(id)));
    sheet.querySelector('#d-edit').onclick = () => openEdit(item);
    if (typeof bindNoteButton === 'function') bindNoteButton(sheet, () => openDetail(id));
    sheet.querySelector('#d-close').onclick = closeSheet;
    sheet.querySelector('#d-del').onclick = async () => {
      if (!(await ask(`Eliminare ${item.name} e il suo storico prezzi?`, 'Elimina', true, 'worried'))) return openDetail(id);
      for (const v of variants) { await DB.del('products', v.id); delete S.products[v.id]; }
      await DB.del('items', item.id);
      await DB.del('cart', item.id); delete S.cart[item.id];
      S.items = S.items.filter(i => i.id !== item.id);
      render(); toast('Prodotto eliminato', 'sleepy');
    };
  });
}

// la spesa (trip) in cui è stato registrato un prezzo
function tripOf(date, itemId) {
  return (S.trips || []).find(t => t.date === date && t.lines.some(l => l.itemId === itemId))
    || (S.trips || []).find(t => t.date.slice(0, 10) === date.slice(0, 10) && t.lines.some(l => l.itemId === itemId));
}
function openTrip(tripId, back) {
  const t = (S.trips || []).find(x => x.id === tripId); if (!t) return;
  const exp = (S.expenses || []).find(e => e.tripId === t.id); const payer = exp && person(exp.paidBy);
  const lines = t.lines.slice().sort((a, b) => (b.price || 0) - (a.price || 0));
  openSheet(`
    <div class="sheet-head"><div><h3>Spesa del ${new Date(t.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}</h3>
      <p class="lead">${[t.shop, plural(lines.length, 'prodotto', 'prodotti'), payer ? 'pagata da ' + payer.name : ''].filter(Boolean).map(esc).join(' · ')}</p></div>${ch('happy', 'basket', 84)}</div>
    <div class="card tlines">${lines.map(l => { const it = S.items.find(i => i.id === l.itemId); const p = it && prefOf(it);
      return `<button class="tline" ${it ? `data-it="${it.id}"` : 'disabled'}>${it ? shot(p, it) : `<div class="shot t-viola"><span class="ini">${esc((l.name || '?').charAt(0).toUpperCase())}</span></div>`}
        <span><b>${esc(l.name)}</b><span class="vmeta">${esc(l.brand || '')}</span></span><b>${l.price != null ? eur(l.price) : '—'}</b></button>`; }).join('')}
      <div class="ttot"><span>Totale</span><b>${eur(t.total)}</b></div></div>
    <div class="actions" style="margin-top:12px"><button class="btn line" id="tr-back">${back ? 'Indietro' : 'Chiudi'}</button></div>`, sh => {
    sh.querySelector('#tr-back').onclick = () => (back ? back() : closeSheet());
    sh.querySelectorAll('[data-it]').forEach(b => b.onclick = () => openDetail(b.dataset.it));
  });
}

function sparkline(history) {
  if (history.length < 2) return `<div class="vmeta">Un solo prezzo registrato finora: ${eur(history[0].price)}.</div>`;
  const W = 320, H = 70, pad = 8;
  const ps = history.map(h => h.price);
  const min = Math.min(...ps), max = Math.max(...ps);
  const x = i => pad + (i / (history.length - 1)) * (W - 2 * pad);
  const y = v => max === min ? H / 2 : H - pad - ((v - min) / (max - min)) * (H - 2 * pad);
  const pts = history.map((h, i) => `${x(i).toFixed(1)},${y(h.price).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Prezzo da ${eur(min)} a ${eur(max)}">
    <polyline points="${pts}" fill="none" stroke="#8b6cf0" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${history.map((h, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(h.price).toFixed(1)}" r="3.5" fill="#15131f"/>`).join('')}
  </svg><div class="vmeta" style="display:flex;justify-content:space-between"><span>min ${eur(min)}</span><span>max ${eur(max)}</span></div>`;
}

// Nuova variante (cambio marca o formato). opts.toCart = prezzo per la spesa in corso
function openVariantForm(item, opts = {}) {
  const pref = prefOf(item);
  const lp = lastPrice(pref);
  openSheet(`
    <div class="sheet-head"><div><h3>${opts.toCart ? 'Cambio prodotto' : 'Altra marca'}</h3>
      <p class="lead">${esc(item.name)}${pref && lp ? ` · prima ${esc(pref.brand || '')} a ${eur(lp.price)}` : ''}</p></div>${ch('thinking', 'search', 90)}</div>
    ${photoPickerHTML(null, 'Foto del nuovo prodotto')}
    <div class="two">
      <label class="f"><span>Marca</span><input id="f-brand" placeholder="Nuova marca"></label>
      <label class="f"><span>Negozio</span><input id="f-shop" value="${esc(lastShop())}"></label>
    </div>
    <div class="three">
      <label class="f"><span>Prezzo €</span><input id="f-price" inputmode="decimal" placeholder="0,00"></label>
      <label class="f"><span>Formato</span><input id="f-size" inputmode="decimal" value="${pref && pref.size ? String(pref.size).replace('.', ',') : ''}"></label>
      <label class="f"><span>Unità</span><select id="f-unit">${unitOptions((pref && pref.unit) || 'pz')}</select></label>
    </div>
    <label class="f" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="f-pref" checked style="width:22px;height:22px;-webkit-appearance:checkbox;appearance:auto"><span style="margin:0">Da ora è il prodotto preferito</span></label>
    <div class="actions"><button class="btn line" id="cancel">Annulla</button><button class="btn dark" id="save">${opts.toCart ? 'Nel carrello' : 'Salva'}</button></div>
  `, sheet => {
    sheet.querySelector('#cancel').onclick = closeSheet;
    sheet.querySelector('#save').onclick = async () => {
      const prod = newProductFromForm(sheet, item.id);
      const price = parsePrice(sheet.querySelector('#f-price').value);
      if (opts.toCart && price == null) return toast('Inserisci il prezzo pagato', 'thinking');
      if (opts.toCart) prod.prices = []; // il prezzo entra nello storico quando si conclude la spesa
      await DB.put('products', prod);
      S.products[prod.id] = prod;
      if (sheet.querySelector('#f-pref').checked || !item.productId) { item.productId = prod.id; await saveItem(item); }
      if (opts.toCart) await addToCart(item, prod, price, prod.shop);
      closeSheet();
      render();
      if (opts.afterSave) opts.afterSave();
    };
  });
}

function openEdit(item) {
  const p = prefOf(item);
  openSheet(`
    <h3>Modifica</h3><p class="lead">${esc(item.name)}</p>
    ${photoPickerHTML(p && p.photo, 'Cambia foto')}
    <label class="f"><span>Nome</span><input id="e-name" value="${esc(item.name)}"></label>
    <label class="f"><span>Reparto</span><select id="e-cat">${catOptions(item.category)}</select></label>
    ${p ? `<div class="two">
      <label class="f"><span>Marca</span><input id="e-brand" value="${esc(p.brand)}"></label>
      <label class="f"><span>Negozio</span><input id="e-shop" value="${esc(p.shop)}"></label></div>
      <div class="two"><label class="f"><span>Formato</span><input id="e-size" inputmode="decimal" value="${p.size ? String(p.size).replace('.', ',') : ''}"></label>
      <label class="f"><span>Unità</span><select id="e-unit">${unitOptions(p.unit)}</select></label></div>` : ''}
    <div class="actions"><button class="btn line" id="cancel">Annulla</button><button class="btn dark" id="save">Salva</button></div>
  `, sheet => {
    sheet.querySelector('#cancel').onclick = () => openDetail(item.id);
    sheet.querySelector('#save').onclick = async () => {
      item.name = $('#e-name').value.trim() || item.name;
      item.category = $('#e-cat').value;
      await saveItem(item);
      if (p) {
        p.brand = $('#e-brand').value.trim();
        p.shop = $('#e-shop').value.trim();
        p.size = parsePrice($('#e-size').value);
        p.unit = $('#e-unit').value;
        p.photo = sheet.querySelector('.photo-pick').dataset.photo || p.photo;
        await DB.put('products', p);
      }
      render();
      openDetail(item.id);
    };
  });
}

// ---------- Lista spesa ----------
async function addToCart(item, prod, price, shop) {
  const line = { id: item.id, itemId: item.id, productId: prod.id, price, shop: shop || '', name: item.name, brand: prod.brand || '' };
  await DB.put('cart', line);
  S.cart[item.id] = line;
  toast(`${item.name} nel carrello, ${eur(price)}`, 'wink');
}

function renderList() {
  const list = toBuy().sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name, 'it') : a.status === 'out' ? -1 : 1));
  const cartLines = Object.values(S.cart);
  const cartTotal = cartLines.reduce((s, l) => s + (l.price || 0), 0);
  const estimate = list.reduce((s, i) => s + ((lastPrice(prefOf(i)) || {}).price || 0), 0);
  const groups = CATEGORIES.filter(([id]) => list.some(i => i.category === id));
  const open = list.filter(i => !S.cart[i.id]).length + S.extras.filter(e => !e.done).length;

  view.innerHTML = `
    <section class="hero arancio">
      <div>
        <h1>Lista<br>spesa</h1>
        <p>${open ? `${plural(open, 'cosa', 'cose')} da prendere, circa ${eur(estimate)}.` : 'Niente da prendere, ottimo lavoro.'}</p>
      </div>
      ${ch(open ? 'happy' : 'sleepy', open ? 'basket' : 'zzz', 150)}
    </section>
    <div class="search-wrap">
      <input class="field-in" id="extra" placeholder="Aggiungi al volo, es. candeline">
      <button class="btn dark" id="addExtra" aria-label="Aggiungi">${icon('plus')}</button>
    </div>
    ${typeof cardsStripHTML === 'function' ? cardsStripHTML() : ''}
    ${!list.length && !S.extras.length ? `<div class="empty"><b>La lista è vuota</b><span>Segna in dispensa cosa sta finendo e comparirà qui.</span></div>` : ''}
    ${groups.map(([id, name]) => `<div class="sub">${name}</div>${list.filter(i => i.category === id).map(listRowHTML).join('')}`).join('')}
    ${S.extras.length ? `<div class="sub">Altro da prendere</div>${S.extras.map(e => `
      <div class="row-card ${e.done ? 'incart' : ''}" data-extra="${e.id}">
        <div class="shot t-viola"><span class="ini">${esc(e.name.charAt(0).toUpperCase())}</span></div>
        <div><div class="rname">${esc(e.name)}</div><div class="rmeta">aggiunto a mano</div></div>
        <div class="ractions">
          <button class="btn sm ${e.done ? 'line' : 'dark'}" data-x="toggle">${e.done ? 'Annulla' : 'Preso'}</button>
          <button class="btn sm line" data-x="promote">In dispensa</button>
        </div>
      </div>`).join('')}` : ''}
    ${cartLines.length ? `<div class="cartbar">
      <div><small>Nel carrello, ${plural(cartLines.length, 'prodotto', 'prodotti')}</small><b>${eur(cartTotal)}</b></div>
      <button class="btn light" id="checkout">Concludi spesa</button>
    </div>` : ''}`;

  const addExtra = async () => {
    const v = $('#extra').value.trim();
    if (!v) return;
    const existing = S.items.find(i => i.name.toLowerCase() === v.toLowerCase());
    if (existing) {
      existing.status = 'out'; await saveItem(existing); toast(`${existing.name} era in dispensa, segnato come finito`, 'wink');
    } else {
      const e = { id: DB.uid(), name: v, done: false, createdAt: nowIso() };
      await DB.put('extras', e); S.extras.push(e);
    }
    render();
  };
  $('#addExtra').onclick = addExtra;
  $('#extra').onkeydown = e => { if (e.key === 'Enter') addExtra(); };

  view.querySelectorAll('[data-item]').forEach(row => {
    const item = S.items.find(i => i.id === row.dataset.item);
    row.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'same') openSameForm(item);
      if (a === 'change') openChangeForm(item);
      if (a === 'undo') { await DB.del('cart', item.id); delete S.cart[item.id]; render(); }
    });
  });
  view.querySelectorAll('[data-extra]').forEach(row => {
    const e = S.extras.find(x => x.id === row.dataset.extra);
    row.querySelector('[data-x="toggle"]').onclick = async () => { e.done = !e.done; await DB.put('extras', e); render(); };
    row.querySelector('[data-x="promote"]').onclick = async () => {
      await DB.del('extras', e.id); S.extras = S.extras.filter(x => x.id !== e.id);
      openNewProduct(e.name);
    };
  });
  const co = $('#checkout');
  if (co) co.onclick = checkout;
  if (typeof bindCardsStrip === 'function') bindCardsStrip(view);
}

function listRowHTML(item) {
  const p = prefOf(item);
  const lp = lastPrice(p);
  const line = S.cart[item.id];
  const shown = line ? S.products[line.productId] : p;
  return `
    <div class="row-card ${line ? 'incart' : ''}" data-item="${item.id}">
      ${shot(shown, item)}
      <div>
        <div class="rname"><i class="dot ${item.status}"></i>${esc(item.name)}</div>
        <div class="rmeta">${esc([shown && shown.brand, sizeLabel(shown)].filter(Boolean).join(' · '))}</div>
        <div class="rprice">${line ? `Pagato ${eur(line.price)}` : lp ? `Ultima volta ${eur(lp.price)}` : 'Prezzo da inserire'}</div>
        ${typeof noteInline === 'function' ? noteInline('item', item.id) : ''}
      </div>
      <div class="ractions">
        ${line ? '<button class="btn sm line" data-a="undo">Annulla</button>' : `
          <button class="btn sm dark" data-a="same">Stesso</button>
          <button class="btn sm line" data-a="change">Cambio</button>`}
      </div>
    </div>`;
}

function openSameForm(item) {
  const p = prefOf(item);
  if (!p) return openVariantForm(item, { toCart: true });
  const lp = lastPrice(p);
  openSheet(`
    <div class="sheet-head"><div><h3>${esc(item.name)}</h3><p class="lead">Stesso prodotto dell’ultima volta.</p></div>${ch('wink', 'basket', 96)}</div>
    <div class="variant pref">${shot(p, item)}<div><div class="vname">${esc(p.brand || 'Senza marca')}</div><div class="vmeta">${esc(sizeLabel(p))}</div></div><div class="vname">${lp ? eur(lp.price) : ''}</div></div>
    <div class="two">
      <label class="f"><span>Prezzo pagato oggi €</span><input id="s-price" inputmode="decimal" value="${lp ? lp.price.toFixed(2).replace('.', ',') : ''}"></label>
      <label class="f"><span>Negozio</span><input id="s-shop" value="${esc(lastShop() || (lp && lp.shop !== SEED_SHOP ? lp.shop : ''))}" placeholder="es. Esselunga"></label>
    </div>
    <p class="vmeta" style="margin:-2px 6px 6px">Se il prezzo è lo stesso, tocca solo “Nel carrello”.</p>
    <div class="actions"><button class="btn line" id="cancel">Annulla</button><button class="btn dark" id="ok">Nel carrello</button></div>
  `, sheet => {
    sheet.querySelector('#cancel').onclick = closeSheet;
    sheet.querySelector('#ok').onclick = async () => {
      const price = parsePrice($('#s-price').value);
      if (price == null) return toast('Inserisci il prezzo', 'thinking');
      await addToCart(item, p, price, $('#s-shop').value.trim());
      closeSheet(); render();
    };
  });
}

function openChangeForm(item) {
  const pref = prefOf(item);
  const others = productsOf(item).filter(v => !pref || v.id !== pref.id);
  if (!others.length) return openVariantForm(item, { toCart: true });
  openSheet(`
    <h3>Cambio prodotto</h3><p class="lead">${esc(item.name)}: alternative già provate.</p>
    ${others.map(v => { const lp = lastPrice(v); return `<div class="variant" data-v="${v.id}">${shot(v, item)}
      <div><div class="vname">${esc(v.brand || 'Senza marca')}</div><div class="vmeta">${esc([sizeLabel(v), lp && lp.shop].filter(Boolean).join(' · '))}</div></div>
      <div style="text-align:right"><div class="vname">${lp ? eur(lp.price) : '—'}</div><button class="btn sm dark" data-pick>Scegli</button></div></div>`; }).join('')}
    <button class="btn line block" id="newvar" style="margin-top:8px">${icon('camera')} Prodotto nuovo: foto e prezzo</button>
  `, sheet => {
    sheet.querySelector('#newvar').onclick = () => openVariantForm(item, { toCart: true });
    sheet.querySelectorAll('[data-pick]').forEach(b => b.onclick = async () => {
      const v = S.products[b.closest('.variant').dataset.v];
      item.productId = v.id; await saveItem(item);
      openSameForm(item);
    });
  });
}

async function checkout() {
  const lines = Object.values(S.cart);
  if (!lines.length) return;
  const total = Math.round(lines.reduce((s, l) => s + (l.price || 0), 0) * 100) / 100;
  if (!(await ask(`Concludere la spesa di ${eur(total)}? I prodotti tornano verdi e i prezzi entrano nello storico.`, 'Concludi'))) return;
  const date = nowIso();
  for (const l of lines) {
    const p = S.products[l.productId];
    if (p && l.price != null) { p.prices = [...(p.prices || []), { date, price: l.price, shop: l.shop }]; if (l.shop) p.shop = l.shop; await DB.put('products', p); }
    const item = S.items.find(i => i.id === l.itemId);
    if (item) { item.status = 'ok'; await saveItem(item); }
    await DB.del('cart', l.id);
  }
  const trip = { id: DB.uid(), date, total, shop: (lines.find(l => l.shop) || {}).shop || '', lines: lines.map(l => ({ itemId: l.itemId, name: l.name, brand: l.brand, price: l.price })) };
  await DB.put('trips', trip);
  for (const e of S.extras.filter(e => e.done)) await DB.del('extras', e.id);
  S.extras = S.extras.filter(e => !e.done);
  S.cart = {};
  S.trips.unshift(trip);
  render();
  const people = S.profiles || [];
  let payer = people[0] ? people[0].id : null;
  openSheet(`<div class="empty">${ch('excited', 'sparkles', 160)}<b>Spesa salvata: ${eur(total)}</b><span>Prezzi aggiornati e dispensa di nuovo piena.</span></div>
    ${people.length > 1 ? `<span class="f"><span>Chi ha pagato?</span></span><div class="seg ppl" id="payer">${people.map((p, i) => `<button type="button" data-s="${p.id}" class="${i ? '' : 'on'}">${esc(p.name)}</button>`).join('')}</div>
    <p class="vmeta" style="margin:-8px 6px 10px">Il totale va nelle spese del mese, diviso ${people.length > 2 ? 'tra tutti' : 'a metà'}.</p>` : ''}
    <button class="btn dark block" id="yay" style="margin-top:6px">Grazie Cheddy</button>`, sh => {
    const seg = sh.querySelector('#payer'); if (seg) segBind(seg, v => { payer = v; });
    sh.querySelector('#yay').onclick = async () => {
      if (typeof addExpense === 'function') await addExpense({ date: trip.date, title: `Spesa${trip.shop ? ' ' + trip.shop : ''}`, amount: total, category: 'spesa', paidBy: payer, split: 'half', source: 'trip', tripId: trip.id });
      closeSheet(); render();
    };
  });
}

// ---------- Spese e impostazioni ----------
function openSettings() {
  openSheet(`
    <div class="sheet-head"><div><h3>Impostazioni</h3><p class="lead">Installazione, backup e dati di prova.</p></div>${ch('wink', 'none', 90)}</div>
    <div class="card"><h4>Installa sull’iPhone</h4>
      <p>Apri l’app in Safari, tocca Condividi e poi “Aggiungi alla schermata Home”. Da lì funziona anche senza rete.</p></div>
    <div class="card"><h4>Backup</h4>
      <p>Salva un backup ogni tanto: è una copia completa di dati e foto in un file.</p>
      <div class="actions"><button class="btn dark" id="export">Esporta</button>
        <label class="btn line">Importa<input type="file" id="import" accept="application/json,.json" hidden></label></div></div>
    <div class="card"><h4>Inizia da zero</h4>
      <p>Toglie dispensa, lista, ricette, eventi, faccende, spese, chat, documenti e tutto il resto, per inserire i vostri dati veri. Restano le persone di casa, la raccolta differenziata e le cartelle dei documenti.</p>
      <button class="btn danger block" id="fresh">Inizia da zero</button></div>
    <div class="card" ${typeof Sync !== 'undefined' && Sync.hasHouse() ? 'hidden' : ''}><h4>Dati di prova</h4>
      <p>Prodotti con prezzi stimati, ricette e pasti di esempio. Ricaricarli cancella i dati attuali.</p>
      <button class="btn line block" id="reseed">Ricarica i dati di prova</button></div>
    <div class="card"><h4>Casa condivisa</h4><p>${typeof Sync !== 'undefined' ? esc(Sync.status().text) : ''}. Tutti i telefoni di casa vedono gli stessi dati.</p>
      <button class="btn line block" id="syncOpen">Condividi la casa</button></div>
    <button class="btn danger block" id="wipe">Cancella tutti i dati da questo telefono</button>
    <p class="hint">SBIRULAPP v23 · con Cheddy</p>
  `, sh => {
    sh.querySelector('#export').onclick = exportData;
    sh.querySelector('#fresh').onclick = async () => {
      const shared = typeof Sync !== 'undefined' && Sync.active();
      if (!(await ask(`Cancellare tutti i dati${shared ? ' su tutti i telefoni della casa' : ''} e ripartire da zero?`, 'Inizia da zero', true, 'worried'))) return;
      for (const s of DB.stores) {
        if (s === 'profiles' || s === 'settings') continue;
        for (const r of await DB.all(s)) await DB.del(s, r.id);
      }
      await load(); setTab('pantry'); toast('App pronta per i vostri dati', 'excited');
    };
    const so = sh.querySelector('#syncOpen'); if (so) so.onclick = () => (typeof openSyncSheet === 'function' ? openSyncSheet() : null);
    sh.querySelector('#import').onchange = e => importData(e.target.files[0]);
    sh.querySelector('#reseed').onclick = async () => {
      if (!(await ask('Cancellare i dati attuali e ricaricare i dati di prova?', 'Ricarica', true))) return;
      for (const s of DB.stores) await DB.clear(s);
      try { localStorage.removeItem('sbirulapp-recipes'); localStorage.removeItem('sbirulapp-home'); localStorage.removeItem('sbirulapp-notes'); localStorage.removeItem('sbirulapp-todos'); } catch (e) { /* ignora */ }
      await seed(); await load();
      if (typeof firstRunRecipes === 'function') await firstRunRecipes();
      if (typeof firstRunHome === 'function') await firstRunHome();
      if (typeof firstRunWaste === 'function') await firstRunWaste();
      setTab('pantry'); toast('Dati di prova ricaricati', 'excited');
    };
    sh.querySelector('#wipe').onclick = async () => {
      if (!(await ask('Cancellare davvero prodotti, prezzi, ricette, eventi e spese da questo telefono?', 'Cancella tutto', true, 'worried'))) return;
      for (const s of DB.stores) await DB.clear(s);
      await load(); render(); toast('Dati cancellati', 'sleepy');
    };
  });
}

async function exportData() {
  const data = { app: 'sbirulapp', version: 2, exportedAt: nowIso() };
  for (const s of DB.stores) data[s] = await DB.all(s);
  if (typeof docsForBackup === 'function') data.docs = await docsForBackup(data.docs || []);
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const name = `sbirulapp-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Backup SBIRULAPP' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function importData(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'sbirulapp') throw new Error('formato');
    if (!(await ask('Unire il backup ai dati di questo telefono? Le voci uguali vengono sostituite.', 'Importa'))) return;
    if (typeof docsFromBackup === 'function') data.docs = await docsFromBackup(data.docs);
    for (const s of DB.stores) for (const row of (data[s] || [])) await DB.put(s, row);
    await load(); render(); toast('Backup importato', 'excited');
  } catch (e) { toast('File di backup non valido', 'worried'); }
}

// ---------- Avvio ----------
document.querySelectorAll('.tab').forEach(b => {
  const ic = { pantry: 'home', list: 'bag', recipes: 'book', calendar: 'cal', todo: 'todo', more: 'chart' }[b.dataset.tab];
  b.insertAdjacentHTML('afterbegin', icon(ic));
  b.onclick = () => setTab(b.dataset.tab);
});
$('#searchBtn').innerHTML = icon('search');
$('#searchBtn').onclick = () => {
  S.searchFocus = true;
  if (S.tab !== 'list') setTab('list'); else render();
};
$('#avatar').onclick = () => (typeof openProfileMenu === 'function' ? openProfileMenu() : openSettings());
$('#today').textContent = (() => { const s = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); })();

window.addEventListener('DOMContentLoaded', async () => {
  if (typeof Gate !== 'undefined') await Gate.ready();
  await load();
  await firstRun();
  if (typeof firstRunRecipes === 'function') await firstRunRecipes();
  if (typeof firstRunHome === 'function') await firstRunHome();
  if (typeof firstRunWaste === 'function') await firstRunWaste();
  if (typeof firstRunNotes === 'function') await firstRunNotes();
  if (typeof firstRunTodos === 'function') await firstRunTodos();
  if (typeof processFixed === 'function') await processFixed();
  if (typeof refreshHeader === 'function') refreshHeader();
  render();
  if (typeof Sync !== 'undefined') Sync.started();
  if (typeof Alexa !== 'undefined') Alexa.start();
  if (typeof Chat !== 'undefined') { Chat.init(); setTimeout(Chat.announce, 1200); }
  if (typeof Tour !== 'undefined') Tour.auto();
  if (typeof checkNotifications === 'function') setTimeout(checkNotifications, 1500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && typeof checkNotifications === 'function') checkNotifications(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
});
