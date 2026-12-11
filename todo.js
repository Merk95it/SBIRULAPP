// Cose da fare: lista personale e lista di coppia / famiglia, con foto, note e data.
// Store 'todos': { id, text, notes, photo, scope: 'personal'|'shared', owner, due, time, dateKind: 'entro'|'il', done, doneBy, doneAt, createdAt }
const sharedLabel = () => (S.profiles || []).length > 2 ? 'Famiglia' : 'Di coppia';

const todoVisible = t => t.scope === 'shared' || t.owner === meId();
function todosFor(view) {
  const all = (S.todos || []).filter(todoVisible);
  return view === 'personal' ? all.filter(t => t.scope === 'personal') : view === 'shared' ? all.filter(t => t.scope === 'shared') : all;
}
function todoDue(t) {
  if (!t.due) return null;
  const today = ymd(new Date()); const tom = ymd(addDays(new Date(), 1));
  const d = t.due === today ? 'oggi' : t.due === tom ? 'domani' : fromYmd(t.due).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  return { late: !t.done && t.due < today, today: t.due === today, text: `${t.dateKind === 'il' ? (t.due === today || t.due === tom ? '' : 'il ') : 'entro '}${d}${t.time ? ' alle ' + t.time : ''}` };
}
const myOpenTodos = () => todosFor('all').filter(t => !t.done);

function todoRow(t) {
  const d = todoDue(t); const by = person(t.owner); const done = person(t.doneBy);
  return `<div class="todo ${t.done ? 'done' : ''} ${d && d.late ? 'late' : ''}" data-td="${t.id}">
    <button class="ncheck ${t.done ? 'on' : ''}" data-tdone="${t.id}" aria-label="${t.done ? 'Rimetti da fare' : 'Segna fatto'}"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></button>
    <div class="nbody"><p>${esc(t.text)}</p>
      <span class="vmeta">${t.scope === 'shared' ? `<i class="tscope">${sharedLabel()}</i>` : '<i class="tscope me">Mia</i>'}${d ? ` <b class="tdue">${esc(d.text)}</b>` : ''}${t.scope === 'shared' && by && !t.done ? ` · da ${esc(by.name)}` : ''}${t.done && done ? ` · fatta da ${esc(done.name)}` : ''}${t.notes ? ' · ' + esc(t.notes) : ''}</span></div>
    ${t.photo ? `<img class="tpic" src="${esc(t.photo)}" alt="">` : ''}
  </div>`;
}

