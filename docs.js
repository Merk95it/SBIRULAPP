// Documenti: cartelle (Bollette e utenze, Extra, ...) con PDF e foto, salvati sul telefono.
// Store 'docs': { id, folder, title, name, type, data (Blob), size, date, tag, amount, notes, expenseId, by, createdAt }
// Cartelle in settings 'docfolders': { id, list: [{ id, name, tint }] }
'use strict';

Object.assign(ICONS, {
  folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  file: '<path d="M7 3.5h6.5L18 8v11.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M13.5 3.5V8H18"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>'
});

const DOC_TINTS = ['azzurro', 'arancio', 'viola', 'blu', 'rosso'];
const DOC_DEFAULT = [{ id: 'utenze', name: 'Bollette e utenze', tint: 'azzurro' }, { id: 'extra', name: 'Extra', tint: 'arancio' }];
const UT_TAGS = [['luce', 'Luce'], ['gas', 'Gas'], ['acqua', 'Acqua'], ['internet', 'Internet'], ['rifiuti', 'Rifiuti'], ['condominio', 'Condominio'], ['altro', 'Altro']];
const docFolders = () => ((S.settings && S.settings.docfolders) || { list: DOC_DEFAULT }).list;
const docFolder = id => docFolders().find(f => f.id === id) || { id, name: 'Senza cartella', tint: 'blu' };
const docsIn = id => (S.docs || []).filter(d => d.folder === id).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
const isPdf = d => /pdf/i.test(d.type || '') || /\.pdf$/i.test(d.name || '');
const isImg = d => /^image\//i.test(d.type || '');
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const fmtDocDate = (s, long) => s ? fromYmd(s.slice(0, 10)).toLocaleDateString('it-IT', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: '2-digit' }) : '';

// scadenza di una bolletta: 'late' passata, 'soon' entro 7 giorni, '' lontana o pagata
function docDue(d) {
  if (!d || !d.due || d.paid) return null;
  const today = ymd(new Date()); const days = Math.round((fromYmd(d.due) - fromYmd(today)) / 86400000);
  const st = days < 0 ? 'late' : days <= 7 ? 'soon' : '';
  const text = days < 0 ? `scaduta il ${fmtDocDate(d.due)}` : days === 0 ? 'scade oggi' : days === 1 ? 'scade domani' : `scade il ${fmtDocDate(d.due)}`;
  return { st, text, days };
}
const dueDocs = () => (S.docs || []).filter(d => { const x = docDue(d); return x && x.st; }).sort((a, b) => a.due.localeCompare(b.due));

// un URL per file, riusato tra un render e l'altro
const DOC_URLS = new Map();
function docUrl(d) {
  if (!d || !d.data) return '';
  const k = d.id + '|' + (d.size || 0);
  if (!DOC_URLS.has(k)) DOC_URLS.set(k, URL.createObjectURL(d.data));
  return DOC_URLS.get(k);
}

async function loadDocs() {
  S.docs = await DB.all('docs');
  if (!S.settings.docfolders) {
    const cfg = { id: 'docfolders', list: DOC_DEFAULT };
    await DB.put('settings', cfg); S.settings.docfolders = cfg;
  }
}
async function saveFolders(list) {
  const cfg = { id: 'docfolders', list };
  await DB.put('settings', cfg); S.settings.docfolders = cfg;
}

