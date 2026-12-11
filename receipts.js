// Archivio scontrini: foto conservate per resi e garanzie, da riaprire e salvare sull'iPhone.
// Store 'receipts': { id, photo, date, title, shop, amount, kind, returnBy, notes, expenseId, by, createdAt }
const RC_KINDS = [['cibo', 'Cibo e spesa'], ['vestiti', 'Vestiti'], ['casa', 'Casa'], ['tech', 'Elettronica'], ['altro', 'Altro']];
const rcKind = k => (RC_KINDS.find(x => x[0] === k) || RC_KINDS[4])[1];

// foto più grande del solito per leggere bene lo scontrino
async function receiptPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

// scontrini archiviati + vecchie spese con foto non ancora archiviate
function allReceipts() {
  const linked = new Set((S.receipts || []).map(r => r.expenseId).filter(Boolean));
  const legacy = (typeof visibleExpenses === 'function' ? visibleExpenses() : S.expenses || []).filter(e => e.photo && !linked.has(e.id)).map(e => ({ id: 'exp-' + e.id, photo: e.photo, date: e.date, title: e.title, amount: e.amount, kind: e.category === 'spesa' ? 'cibo' : 'altro', expenseId: e.id, legacy: true }));
  return [...(S.receipts || []), ...legacy].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
function returnInfo(r) {
  if (!r.returnBy) return null;
  const days = Math.round((fromYmd(r.returnBy) - fromYmd(ymd(new Date()))) / 86400000);
  if (days < 0) return { cls: 'gone', text: 'reso scaduto' };
  return { cls: days <= 7 ? 'soon' : '', text: days === 0 ? 'reso entro oggi' : days === 1 ? 'reso entro domani' : `reso entro ${days} giorni` };
}

function receiptsHTML() {
  const list = allReceipts(); const f = S.rcFilter || 'all';
  const shown = f === 'all' ? list : list.filter(r => r.kind === f);
  return `<h2 class="sec rowsec"><span>Archivio scontrini</span><button class="btn sm line" id="rcAdd">${icon('plus')} Archivia</button></h2>
    <div class="pills" style="margin-bottom:10px"><button class="pill ${f === 'all' ? 'active' : ''}" data-rcf="all">Tutti ${list.length}</button>${RC_KINDS.map(([k, l]) => { const n = list.filter(r => r.kind === k).length; return n ? `<button class="pill ${f === k ? 'active' : ''}" data-rcf="${k}">${l} ${n}</button>` : ''; }).join('')}</div>
    ${shown.length ? `<div class="rcgrid">${shown.slice(0, S.rcAll ? 999 : 9).map(r => { const ri = returnInfo(r);
      return `<button class="rcthumb" data-rc="${r.id}"><div class="rcimg"><img src="${esc(r.photo)}" alt="" loading="lazy">${ri ? `<span class="rcret ${ri.cls}">${ri.text}</span>` : ''}</div>
        <b>${esc(r.title || r.shop || rcKind(r.kind))}</b><span class="vmeta">${r.date ? fromYmd(r.date.slice(0, 10)).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: '2-digit' }) : ''}${r.amount ? ' · ' + eur(r.amount) : ''}</span></button>`; }).join('')}</div>
      ${shown.length > 9 && !S.rcAll ? `<button class="btn line block sm" id="rcMore">Vedi tutti (${shown.length})</button>` : ''}`
      : `<div class="card"><p style="margin:0">Fotografate qui scontrini di vestiti, elettronica e spesa: li ritrovate per resi e garanzie e potete salvarli sull’iPhone.</p></div>`}`;
}
function bindReceipts() {
  const add = $('#rcAdd'); if (!add) return;
  add.onclick = () => openReceipt(null);
  view.querySelectorAll('[data-rcf]').forEach(b => b.onclick = () => { S.rcFilter = b.dataset.rcf; render(); });
  view.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => viewReceipt(b.dataset.rc));
  const more = $('#rcMore'); if (more) more.onclick = () => { S.rcAll = true; render(); };
}

async function saveToPhone(r) {
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = r.photo; });
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.92));
    const name = `scontrino-${(r.title || r.shop || 'sbirulapp').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}-${(r.date || ymd(new Date())).slice(0, 10)}.jpg`;
    const file = new File([blob], name, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { if (e && e.name !== 'AbortError') toast('Non riesco a salvare qui: tieni premuta la foto e scegli Salva', 'thinking'); }
}

function viewReceipt(id) {
  const r = allReceipts().find(x => x.id === id); if (!r) return;
  const ri = returnInfo(r); const by = person(r.by);
  openSheet(`
    <h3>${esc(r.title || r.shop || 'Scontrino')}</h3>
    <p class="lead">${[rcKind(r.kind), r.shop, r.date ? fromYmd(r.date.slice(0, 10)).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '', r.amount ? eur(r.amount) : '', by ? 'archiviato da ' + by.name : ''].filter(Boolean).map(esc).join(' · ')}</p>
    ${ri ? `<div class="rcret big ${ri.cls}">${icon('clock', 'style="width:16px;height:16px"')} ${ri.text} (${fromYmd(r.returnBy).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })})</div>` : ''}
    <div class="rcfull"><img src="${esc(r.photo)}" alt="Foto dello scontrino"></div>
    ${r.notes ? `<p class="vmeta" style="margin:8px 4px">${esc(r.notes)}</p>` : ''}
    <button class="btn dark block" id="rv-save">${icon('download')} Salva sull’iPhone</button>
    <div class="actions" style="margin-top:10px">${r.legacy ? '' : '<button class="btn danger" id="rv-del">Elimina</button>'}<button class="btn line" id="rv-edit">${r.legacy ? 'Archivia con dettagli' : 'Modifica'}</button><button class="btn line" id="rv-close">Chiudi</button></div>`, sh => {
    sh.querySelector('#rv-save').onclick = () => saveToPhone(r);
    sh.querySelector('#rv-close').onclick = closeSheet;
    sh.querySelector('#rv-edit').onclick = () => openReceipt(r.legacy ? { ...r, id: DB.uid(), legacy: false } : r, !!r.legacy);
    const del = sh.querySelector('#rv-del');
    if (del) del.onclick = async () => {
      if (!(await ask('Eliminare questo scontrino dall’archivio?', 'Elimina', true, 'worried'))) return viewReceipt(id);
      await DB.del('receipts', r.id); S.receipts = S.receipts.filter(x => x.id !== r.id); render();
    };
  });
}

