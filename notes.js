// Promemoria lasciati tra le persone di casa, in ogni sezione o su un elemento preciso
// (un prodotto, una ricetta, una faccenda). Store 'notes':
// { id, text, section, ref: { type: 'item'|'recipe'|'chore', id } | null, author, to: profileId|'all', due: 'YYYY-MM-DD'|null, time: 'HH:MM'|null, done, doneBy, createdAt }
ICONS.pin = '<path d="M7 3.5h10a1 1 0 0 1 1 1V15l-5 5.5H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M13 20.5V16a1 1 0 0 1 1-1h4M9.5 8.5h5M9.5 12h3"/>';
const NOTE_SECTIONS = { pantry: 'Dispensa', list: 'Lista spesa', recipes: 'Ricette', calendar: 'Calendario', todo: 'Cose da fare', more: 'Spese' };
const REF_SECTION = { item: 'pantry', recipe: 'recipes', chore: 'calendar' };

const openNotes = () => (S.notes || []).filter(n => !n.done);
const notesForRef = (type, id) => openNotes().filter(n => n.ref && n.ref.type === type && n.ref.id === id);
function refName(ref) {
  if (!ref) return '';
  const x = ref.type === 'item' ? S.items.find(i => i.id === ref.id) : ref.type === 'recipe' ? (S.recipes || []).find(r => r.id === ref.id) : (S.chores || []).find(c => c.id === ref.id);
  return x ? x.name : '';
}
function noteDueInfo(n) {
  if (!n.due) return null;
  const today = ymd(new Date()); const tomorrow = ymd(addDays(new Date(), 1));
  const now = new Date(); const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const late = n.due < today || (n.due === today && n.time && n.time < hm);
  const evening = n.time && n.time >= '18:00';
  const label = n.due === today ? (evening ? 'entro stasera' : 'entro oggi') : n.due === tomorrow ? 'entro domani' : n.due < today ? 'scaduto il ' + fromYmd(n.due).getDate() : 'entro ' + fromYmd(n.due).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' });
  return { late, soon: n.due <= tomorrow, text: `${label}${n.time && !late ? ' alle ' + n.time : ''}` };
}
// prima i promemoria per me, poi quelli in scadenza
function sortNotes(list) {
  const my = meId();
  return list.slice().sort((a, b) => ((b.to === my) - (a.to === my)) || (a.due || '9999').localeCompare(b.due || '9999') || b.createdAt.localeCompare(a.createdAt));
}

function noteCard(n, showWhere) {
  const au = person(n.author); const to = n.to === 'all' ? null : person(n.to); const d = noteDueInfo(n);
  const where = [showWhere ? NOTE_SECTIONS[n.section] : '', refName(n.ref)].filter(Boolean).join(' · ');
  return `<div class="note ${d && d.late ? 'late' : d && d.soon ? 'soon' : ''}" data-note="${n.id}">
    <button class="ncheck" data-ndone="${n.id}" aria-label="Segna fatto"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></button>
    <div class="nbody"><p>${esc(n.text)}</p>
      <span class="vmeta">${au ? esc(au.name) : ''}${to ? ` per ${esc(to.name)}` : (S.profiles || []).length > 1 ? ' per tutti' : ''}${where ? ' · ' + esc(where) : ''}${d ? ` · <b class="ndue">${esc(d.text)}</b>` : ''}</span></div>
  </div>`;
}