// ---------- Sezione nella pagina Spese ----------
function docsHTML() {
  const fs = docFolders(); const all = S.docs || [];
  const last = all.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
  return `<h2 class="sec rowsec"><span>Documenti</span><button class="btn sm line" id="docUp">${icon('upload')} Carica</button></h2>
    <div class="dfolders">${fs.map(f => { const n = docsIn(f.id).length;
      return `<button class="dfold t-${f.tint}" data-fold="${f.id}">${icon('folder', 'class="dfi"')}<b>${esc(f.name)}</b><small>${n ? plural(n, 'file', 'file') : 'vuota'}</small></button>`; }).join('')}
      <button class="dfold new" id="docNewF">${icon('plus', 'class="dfi"')}<b>Nuova cartella</b><small>es. Casa, Auto</small></button></div>
    ${dueDocs().length ? `<div class="card ddue">${dueDocs().slice(0, 4).map(d => { const x = docDue(d); return `<button class="drow" data-doc="${d.id}"><span class="dduei ${x.st}">${icon('clock')}</span><span class="dtx"><b>${esc(d.title || d.name)}</b><span class="vmeta"><span class="ddtxt ${x.st}">${esc(x.text)}</span>${d.amount ? ' · ' + eur(d.amount) : ''}</span></span></button>`; }).join('')}</div>` : ''}
    ${last ? `<p class="vmeta" style="margin:-2px 4px 12px">Ultimo caricato: ${esc(last.title || last.name)} in ${esc(docFolder(last.folder).name)}</p>` : ''}`;
}
function bindDocs() {
  const up = $('#docUp'); if (!up) return;
  up.onclick = () => pickDocs(docFolders()[0].id);
  view.querySelectorAll('[data-fold]').forEach(b => b.onclick = () => openFolder(b.dataset.fold));
  view.querySelectorAll('.ddue [data-doc]').forEach(b => b.onclick = () => viewDoc(b.dataset.doc));
  $('#docNewF').onclick = () => editFolder(null);
}

// ---------- Cartella ----------
function docRow(d) {
  const thumb = isImg(d) ? `<img src="${docUrl(d)}" alt="">` : `<span class="dext">${isPdf(d) ? 'PDF' : esc(((d.name || '').split('.').pop() || 'FILE').slice(0, 4).toUpperCase())}</span>`;
  const tag = d.tag ? (UT_TAGS.find(t => t[0] === d.tag) || [0, ''])[1] : '';
  const due = docDue(d);
  return `<button class="drow" data-doc="${d.id}"><span class="dth ${isImg(d) ? 'img' : ''}">${thumb}</span>
    <span class="dtx"><b>${esc(d.title || d.name)}</b><span class="vmeta">${[tag, fmtDocDate(d.date), d.amount ? eur(d.amount) : '', fmtSize(d.size || 0)].filter(Boolean).map(esc).join(' · ')}${due ? ` · <span class="ddtxt ${due.st}">${esc(due.text)}</span>` : d.due && d.paid ? ' · pagata' : ''}</span></span>
    ${d.expenseId ? '<span class="dpaid">in spese</span>' : ''}</button>`;
}
function openFolder(fid, tagF = 'all') {
  const f = docFolder(fid); const fs = docFolders();
  const list = docsIn(fid); const isUt = fid === 'utenze';
  const tags = isUt ? UT_TAGS.filter(([k]) => list.some(d => d.tag === k)) : [];
  const shown = tagF === 'all' ? list : list.filter(d => d.tag === tagF);
  const years = {};
  shown.forEach(d => { const y = (d.date || '').slice(0, 4) || '—'; (years[y] = years[y] || []).push(d); });
  openSheet(`
    <div class="sheet-head"><div><h3>${esc(f.name)}</h3><p class="lead">${list.length ? plural(list.length, 'file', 'file') + ' su questo telefono' : 'PDF e foto, sempre a portata di mano.'}</p></div>${ch(list.length ? 'happy' : 'thinking', 'note', 84)}</div>
    <div class="pills" style="margin-bottom:10px">${fs.map(x => `<button class="pill ${x.id === fid ? 'active' : ''}" data-fsw="${x.id}">${esc(x.name)}</button>`).join('')}</div>
    ${tags.length > 1 ? `<div class="chips" style="margin-bottom:10px"><button class="chip ${tagF === 'all' ? 'on' : ''}" data-tf="all">Tutte</button>${tags.map(([k, l]) => `<button class="chip ${tagF === k ? 'on' : ''}" data-tf="${k}">${l}</button>`).join('')}</div>` : ''}
    <button class="btn dark block" id="fd-up">${icon('upload')} Carica PDF o foto</button>
    ${shown.length ? Object.keys(years).sort().reverse().map(y => `<h4 class="dyear">${y}</h4><div class="card dlist">${years[y].map(docRow).join('')}</div>`).join('')
      : `<div class="card" style="margin-top:12px"><p style="margin:0">${isUt ? 'Caricate qui bollette di luce, gas, acqua e internet: le ritrovate per anno e potete segnarle anche come spesa da dividere.' : 'Contratti, garanzie, ricevute: tutto quello che volete tenere insieme.'}</p></div>`}
    <div class="actions" style="margin-top:14px"><button class="btn line" id="fd-edit">Rinomina</button><button class="btn line" id="fd-close">Chiudi</button></div>`, sh => {
    sh.querySelectorAll('[data-fsw]').forEach(b => b.onclick = () => openFolder(b.dataset.fsw));
    sh.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => openFolder(fid, b.dataset.tf));
    sh.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => viewDoc(b.dataset.doc));
    sh.querySelector('#fd-up').onclick = () => pickDocs(fid);
    sh.querySelector('#fd-edit').onclick = () => editFolder(f);
    sh.querySelector('#fd-close').onclick = closeSheet;
  });
}