function renderTodo() {
  const v = S.todoView || 'all';
  const list = todosFor(v);
  const open = list.filter(t => !t.done); const today = ymd(new Date());
  const groups = [
    ['In ritardo', open.filter(t => t.due && t.due < today)],
    ['Oggi', open.filter(t => t.due === today)],
    ['Prossimi giorni', open.filter(t => t.due && t.due > today).sort((a, b) => a.due.localeCompare(b.due))],
    ['Senza data', open.filter(t => !t.due)]
  ].filter(g => g[1].length);
  const done = list.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  const late = groups.length && groups[0][0] === 'In ritardo';
  view.innerHTML = `
    <section class="hero blu">
      <div><h1>Cose<br>da fare</h1><p>${open.length ? `${plural(open.length, 'cosa', 'cose')} in sospeso${late ? ', qualcuna in ritardo' : ''}.` : 'Tutto fatto, bravissimi.'}</p></div>
      ${ch(late ? 'worried' : open.length ? 'thinking' : 'excited', 'note', 150)}
    </section>
    <div class="seg" id="tdView" style="grid-template-columns:repeat(3,1fr)">${[['all', 'Tutte'], ['personal', 'Mie'], ['shared', sharedLabel()]].map(([k, l]) => `<button type="button" data-s="${k}" class="${v === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="quickadd"><input class="field-in" id="tdQuick" placeholder="Aggiungi al volo, es. Reso Amazon" enterkeyhint="done"><button class="round dark" id="tdAdd" aria-label="Nuova cosa da fare con foto e data">${icon('plus')}</button></div>
    ${groups.length ? groups.map(([t, l]) => `<div class="sub">${t}</div>${l.map(todoRow).join('')}`).join('') : `<div class="empty" style="padding-top:6px"><span>${v === 'personal' ? 'Le tue cose da fare restano visibili solo a te.' : 'Resi, telefonate, regali: segnate qui quello che non volete dimenticare.'}</span></div>`}
    ${done.length ? `<div class="sub">Fatte</div>${done.slice(0, S.todoAllDone ? 200 : 5).map(todoRow).join('')}${done.length > 5 && !S.todoAllDone ? `<button class="btn line block sm" id="tdMoreDone">Vedi tutte le fatte (${done.length})</button>` : ''}` : ''}`;
  segBind($('#tdView'), k => { S.todoView = k; renderTodo(); if (typeof mountNotes === 'function') mountNotes(); if (typeof ChScene !== 'undefined') ChScene.mount(); });
  const quick = $('#tdQuick');
  const addQuick = async () => { const t = quick.value.trim(); if (!t) return openTodo(null); await saveTodo({ ...newTodo(), text: t }); render(); setTimeout(() => $('#tdQuick') && $('#tdQuick').focus(), 50); };
  quick.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addQuick(); } };
  $('#tdAdd').onclick = () => quick.value.trim() ? addQuick() : openTodo(null);
  view.querySelectorAll('[data-tdone]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleTodo(b.dataset.tdone); });
  view.querySelectorAll('[data-td]').forEach(b => b.onclick = () => openTodo((S.todos || []).find(t => t.id === b.dataset.td)));
  const md = $('#tdMoreDone'); if (md) md.onclick = () => { S.todoAllDone = true; render(); };
}

function newTodo() {
  const v = S.todoView || 'all';
  return { id: DB.uid(), text: '', notes: '', photo: null, scope: v === 'personal' || (S.profiles || []).length < 2 ? 'personal' : 'shared', owner: meId(), due: null, time: null, dateKind: 'entro', done: false, createdAt: new Date().toISOString() };
}
async function saveTodo(t) { await DB.put('todos', t); S.todos = [...(S.todos || []).filter(x => x.id !== t.id), t]; }

async function toggleTodo(id) {
  const t = (S.todos || []).find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.doneBy = t.done ? meId() : null; t.doneAt = t.done ? new Date().toISOString() : null;
  await saveTodo(t); render();
  if (t.done) {
    toast('Fatto', 'excited');
    const actor = person(meId());
    if (t.scope === 'shared' && actor && typeof Chat !== 'undefined') Chat.event(`${actor.name} ha fatto: ${t.text}`);
  }
}

function openTodo(t) {
  const isNew = !t; const x = t ? { ...t } : newTodo();
  const ps = S.profiles || [];
  const today = ymd(new Date()); const tom = ymd(addDays(new Date(), 1));
  const when = !x.due ? 'none' : x.due === today ? 'oggi' : x.due === tom ? 'domani' : 'data';
  openSheet(`
    <div class="sheet-head"><div><h3>${isNew ? 'Nuova cosa da fare' : 'Cosa da fare'}</h3><p class="lead">${x.scope === 'shared' ? `La vedono tutti in casa${isNew ? '' : person(x.owner) ? ', aggiunta da ' + esc(person(x.owner).name) : ''}.` : 'La vedi solo tu.'}</p></div>${ch('wink', 'note', 90)}</div>
    <label class="f"><span>Cosa</span><input id="t-text" value="${esc(x.text)}" placeholder="es. Fare il reso Amazon delle scarpe"></label>
    <div ${ps.length < 2 ? 'hidden' : ''}><span class="f"><span>Per chi</span></span>
    <div class="seg" id="t-scope" style="grid-template-columns:1fr 1fr"><button type="button" data-s="personal" class="${x.scope === 'personal' ? 'on' : ''}">Solo per me</button><button type="button" data-s="shared" class="${x.scope === 'shared' ? 'on' : ''}">${ps.length > 2 ? 'Per la famiglia' : 'Per la coppia'}</button></div></div>
    <span class="f"><span>Data</span></span>
    <div class="seg ppl" id="t-when">${[['none', 'Nessuna'], ['oggi', 'Oggi'], ['domani', 'Domani'], ['data', 'Scegli']].map(([k, l]) => `<button type="button" data-s="${k}" class="${when === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="t-datebox" ${when === 'none' ? 'hidden' : ''}>
      <div class="seg" id="t-kind" style="grid-template-columns:1fr 1fr"><button type="button" data-s="entro" class="${x.dateKind !== 'il' ? 'on' : ''}">Scadenza: entro il</button><button type="button" data-s="il" class="${x.dateKind === 'il' ? 'on' : ''}">Attività: il giorno</button></div>
      <div class="two"><label class="f" id="t-datef" ${when === 'data' ? '' : 'hidden'}><span>Giorno</span><input id="t-date" type="date" value="${x.due || tom}"></label>
        <label class="f"><span>Ora (facoltativa)</span><input id="t-time" type="time" value="${x.time || ''}"></label></div>
    </div>
    <label class="f"><span>Messaggio o dettagli</span><textarea id="t-notes" rows="2" placeholder="es. codice reso, indirizzo, chi chiamare">${esc(x.notes || '')}</textarea></label>
    ${photoPickerHTML(x.photo, 'Foto (facoltativa), es. l’etichetta del pacco')}
    <div class="actions"><button class="btn line" id="t-cancel">Annulla</button><button class="btn dark" id="t-save">${isNew ? 'Aggiungi' : 'Salva'}</button></div>
    ${isNew ? '' : `<div class="actions" style="margin-top:10px"><button class="btn danger" id="t-del">Elimina</button>${x.photo ? `<button class="btn line" id="t-dl">${icon('download')} Salva foto</button>` : ''}</div>`}`, sh => {
    segBind(sh.querySelector('#t-scope')); segBind(sh.querySelector('#t-kind'));
    segBind(sh.querySelector('#t-when'), w => { sh.querySelector('#t-datebox').hidden = w === 'none'; sh.querySelector('#t-datef').hidden = w !== 'data'; });
    sh.querySelector('#t-cancel').onclick = closeSheet;
    sh.querySelector('#t-save').onclick = async () => {
      x.text = sh.querySelector('#t-text').value.trim();
      if (!x.text) return toast('Scrivi cosa c’è da fare', 'thinking');
      x.scope = segValue(sh.querySelector('#t-scope')); x.dateKind = segValue(sh.querySelector('#t-kind'));
      const w = segValue(sh.querySelector('#t-when'));
      x.due = w === 'none' ? null : w === 'oggi' ? today : w === 'domani' ? tom : (sh.querySelector('#t-date').value || tom);
      x.time = w === 'none' ? null : sh.querySelector('#t-time').value || null;
      x.notes = sh.querySelector('#t-notes').value.trim();
      x.photo = sh.querySelector('.photo-pick').dataset.photo || null;
      await saveTodo(x); closeSheet(); render(); toast(isNew ? 'Aggiunta' : 'Salvata', 'happy');
    };
    const del = sh.querySelector('#t-del');
    if (del) del.onclick = async () => { if (!(await ask(`Eliminare “${x.text}”?`, 'Elimina', true, 'worried'))) return openTodo(t); await DB.del('todos', x.id); S.todos = S.todos.filter(y => y.id !== x.id); render(); };
    const dl = sh.querySelector('#t-dl'); if (dl) dl.onclick = () => saveToPhone({ photo: x.photo, title: x.text, date: x.createdAt });
  });
}

async function firstRunTodos() {
  let flag = null; try { flag = localStorage.getItem('sbirulapp-todos'); } catch (e) { /* ignora */ }
  if (flag || (S.todos || []).length || !S.profiles.length) return;
  const [a, b] = S.profiles; const d = n => ymd(addDays(new Date(), n));
  const ex = [
    { text: 'Reso Amazon delle scarpe', notes: 'Etichetta nella mail, punto di ritiro sotto casa', scope: 'personal', owner: a.id, due: d(3), dateKind: 'entro' },
    { text: 'Prenotare il tagliando della macchina', scope: 'shared', owner: (b || a).id, due: d(7), dateKind: 'entro' },
    { text: 'Regalo per il compleanno della mamma', scope: 'shared', owner: a.id, due: null }
  ];
  for (const t of ex) await DB.put('todos', { id: DB.uid(), notes: '', photo: null, time: null, dateKind: 'entro', done: false, createdAt: new Date().toISOString(), ...t });
  S.todos = await DB.all('todos');
  try { localStorage.setItem('sbirulapp-todos', 'v1'); } catch (e) { /* ignora */ }
}