// striscia sotto il titolo di ogni sezione (in home: tutti i promemoria)
function notesHTML(section, home) {
  const list = sortNotes(section === 'pantry' ? openNotes().filter(n => n.section === 'pantry' || sectionOn(n.section)) : openNotes().filter(n => n.section === section));
  if (home) return `<div class="hgroup"><h3 class="micro rowsec"><span>Lasciati da voi${list.length ? ` <small class="ncount">${list.length}</small>` : ''}</span><button class="round sm" data-nadd="pantry" aria-label="Nuovo promemoria">${icon('plus')}</button></h3>
    ${list.length ? list.slice(0, 4).map(n => noteCard(n, true)).join('') : `<button class="note-add" data-nadd="pantry">${icon('pin')} Lascia un promemoria</button>`}
    ${list.length > 4 ? `<button class="btn line block sm" data-nall="pantry">Vedi tutti (${list.length})</button>` : ''}</div>`;
  if (!list.length) return `<button class="note-add" data-nadd="${section}">${icon('pin')} Lascia un promemoria${section === 'pantry' ? '' : ' in ' + NOTE_SECTIONS[section].toLowerCase()}</button>`;
  return `<div class="notes"><h2 class="sec rowsec"><span>Promemoria <small class="ncount">${list.length}</small></span><button class="round sm" data-nadd="${section}" aria-label="Nuovo promemoria">${icon('plus')}</button></h2>
    ${list.slice(0, 4).map(n => noteCard(n, section === 'pantry')).join('')}
    ${list.length > 4 ? `<button class="btn line block sm" data-nall="${section}">Vedi tutti (${list.length})</button>` : ''}</div>`;
}
function bindNotes(root = view) {
  root.querySelectorAll('[data-nadd]').forEach(b => b.onclick = e => { e.stopPropagation(); openNote(null, { section: b.dataset.nadd }); });
  root.querySelectorAll('[data-ndone]').forEach(b => b.onclick = e => { e.stopPropagation(); doneNote(b.dataset.ndone); });
  root.querySelectorAll('[data-note]').forEach(b => b.onclick = () => openNote((S.notes || []).find(n => n.id === b.dataset.note)));
  root.querySelectorAll('[data-nall]').forEach(b => b.onclick = () => openAllNotes(b.dataset.nall));
}
// inserisce la striscia dopo il riquadro grande della sezione
function mountNotes() {
  if (!view) return;
  const hero = view.querySelector('.hero'); if (!hero) return;
  const slot = S.tab === 'pantry' && view.querySelector('#homeNotes');
  if (slot) slot.innerHTML = `<div class="notes-wrap home">${notesHTML('pantry', true)}</div>`;
  else (S.tab === 'pantry' ? (view.querySelector('.themebar') || hero) : hero).insertAdjacentHTML('afterend', `<div class="notes-wrap">${notesHTML(S.tab)}</div>`);
  bindNotes(view.querySelector('.notes-wrap'));
}

// piccolo segno sulle schede che hanno un promemoria
function noteBadge(type, id) {
  const n = notesForRef(type, id).length;
  return n ? `<span class="nbadge" title="${plural(n, 'promemoria', 'promemoria')}">${icon('pin')}</span>` : '';
}
// testo del promemoria dentro la riga (lista spesa, faccende)
function noteInline(type, id) {
  const l = notesForRef(type, id);
  return l.length ? `<div class="ninline">${icon('pin')}<span>${l.map(n => esc(n.text)).join(' · ')}</span></div>` : '';
}
// pulsante nei fogli di dettaglio
function noteButton(type, id) {
  const l = notesForRef(type, id);
  return `<div class="nsheet">${l.map(n => noteCard(n, false)).join('')}<button class="btn line block" data-nref="${type}:${id}">${icon('pin')} Lascia un promemoria</button></div>`;
}
function bindNoteButton(sh, reopen) {
  bindNotes(sh);
  sh.querySelectorAll('[data-nref]').forEach(b => b.onclick = () => { const [type, id] = b.dataset.nref.split(':'); openNote(null, { ref: { type, id }, section: REF_SECTION[type], back: reopen }); });
}