function editFolder(f) {
  const isNew = !f; const x = f ? { ...f } : { id: DB.uid(), name: '', tint: DOC_TINTS[docFolders().length % DOC_TINTS.length] };
  const n = f ? docsIn(f.id).length : 0;
  openSheet(`
    <h3>${isNew ? 'Nuova cartella' : 'Cartella'}</h3>
    <label class="f"><span>Nome</span><input id="nf-name" value="${esc(x.name)}" placeholder="es. Casa, Auto, Salute"></label>
    <span class="f"><span>Colore</span></span>
    <div class="chips" id="nf-tint">${DOC_TINTS.map(t => `<button type="button" class="chip dtint t-${t} ${x.tint === t ? 'on' : ''}" data-t="${t}" aria-label="${t}"></button>`).join('')}</div>
    <div class="actions">${!isNew && docFolders().length > 1 ? '<button class="btn danger" id="nf-del">Elimina</button>' : ''}<button class="btn line" id="nf-cancel">Annulla</button><button class="btn dark" id="nf-save">Salva</button></div>`, sh => {
    sh.querySelectorAll('#nf-tint [data-t]').forEach(b => b.onclick = () => sh.querySelectorAll('#nf-tint [data-t]').forEach(c => c.classList.toggle('on', c === b)));
    sh.querySelector('#nf-cancel').onclick = () => (isNew ? closeSheet() : openFolder(x.id));
    sh.querySelector('#nf-save').onclick = async () => {
      x.name = sh.querySelector('#nf-name').value.trim(); if (!x.name) return toast('Dai un nome alla cartella', 'thinking');
      x.tint = (sh.querySelector('#nf-tint .on') || {}).dataset?.t || x.tint;
      await saveFolders(isNew ? [...docFolders(), x] : docFolders().map(y => (y.id === x.id ? x : y)));
      render(); openFolder(x.id);
    };
    const del = sh.querySelector('#nf-del');
    if (del) del.onclick = async () => {
      const rest = docFolders().filter(y => y.id !== x.id);
      if (!(await ask(n ? `Eliminare ${x.name}? I suoi ${plural(n, 'file', 'file')} passano in ${rest[0].name}.` : `Eliminare la cartella ${x.name}?`, 'Elimina', true, 'worried'))) return editFolder(f);
      for (const d of docsIn(x.id)) { d.folder = rest[0].id; await DB.put('docs', d); }
      await saveFolders(rest); closeSheet(); render(); toast('Cartella eliminata', 'sleepy');
    };
  });
}

// ---------- Caricare ----------
function pickDocs(fid) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.multiple = true; inp.accept = 'application/pdf,image/*,.pdf,.heic';
  inp.style.display = 'none'; document.body.append(inp);
  inp.onchange = () => { const files = [...inp.files]; inp.remove(); if (files.length) openUpload(files, fid); };
  inp.click();
}

