// Carte fedeltà: nella lista spesa, da mostrare alla cassa con codice a barre o QR.
// Store 'cards': { id, shop, number, code: 'bar'|'qr'|'none', tint, photo, codePhoto, owner: profileId|'all', notes, lastUsed, createdAt }
'use strict';

const CARD_TINTS = ['arancio', 'rosso', 'viola', 'blu', 'azzurro'];

// ---------- Codici a barre (EAN-13, EAN-8, Code 128) in SVG ----------
const Barcode = (() => {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const R = L.map(c => c.replace(/./g, b => (b === '0' ? '1' : '0')));
  const G = R.map(c => c.split('').reverse().join(''));
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
    '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
    '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
    '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
    '114131 311141 411131 211412 211214 211232').split(' ');
  const STOP = '2331112';

  // cifra di controllo EAN: pesi 3 e 1 partendo da destra
  const eanCheck = d => { let s = 0; for (let i = 0; i < d.length; i++) s += +d[d.length - 1 - i] * (i % 2 ? 1 : 3); return (10 - (s % 10)) % 10; };
  const eanValid = d => eanCheck(d.slice(0, -1)) === +d.slice(-1);

  function ean13(d) {
    const p = PARITY[+d[0]];
    let bits = '101';
    for (let i = 1; i <= 6; i++) bits += (p[i - 1] === 'L' ? L : G)[+d[i]];
    bits += '01010';
    for (let i = 7; i <= 12; i++) bits += R[+d[i]];
    return bits + '101';
  }
  function ean8(d) {
    let bits = '101';
    for (let i = 0; i < 4; i++) bits += L[+d[i]];
    bits += '01010';
    for (let i = 4; i < 8; i++) bits += R[+d[i]];
    return bits + '101';
  }
  // Code 128: set C per le cifre (più corto), set B per il resto
  function code128Values(text) {
    if (/^\d+$/.test(text) && text.length >= 2) {
      const v = [];
      let s = text;
      if (s.length % 2) { v.push(104, s.charCodeAt(0) - 32, 99); s = s.slice(1); } else v.push(105);
      for (let i = 0; i < s.length; i += 2) v.push(+s.slice(i, i + 2));
      return v;
    }
    return [104, ...[...text].map(c => c.charCodeAt(0) - 32)];
  }
  function code128(text) {
    const v = code128Values(text);
    const sum = v.reduce((s, x, i) => s + x * (i || 1), 0) % 103;
    const widths = [...v, sum].map(x => C128[x]).join('') + STOP;
    let bits = '';
    [...widths].forEach((w, i) => { bits += (i % 2 ? '0' : '1').repeat(+w); });
    return bits;
  }
  const code128Ok = t => t.length > 0 && t.length <= 48 && [...t].every(c => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126);

  // sceglie il formato più adatto al numero della carta
  function encode(raw) {
    const t = String(raw || '').replace(/\s+/g, '');
    if (!t) return null;
    if (/^\d{13}$/.test(t) && eanValid(t)) return { kind: 'EAN-13', bits: ean13(t), text: t };
    if (/^\d{12}$/.test(t) && eanValid(t)) return { kind: 'UPC-A', bits: ean13('0' + t), text: t };
    if (/^\d{8}$/.test(t) && eanValid(t)) return { kind: 'EAN-8', bits: ean8(t), text: t };
    if (code128Ok(t)) return { kind: 'Code 128', bits: code128(t), text: t };
    return null;
  }

  function svg(raw, height = 96) {
    const e = encode(raw);
    if (!e) return '';
    const q = 12; // zona bianca ai lati, serve ai lettori della cassa
    const w = e.bits.length + q * 2;
    let rects = '', x = 0;
    while (x < e.bits.length) {
      if (e.bits[x] === '1') { let n = 1; while (e.bits[x + n] === '1') n++; rects += `<rect x="${x + q}" y="0" width="${n}" height="${height}"/>`; x += n; } else x++;
    }
    return `<svg class="bcode" viewBox="0 0 ${w} ${height}" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="Codice a barre ${esc(e.text)}"><rect width="${w}" height="${height}" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
  }
  return { encode, svg, code128, ean13, ean8 };
})();

function qrSVG(text) {
  if (typeof qrcode !== 'function' || !text) return '';
  try {
    const q = qrcode(0, 'M'); q.addData(String(text)); q.make();
    const n = q.getModuleCount(), m = 4;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg class="qcode" viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="Codice QR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  } catch (e) { return ''; }
}

function cardCodeHTML(c) {
  if (c.code === 'qr') return qrSVG(c.number);
  if (c.code === 'bar') return Barcode.svg(c.number);
  return '';
}
const spacedNumber = n => String(n || '').replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');

// ---------- Elenco ----------
function cardsSorted() {
  const shop = (typeof lastShop === 'function' ? lastShop() : '').toLowerCase();
  return [...(S.cards || [])].sort((a, b) => {
    const am = shop && a.shop.toLowerCase() === shop, bm = shop && b.shop.toLowerCase() === shop;
    if (am !== bm) return am ? -1 : 1;
    return (b.lastUsed || '').localeCompare(a.lastUsed || '') || a.shop.localeCompare(b.shop, 'it');
  });
}
const cardOwner = c => {
  if (!c.owner || c.owner === 'all') return (S.profiles || []).length > 1 ? 'di casa' : '';
  const p = person(c.owner); return p ? `di ${p.name}` : '';
};
const cardFace = c => c.photo ? `style="background-image:linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.5)),url('${esc(c.photo)}')"` : '';

function cardsStripHTML() {
  const list = cardsSorted();
  return `<div class="sub lc-sub"><span>Carte fedeltà</span>${list.length ? `<small>tocca per mostrarla alla cassa</small>` : ''}</div>
    <div class="lcards">
      ${list.map(c => `<button class="lcard t-${c.tint || 'viola'} ${c.photo ? 'photo' : ''}" data-card="${c.id}" ${cardFace(c)}>
        <b>${esc(c.shop)}</b><small>${esc(cardOwner(c) || (c.number ? '•••• ' + String(c.number).replace(/\s+/g, '').slice(-4) : ''))}</small></button>`).join('')}
      <button class="lcard add" id="lcAdd">${icon('plus')}<small>${list.length ? 'Aggiungi' : 'Aggiungi una carta'}</small></button>
    </div>`;
}
function bindCardsStrip(root) {
  root.querySelectorAll('[data-card]').forEach(b => b.onclick = () => openCard(S.cards.find(c => c.id === b.dataset.card)));
  const add = root.querySelector('#lcAdd'); if (add) add.onclick = () => editCard(null);
}

// ---------- Mostra alla cassa ----------
async function openCard(c) {
  if (!c) return;
  c.lastUsed = nowIso(); DB.put('cards', c);
  const code = cardCodeHTML(c);
  const others = cardsSorted().filter(x => x.id !== c.id);
  openSheet(`
    <div class="sheet-head"><div><h3>${esc(c.shop)}</h3><p class="lead">${esc([cardOwner(c), 'Alza la luminosità per farla leggere meglio'].filter(Boolean).join(' · '))}</p></div>${ch('wink', 'none', 80)}</div>
    <div class="cardshow">
      ${code ? `<div class="cs-code k-${c.code}">${code}</div>` : ''}
      ${!code && c.codePhoto ? `<img class="cs-photo" src="${esc(c.codePhoto)}" alt="Foto del codice">` : ''}
      ${c.number ? `<div class="cs-num">${esc(spacedNumber(c.number))}</div>` : ''}
      ${!code && !c.codePhoto && !c.number ? '<p class="vmeta">Nessun numero salvato: tocca Modifica per aggiungerlo.</p>' : ''}
    </div>
    ${code && c.codePhoto ? `<details class="cs-more"><summary>Foto del codice</summary><img class="cs-photo" src="${esc(c.codePhoto)}" alt=""></details>` : ''}
    ${c.photo ? `<img class="cs-front" src="${esc(c.photo)}" alt="Foto della carta">` : ''}
    ${c.notes ? `<p class="cs-notes">${esc(c.notes)}</p>` : ''}
    <div class="actions">
      ${c.number ? '<button class="btn line" id="cs-copy">Copia numero</button>' : ''}
      <button class="btn dark" id="cs-edit">${icon('edit')} Modifica</button>
    </div>
    ${others.length ? `<div class="sub">Altre carte</div><div class="lcards in-sheet">${others.map(o => `<button class="lcard t-${o.tint || 'viola'} ${o.photo ? 'photo' : ''}" data-card="${o.id}" ${cardFace(o)}><b>${esc(o.shop)}</b><small>${esc(cardOwner(o))}</small></button>`).join('')}</div>` : ''}
  `, sh => {
    const cp = sh.querySelector('#cs-copy');
    if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(String(c.number).replace(/\s+/g, '')); toast('Numero copiato', 'wink'); } catch (e) { toast('Copia non riuscita', 'worried'); } };
    sh.querySelector('#cs-edit').onclick = () => editCard(c);
    sh.querySelectorAll('[data-card]').forEach(b => b.onclick = () => openCard(S.cards.find(x => x.id === b.dataset.card)));
  });
}

// ---------- Nuova / modifica ----------
function knownShops() {
  const s = new Set();
  Object.values(S.products || {}).forEach(p => { (p.prices || []).forEach(x => x.shop && x.shop !== SEED_SHOP && s.add(x.shop)); });
  (S.cards || []).forEach(c => s.delete(c.shop));
  return [...s].sort((a, b) => a.localeCompare(b, 'it'));
}

function editCard(c) {
  const isNew = !c;
  const x = c ? { ...c } : { id: DB.uid(), shop: '', number: '', code: 'bar', tint: CARD_TINTS[(S.cards || []).length % CARD_TINTS.length], owner: (S.profiles || []).length > 1 ? 'all' : meId(), createdAt: nowIso() };
  const people = S.profiles || [];
  openSheet(`
    <div class="sheet-head"><div><h3>${isNew ? 'Nuova carta fedeltà' : 'Modifica carta'}</h3><p class="lead">Numero o codice, così la mostri alla cassa dal telefono.</p></div>${ch('happy', 'note', 90)}</div>
    <label class="f"><span>Negozio</span><input id="cd-shop" list="cd-shops" placeholder="es. Esselunga Fidaty" value="${esc(x.shop)}"></label>
    <datalist id="cd-shops">${knownShops().map(s => `<option value="${esc(s)}">`).join('')}</datalist>
    <label class="f"><span>Numero della carta</span><input id="cd-num" inputmode="${/[^\d\s]/.test(x.number || '') ? 'text' : 'numeric'}" autocomplete="off" autocapitalize="characters" placeholder="Le cifre sotto il codice a barre" value="${esc(x.number || '')}"></label>
    <div class="f"><span>Codice da mostrare</span>
      <div class="seg" id="cd-code" style="grid-template-columns:repeat(3,1fr)">${[['bar', 'Codice a barre'], ['qr', 'QR'], ['none', 'Solo foto']].map(([k, l]) => `<button type="button" data-s="${k}" class="${x.code === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="cardshow sm" id="cd-prev"></div>
    ${people.length > 1 ? `<div class="f"><span>Di chi è</span><div class="chips" id="cd-own"><button type="button" class="chip ${x.owner === 'all' ? 'on' : ''}" data-o="all">Di casa</button>${people.map(p => `<button type="button" class="chip ${x.owner === p.id ? 'on' : ''}" data-o="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
    <div class="f"><span>Colore</span><div class="cd-tints" id="cd-tint">${CARD_TINTS.map(t => `<button type="button" class="t-${t} ${x.tint === t ? 'on' : ''}" data-t="${t}" aria-label="${t}"></button>`).join('')}</div></div>
    <div class="two cd-photos">
      <div class="f"><span>Foto della carta</span>${photoPickerHTML(x.photo, 'Fronte')}</div>
      <div class="f"><span>Foto del codice</span>${photoPickerHTML(x.codePhoto, 'Retro con il codice')}</div>
    </div>
    <p class="vmeta" style="margin:-4px 6px 10px">Se il codice generato non viene letto, scegli “Solo foto” e fotografa il retro della carta.</p>
    <label class="f"><span>Note</span><input id="cd-notes" placeholder="es. buoni sconto a fine mese" value="${esc(x.notes || '')}"></label>
    <div class="actions"><button class="btn line" id="cd-cancel">Annulla</button><button class="btn dark" id="cd-ok">Salva</button></div>
    ${isNew ? '' : '<button class="btn line block sm" id="cd-del" style="margin-top:10px">Elimina carta</button>'}
  `, sh => {
    const prev = () => {
      const num = sh.querySelector('#cd-num').value.trim();
      const code = segValue(sh.querySelector('#cd-code'));
      const out = code === 'none' || !num ? '' : code === 'qr' ? qrSVG(num) : Barcode.svg(num, 70);
      const kind = code === 'bar' && num ? Barcode.encode(num) : null;
      sh.querySelector('#cd-prev').innerHTML = out ? `<div class="cs-code k-${code}">${out}</div>${kind ? `<small class="vmeta">${kind.kind}</small>` : ''}` : (code === 'bar' && num ? '<small class="vmeta">Questo numero non si può trasformare in codice a barre: usa QR o Solo foto.</small>' : '');
      sh.querySelector('#cd-prev').hidden = !sh.querySelector('#cd-prev').innerHTML;
    };
    prev();
    sh.querySelector('#cd-num').oninput = prev;
    segBind(sh.querySelector('#cd-code'), prev);
    sh.querySelectorAll('#cd-own [data-o]').forEach(b => b.onclick = () => { sh.querySelectorAll('#cd-own .chip').forEach(y => y.classList.toggle('on', y === b)); x.owner = b.dataset.o; });
    sh.querySelectorAll('#cd-tint [data-t]').forEach(b => b.onclick = () => { sh.querySelectorAll('#cd-tint button').forEach(y => y.classList.toggle('on', y === b)); x.tint = b.dataset.t; });
    sh.querySelector('#cd-cancel').onclick = () => (isNew ? closeSheet() : openCard(c));
    sh.querySelector('#cd-ok').onclick = async () => {
      x.shop = sh.querySelector('#cd-shop').value.trim();
      if (!x.shop) return toast('Scrivi il nome del negozio', 'thinking');
      x.number = sh.querySelector('#cd-num').value.trim();
      x.code = segValue(sh.querySelector('#cd-code'));
      x.notes = sh.querySelector('#cd-notes').value.trim();
      const picks = sh.querySelectorAll('.photo-pick');
      x.photo = picks[0].dataset.photo || null;
      x.codePhoto = picks[1].dataset.photo || null;
      if (x.code === 'bar' && x.number && !Barcode.encode(x.number)) x.code = 'qr';
      x.updatedAt = nowIso();
      await DB.put('cards', x);
      S.cards = [...(S.cards || []).filter(y => y.id !== x.id), x];
      render(); openCard(x);
      toast(isNew ? 'Carta salvata' : 'Carta aggiornata', 'excited');
    };
    const del = sh.querySelector('#cd-del');
    if (del) del.onclick = async () => {
      if (!(await ask(`Eliminare la carta ${x.shop}?`, 'Elimina', true, 'worried'))) return openCard(c);
      await DB.del('cards', x.id); S.cards = S.cards.filter(y => y.id !== x.id); render(); toast('Carta eliminata', 'sleepy');
    };
  });
}