function openReceipt(r, isNewFromLegacy = false) {
  const x = r ? { ...r } : { id: DB.uid(), photo: null, date: ymd(new Date()), title: '', shop: '', amount: null, kind: 'vestiti', returnBy: null, notes: '', by: meId(), createdAt: new Date().toISOString() };
  const isNew = !r || isNewFromLegacy;
  openSheet(`
    <div class="sheet-head"><div><h3>${isNew ? 'Archivia scontrino' : 'Scontrino'}</h3><p class="lead">Per resi, garanzie e cambi.</p></div>${ch('happy', 'note', 90)}</div>
    <label class="photo-pick" ${x.photo ? `data-photo="${esc(x.photo)}"` : ''}><div class="pp-inner">${x.photo ? `<img src="${esc(x.photo)}" alt="">` : `<div class="pp">${icon('camera', 'style="width:30px;height:30px"')}<span>Foto dello scontrino</span></div>`}</div><input type="file" accept="image/*" aria-label="Foto dello scontrino" id="rc-file"></label>
    <label class="f"><span>Cosa hai comprato</span><input id="rc-title" value="${esc(x.title || '')}" placeholder="es. Giacca Zara, cuffie, spesa Esselunga"></label>
    <div class="two"><label class="f"><span>Negozio</span><input id="rc-shop2" value="${esc(x.shop || '')}" placeholder="es. Amazon"></label>
      <label class="f"><span>Importo €</span><input id="rc-amount" inputmode="decimal" value="${x.amount != null ? String(Number(x.amount).toFixed(2)).replace('.', ',') : ''}"></label></div>
    <span class="f"><span>Tipo</span></span>
    <div class="chips" id="rc-kind">${RC_KINDS.map(([k, l]) => `<button type="button" class="chip ${x.kind === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="two"><label class="f"><span>Data acquisto</span><input id="rc-date" type="date" value="${(x.date || ymd(new Date())).slice(0, 10)}"></label>
      <label class="f"><span>Reso entro il</span><input id="rc-ret" type="date" value="${x.returnBy || ''}"></label></div>
    <div class="chips" style="margin-top:-8px">${[14, 30].map(d => `<button type="button" class="chip" data-ret="${d}">${d} giorni</button>`).join('')}<button type="button" class="chip" data-ret="0">Nessun reso</button></div>
    <label class="f"><span>Note</span><input id="rc-notes" value="${esc(x.notes || '')}" placeholder="es. taglia M, codice ordine"></label>
    <div class="actions"><button class="btn line" id="rc-cancel2">Annulla</button><button class="btn dark" id="rc-save2">Salva</button></div>`, sh => {
    const pick = sh.querySelector('.photo-pick');
    sh.querySelector('#rc-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const d = await receiptPhoto(f); pick.dataset.photo = d; pick.querySelector('.pp-inner').innerHTML = `<img src="${d}" alt="">`; });
    sh.querySelectorAll('#rc-kind [data-k]').forEach(b => b.onclick = () => sh.querySelectorAll('#rc-kind [data-k]').forEach(c => c.classList.toggle('on', c === b)));
    sh.querySelectorAll('[data-ret]').forEach(b => b.onclick = () => { const d = Number(b.dataset.ret); sh.querySelector('#rc-ret').value = d ? ymd(addDays(fromYmd(sh.querySelector('#rc-date').value || ymd(new Date())), d)) : ''; });
    sh.querySelector('#rc-cancel2').onclick = closeSheet;
    sh.querySelector('#rc-save2').onclick = async () => {
      x.photo = pick.dataset.photo || x.photo;
      if (!x.photo) return toast('Scatta la foto dello scontrino', 'thinking');
      x.title = sh.querySelector('#rc-title').value.trim(); x.shop = sh.querySelector('#rc-shop2').value.trim();
      x.amount = parsePrice(sh.querySelector('#rc-amount').value); x.kind = (sh.querySelector('#rc-kind .on') || {}).dataset?.k || 'altro';
      x.date = sh.querySelector('#rc-date').value || ymd(new Date()); x.returnBy = sh.querySelector('#rc-ret').value || null; x.notes = sh.querySelector('#rc-notes').value.trim();
      delete x.legacy;
      await DB.put('receipts', x); S.receipts = [...(S.receipts || []).filter(y => y.id !== x.id), x];
      closeSheet(); render(); toast('Scontrino archiviato', 'happy');
    };
  });
}

// scontrino letto con la fotocamera nelle spese: finisce anche in archivio
async function archiveFromExpense(exp) {
  if (!exp || !exp.photo) return;
  const r = { id: DB.uid(), photo: exp.photo, date: exp.date, title: exp.title, shop: '', amount: exp.amount, kind: exp.category === 'spesa' ? 'cibo' : 'altro', returnBy: null, notes: '', expenseId: exp.id, by: meId(), createdAt: new Date().toISOString() };
  await DB.put('receipts', r); S.receipts = [...(S.receipts || []), r];
}