function openUpload(files, fid) {
  const big = files.filter(f => f.size > 25 * 1048576);
  if (big.length) toast(`${big[0].name} supera 25 MB: meglio una versione più leggera`, 'worried');
  files = files.filter(f => f.size <= 25 * 1048576); if (!files.length) return;
  const one = files.length === 1; const ps = S.profiles || [];
  const base = n => n.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  openSheet(`
    <div class="sheet-head"><div><h3>${one ? 'Carica documento' : `Carica ${files.length} file`}</h3><p class="lead">${files.map(f => esc(f.name)).join(', ')}</p></div>${ch('excited', 'note', 84)}</div>
    <span class="f"><span>Cartella</span></span>
    <div class="chips" id="up-fold">${docFolders().map(f => `<button type="button" class="chip ${f.id === fid ? 'on' : ''}" data-f="${f.id}">${esc(f.name)}</button>`).join('')}</div>
    <div id="up-tagw"><span class="f"><span>Utenza</span></span>
    <div class="chips" id="up-tag">${UT_TAGS.map(([k, l]) => `<button type="button" class="chip" data-k="${k}">${l}</button>`).join('')}</div></div>
    ${one ? `<label class="f"><span>Nome</span><input id="up-title" value="${esc(base(files[0].name))}"></label>` : ''}
    <div class="two"><label class="f"><span>Data</span><input id="up-date" type="date" value="${ymd(new Date())}"></label>
      ${one ? `<label class="f"><span>Importo €</span><input id="up-amount" inputmode="decimal" placeholder="facoltativo"></label>` : ''}</div>
    <div id="up-duew"><label class="f"><span>Scadenza di pagamento</span><input id="up-due" type="date"></label>
      <p class="vmeta" style="margin:-6px 6px 12px">Facoltativa: la bolletta compare tra quelle in scadenza una settimana prima.</p></div>
    ${one ? `<div id="up-expw" hidden><label class="toggle"><span><b>Aggiungi anche alle spese</b><span class="vmeta">${ps.length > 1 ? 'Entra nel conto di chi deve a chi' : 'Entra nel totale del mese'}</span></span><input type="checkbox" id="up-exp"><i></i></label>
      <div id="up-expd" hidden>${payerSeg('up-paid', meId())}${splitSeg('up-split', 'half')}</div></div>
    <label class="f"><span>Note</span><input id="up-notes" placeholder="es. periodo gen-feb, scade il 20"></label>` : ''}
    <div class="actions"><button class="btn line" id="up-cancel">Annulla</button><button class="btn dark" id="up-save">Salva</button></div>`, sh => {
    const fold = sh.querySelector('#up-fold'); const tagw = sh.querySelector('#up-tagw');
    const syncTag = () => { tagw.hidden = (fold.querySelector('.on') || {}).dataset?.f !== 'utenze'; sh.querySelector('#up-duew').hidden = tagw.hidden; };
    fold.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fold.querySelectorAll('[data-f]').forEach(c => c.classList.toggle('on', c === b)); syncTag(); });
    sh.querySelectorAll('#up-tag [data-k]').forEach(b => b.onclick = () => sh.querySelectorAll('#up-tag [data-k]').forEach(c => c.classList.toggle('on', c === b && !c.classList.contains('on'))));
    syncTag();
    if (one) {
      const amt = sh.querySelector('#up-amount'); const ew = sh.querySelector('#up-expw'); const ex = sh.querySelector('#up-exp');
      amt.oninput = () => { ew.hidden = parsePrice(amt.value) == null; };
      ex.onchange = () => { sh.querySelector('#up-expd').hidden = !ex.checked; };
      segBind(sh.querySelector('#up-paid')); segBind(sh.querySelector('#up-split'));
    }
    sh.querySelector('#up-cancel').onclick = () => openFolder((fold.querySelector('.on') || {}).dataset?.f || fid);
    sh.querySelector('#up-save').onclick = async () => {
      const folder = (fold.querySelector('.on') || {}).dataset?.f || docFolders()[0].id;
      const tag = folder === 'utenze' ? ((sh.querySelector('#up-tag .on') || {}).dataset?.k || null) : null;
      const date = sh.querySelector('#up-date').value || ymd(new Date());
      const due = folder === 'utenze' ? (sh.querySelector('#up-due').value || null) : null;
      const saved = [];
      try {
        for (const f of files) {
          const data = new Blob([await f.arrayBuffer()], { type: f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : 'application/octet-stream') });
          const d = { id: DB.uid(), folder, title: one ? (sh.querySelector('#up-title').value.trim() || base(f.name)) : base(f.name), name: f.name, type: data.type, data, size: f.size, date, tag, due,
            amount: one ? parsePrice(sh.querySelector('#up-amount').value) : null, notes: one ? sh.querySelector('#up-notes').value.trim() : '', by: meId(), createdAt: new Date().toISOString() };
          if (one && d.amount && sh.querySelector('#up-exp').checked) {
            const tl = tag ? (UT_TAGS.find(t => t[0] === tag) || [0, ''])[1] : '';
            const e = await addExpense({ title: tl ? `Bolletta ${tl.toLowerCase()}` : d.title, amount: d.amount, date, category: folder === 'utenze' ? 'casa' : 'altro',
              paidBy: segValue(sh.querySelector('#up-paid')), split: segValue(sh.querySelector('#up-split')), source: 'doc', docId: d.id });
            d.expenseId = e.id;
          }
          await DB.put('docs', d); saved.push(d);
        }
      } catch (e) { toast('Spazio pieno o file non leggibile', 'worried'); }
      if (!saved.length) return;
      S.docs = [...(S.docs || []), ...saved];
      render(); openFolder(folder);
      toast(saved.some(d => d.expenseId) ? 'Salvato e aggiunto alle spese' : saved.length > 1 ? `${saved.length} file salvati` : 'Documento salvato', 'happy');
    };
  });
}