async function doneNote(id) {
  const n = (S.notes || []).find(x => x.id === id); if (!n) return;
  n.done = true; n.doneBy = meId(); n.doneAt = new Date().toISOString();
  await DB.put('notes', n); render(); if (!$('#sheet').hidden && document.querySelector('#sheet [data-note]')) closeSheet();
  toast('Promemoria fatto', 'excited');
  const me_ = person(meId());
  if (typeof Chat !== 'undefined' && me_) {
    const dest = [n.author, ...(n.to === 'all' ? (S.profiles || []).map(p => p.id) : [n.to])];
    Chat.event(`${me_.name} ha fatto il promemoria: “${n.text}”`, dest);
  }
}

function openNote(n, preset = {}) {
  const ps = S.profiles || [];
  const x = n ? { ...n } : { id: DB.uid(), text: '', section: preset.section || S.tab, ref: preset.ref || null, author: meId(), to: ps.length === 2 ? (ps.find(p => p.id !== meId()) || {}).id : 'all', due: null, time: null, done: false, createdAt: new Date().toISOString() };
  const today = ymd(new Date()); const tomorrow = ymd(addDays(new Date(), 1));
  const when = !x.due ? 'none' : x.due === today && x.time >= '18:00' ? 'sera' : x.due === tomorrow && !x.time ? 'domani' : 'data';
  const ex = x.ref ? '' : x.section === 'calendar' ? 'es. La lavatrice va svuotata entro sera' : x.section === 'recipes' ? 'es. Nella lasagna usa la ricotta vaccina' : x.section === 'list' ? 'es. Prendi la ricotta di pecora, non vaccina' : x.section === 'more' ? 'es. Ricordati di pagare la bolletta' : 'es. Ricotta: cambiamo marca';
  openSheet(`
    <div class="sheet-head"><div><h3>${n ? 'Promemoria' : 'Nuovo promemoria'}</h3><p class="lead">${x.ref ? `Su ${esc(refName(x.ref))}` : `In ${esc(NOTE_SECTIONS[x.section] || 'casa').toLowerCase()}`}${n && person(n.author) ? `, scritto da ${esc(person(n.author).name)}` : ''}</p></div>${ch('wink', 'note', 90)}</div>
    <label class="f"><span>Cosa</span><textarea id="n-text" rows="3" placeholder="${ex || 'es. Prendi quella senza lattosio'}">${esc(x.text)}</textarea></label>
    ${!x.ref ? `<label class="f"><span>Sezione</span><select id="n-sec">${Object.entries(NOTE_SECTIONS).filter(([k]) => k === 'pantry' || k === x.section || sectionOn(k)).map(([k, l]) => `<option value="${k}" ${x.section === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
    <div ${ps.length < 2 ? 'hidden' : ''}><span class="f"><span>Per chi</span></span>
    <div class="seg ppl" id="n-to">${ps.map(p => `<button type="button" data-s="${p.id}" class="${x.to === p.id ? 'on' : ''}">${p.id === meId() ? 'A me' : esc(p.name)}</button>`).join('')}<button type="button" data-s="all" class="${x.to === 'all' || !person(x.to) ? 'on' : ''}">${ps.length > 2 ? 'Tutti' : 'Entrambi'}</button></div></div>
    <span class="f"><span>Scadenza</span></span>
    <div class="seg ppl" id="n-when">${[['none', 'Nessuna'], ['sera', 'Stasera'], ['domani', 'Domani'], ['data', 'Scegli']].map(([k, l]) => `<button type="button" data-s="${k}" class="${when === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="two" id="n-datebox" ${when === 'data' ? '' : 'hidden'}>
      <label class="f"><span>Giorno</span><input id="n-date" type="date" value="${x.due || tomorrow}"></label>
      <label class="f"><span>Entro le</span><input id="n-time" type="time" value="${x.time || ''}"></label>
    </div>
    <div class="actions"><button class="btn line" id="n-cancel">Annulla</button><button class="btn dark" id="n-save">${n ? 'Salva' : 'Lascia'}</button></div>
    ${n ? `<div class="actions" style="margin-top:10px"><button class="btn danger" id="n-del">Elimina</button><button class="btn donebtn" id="n-done">${icon('check')} Fatto</button></div>` : ''}
  `, sh => {
    segBind(sh.querySelector('#n-to'));
    segBind(sh.querySelector('#n-when'), w => { sh.querySelector('#n-datebox').hidden = w !== 'data'; });
    const back = () => preset.back ? preset.back() : closeSheet();
    sh.querySelector('#n-cancel').onclick = back;
    sh.querySelector('#n-save').onclick = async () => {
      x.text = sh.querySelector('#n-text').value.trim();
      if (!x.text) return toast('Scrivi il promemoria', 'thinking');
      const sec = sh.querySelector('#n-sec'); if (sec) x.section = sec.value;
      x.to = segValue(sh.querySelector('#n-to'));
      const w = segValue(sh.querySelector('#n-when'));
      if (w === 'none') { x.due = null; x.time = null; }
      else if (w === 'sera') { x.due = today; x.time = '20:00'; }
      else if (w === 'domani') { x.due = tomorrow; x.time = null; }
      else { x.due = sh.querySelector('#n-date').value || tomorrow; x.time = sh.querySelector('#n-time').value || null; }
      await DB.put('notes', x);
      S.notes = [...(S.notes || []).filter(y => y.id !== x.id), x];
      render(); back(); toast(n ? 'Promemoria aggiornato' : 'Promemoria lasciato', 'happy');
    };
    const del = sh.querySelector('#n-del');
    if (del) del.onclick = async () => { await DB.del('notes', x.id); S.notes = S.notes.filter(y => y.id !== x.id); render(); closeSheet(); };
    const dn = sh.querySelector('#n-done');
    if (dn) dn.onclick = () => { closeSheet(); doneNote(x.id); };
  });
}

function openAllNotes(section) {
  const list = sortNotes(section === 'pantry' ? openNotes() : openNotes().filter(n => n.section === section));
  openSheet(`<div class="sheet-head"><div><h3>Promemoria</h3><p class="lead">${section === 'pantry' ? 'Tutte le sezioni' : NOTE_SECTIONS[section]}</p></div>${ch('thinking', 'note', 90)}</div>
    ${list.map(n => noteCard(n, section === 'pantry')).join('')}
    <button class="btn dark block" id="na-close">Chiudi</button>`, sh => { bindNotes(sh); sh.querySelector('#na-close').onclick = closeSheet; });
}

// esempi al primo avvio
async function firstRunNotes() {
  let flag = null; try { flag = localStorage.getItem('sbirulapp-notes'); } catch (e) { /* ignora */ }
  if (flag || (S.notes || []).length) return;
  const [a, b] = S.profiles; if (!a) return;
  const today = ymd(new Date());
  const lav = (S.chores || []).find(c => /lavatrice/i.test(c.name));
  const ex = [
    { text: 'La lavatrice va svuotata e stesa entro sera', section: 'calendar', ref: lav ? { type: 'chore', id: lav.id } : null, author: (b || a).id, to: a.id, due: today, time: '20:00' },
    { text: 'Per le lasagne prendiamo la ricotta di pecora, non quella vaccina', section: 'list', ref: null, author: a.id, to: b ? b.id : 'all', due: null, time: null }
  ];
  for (const n of ex) { const x = { id: DB.uid(), done: false, createdAt: new Date().toISOString(), ...n }; await DB.put('notes', x); }
  S.notes = await DB.all('notes');
  try { localStorage.setItem('sbirulapp-notes', 'v1'); } catch (e) { /* ignora */ }
}

// tocca Cheddy: fa un saltello
document.addEventListener('click', e => {
  const c = e.target.closest && e.target.closest('.chflat, .chwin, .hero .cheddy, .empty .cheddy, .sheet-head .cheddy');
  if (!c) return;
  c.classList.remove('hop'); void c.getBoundingClientRect(); c.classList.add('hop');
  c.addEventListener('animationend', () => c.classList.remove('hop'), { once: true });
});