// ---------- Vedere, aprire, salvare ----------
async function shareDoc(d) {
  try {
    const ext = isPdf(d) ? 'pdf' : ((d.name || '').split('.').pop() || 'jpg');
    const name = /\.[a-z0-9]{2,4}$/i.test(d.name || '') ? d.name : `${(d.title || 'documento').replace(/[^\w\- ]+/g, '').slice(0, 40)}.${ext}`;
    const file = new File([d.data], name, { type: d.type || 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: d.title || name }); return; }
    const a = document.createElement('a'); a.href = docUrl(d); a.download = name; document.body.append(a); a.click(); a.remove();
  } catch (e) { if (e && e.name !== 'AbortError') toast('Non riesco a salvarlo da qui: apri il file e usa Condividi', 'thinking'); }
}

function viewDoc(id) {
  const d = (S.docs || []).find(x => x.id === id); if (!d) return;
  const f = docFolder(d.folder); const by = person(d.by); const url = docUrl(d);
  const tag = d.tag ? (UT_TAGS.find(t => t[0] === d.tag) || [0, ''])[1] : '';
  openSheet(`
    <h3>${esc(d.title || d.name)}</h3>
    <p class="lead">${[f.name, tag, fmtDocDate(d.date, true), d.amount ? eur(d.amount) : '', by ? 'caricato da ' + by.name : ''].filter(Boolean).map(esc).join(' · ')}</p>
    ${isImg(d) ? `<div class="rcfull"><img src="${url}" alt="${esc(d.title || '')}"></div>`
      : isPdf(d) ? `<div class="dpdf"><iframe src="${url}#view=FitH" title="${esc(d.title || 'PDF')}"></iframe></div>`
      : `<div class="card"><p style="margin:0">${esc(d.name)} · ${fmtSize(d.size || 0)}</p></div>`}
    ${d.notes ? `<p class="vmeta" style="margin:8px 4px">${esc(d.notes)}</p>` : ''}
    ${d.folder === 'utenze' || d.due ? `<div class="card ddview"><label class="f" style="margin:0"><span>Scadenza di pagamento</span><input id="dv-due" type="date" value="${esc(d.due || '')}"></label>
      <label class="toggle"><span><b>Pagata</b><span class="vmeta">${docDue(d) ? esc(docDue(d).text.replace(/^./, c => c.toUpperCase())) : d.paid ? 'Non compare più tra quelle in scadenza' : 'Segnala quando l’avete pagata'}</span></span><input type="checkbox" id="dv-paid" ${d.paid ? 'checked' : ''}><i></i></label></div>` : ''}
    ${d.expenseId ? `<p class="vmeta" style="margin:8px 4px">Registrato nelle spese${S.expenses.some(e => e.id === d.expenseId) ? '' : ' (spesa poi eliminata)'}.</p>` : ''}
    <div class="actions" style="margin-top:10px"><a class="btn line" href="${url}" target="_blank" rel="noopener" id="dv-open">Apri</a><button class="btn dark" id="dv-save">${icon('download')} Salva o invia</button></div>
    <span class="f"><span>Sposta in</span></span>
    <div class="chips" id="dv-move">${docFolders().map(x => `<button type="button" class="chip ${x.id === d.folder ? 'on' : ''}" data-f="${x.id}">${esc(x.name)}</button>`).join('')}</div>
    <label class="f"><span>Nome</span><input id="dv-title" value="${esc(d.title || '')}"></label>
    <div class="actions"><button class="btn danger" id="dv-del">Elimina</button><button class="btn line" id="dv-back">Indietro</button></div>`, sh => {
    sh.querySelector('#dv-save').onclick = () => shareDoc(d);
    const dueIn = sh.querySelector('#dv-due'); const paidIn = sh.querySelector('#dv-paid');
    if (dueIn) dueIn.onchange = async () => { d.due = dueIn.value || null; await DB.put('docs', d); render(); viewDoc(id); };
    if (paidIn) paidIn.onchange = async () => { d.paid = paidIn.checked; await DB.put('docs', d); render(); viewDoc(id); toast(d.paid ? 'Bolletta pagata' : 'Bolletta da pagare', 'happy'); };
    const keep = async () => {
      const t = sh.querySelector('#dv-title').value.trim(); const mv = (sh.querySelector('#dv-move .on') || {}).dataset?.f || d.folder;
      if ((t && t !== d.title) || mv !== d.folder) { d.title = t || d.title; d.folder = mv; await DB.put('docs', d); render(); }
    };
    sh.querySelectorAll('#dv-move [data-f]').forEach(b => b.onclick = () => sh.querySelectorAll('#dv-move [data-f]').forEach(c => c.classList.toggle('on', c === b)));
    sh.querySelector('#dv-back').onclick = async () => { await keep(); openFolder(d.folder); };
    sh.querySelector('#dv-del').onclick = async () => {
      if (!(await ask(`Eliminare ${d.title || d.name} da questo telefono?${d.expenseId ? ' La spesa collegata resta.' : ''}`, 'Elimina', true, 'worried'))) return viewDoc(id);
      await DB.del('docs', d.id); S.docs = S.docs.filter(x => x.id !== d.id); render(); openFolder(d.folder); toast('Documento eliminato', 'sleepy');
    };
  });
}

// ---------- Backup: i file viaggiano nel JSON come testo base64 ----------
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
async function docsForBackup(rows) {
  const out = [];
  for (const d of rows) out.push(d.data instanceof Blob ? { ...d, data: await blobToDataUrl(d.data), dataUrl: true } : d);
  return out;
}
async function docsFromBackup(rows) {
  const out = [];
  for (const d of rows || []) {
    if (d.dataUrl && typeof d.data === 'string') {
      const bin = atob(d.data.slice(d.data.indexOf(',') + 1)); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const x = { ...d, data: new Blob([u8], { type: d.type || 'application/octet-stream' }) }; delete x.dataUrl; out.push(x);
    }
    else out.push(d);
  }
  return out;
}
