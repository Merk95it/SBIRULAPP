// SBIRULAPP: calendario di coppia e faccende di casa a turno.
'use strict';

const WHO_TINT = ['arancio', 'azzurro', 'rosso', 'blu']; // viola = insieme
const REPEAT = [['none', 'Una volta'], ['weekly', 'Ogni settimana'], ['monthly', 'Ogni mese'], ['yearly', 'Ogni anno']];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const person = id => (S.profiles || []).find(p => p.id === id);
function whoTint(who) {
  if (who === 'both') return 'viola';
  const i = (S.profiles || []).findIndex(p => p.id === who);
  return i < 0 ? 'blu' : WHO_TINT[i % WHO_TINT.length];
}
const bothLabel = () => (S.profiles || []).length > 2 ? 'Tutti' : 'Insieme';
const whoName = who => who === 'both' ? ((S.profiles || []).length === 1 ? S.profiles[0].name : bothLabel()) : (person(who) || { name: '—' }).name;

// eventi del giorno, ripetizioni comprese
function eventsOn(ds) {
  const d = fromYmd(ds);
  return (S.events || []).filter(e => {
    if (e.date === ds) return true;
    if (e.date > ds) return false;
    if (e.repeat === 'weekly') return fromYmd(e.date).getDay() === d.getDay();
    if (e.repeat === 'monthly') return fromYmd(e.date).getDate() === d.getDate();
    if (e.repeat === 'yearly') return sameYearDay(e.date, d);
    return false;
  }).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
}
// stesso giorno e mese (chi è nato il 29 febbraio festeggia il 28 negli anni non bisestili)
function sameYearDay(orig, d) {
  const o = fromYmd(orig); let day = o.getDate();
  if (o.getMonth() === 1 && day === 29 && new Date(d.getFullYear(), 1, 29).getMonth() !== 1) day = 28;
  return o.getMonth() === d.getMonth() && day === d.getDate();
}
const isBday = e => e && e.kind === 'birthday';
const bdayAge = (e, ds) => (isBday(e) && e.year ? fromYmd(ds).getFullYear() - fromYmd(e.date).getFullYear() : 0);
const evTint = e => (isBday(e) ? 'rosso' : whoTint(e.who));
const choresDue = ds => (S.chores || []).filter(c => c.due <= ds);

// ---------- Dati di prova ----------
async function firstRunHome() {
  let flag = null;
  try { flag = localStorage.getItem('sbirulapp-home'); } catch (e) { /* storage non disponibile */ }
  if (flag === 'v1') return;
  const a = (S.profiles[0] || {}).id, b = (S.profiles[1] || {}).id;
  if (!S.events.length && !S.chores.length && a && b) {
    const t = new Date();
    const at = n => ymd(addDays(t, n));
    const ev = [
      { title: 'Palestra', date: at(0), start: '19:00', end: '20:00', who: a, repeat: 'weekly' },
      { title: 'Cena da mamma', date: at(3), start: '20:00', end: '', who: 'both', repeat: 'none' },
      { title: 'Dentista', date: at(5), start: '10:30', end: '11:00', who: b, repeat: 'none' }
    ];
    for (const e of ev) await DB.put('events', { id: DB.uid(), notes: '', ...e });
    const ch_ = [
      { name: 'Lavatrice', every: 3, due: at(0) },
      { name: 'Spazzatura e differenziata', every: 2, due: at(1) },
      { name: 'Pulizia bagno', every: 7, due: at(2) }
    ];
    for (const [i, c] of ch_.entries()) await DB.put('chores', { id: DB.uid(), turn: [a, b], next: i % 2, mode: i === 0 ? 'alternate' : 'single', owner: i === 1 ? a : b, ...c });
    await firstRunMoney(a, b);
    await load();
  }
  try { localStorage.setItem('sbirulapp-home', 'v1'); } catch (e) { /* ignora */ }
}

// ---------- Schermata ----------
function renderCalendar() {
  const today = ymd(new Date());
  if (!S.calDay) S.calDay = today;
  const sel = fromYmd(S.calDay);
  const first = new Date(sel.getFullYear(), sel.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const lastRow = cells.slice(35).every(c => c.getMonth() !== sel.getMonth()) ? 35 : 42;
  const evs = eventsOn(S.calDay);
  const meals = MEALS.map(([m, l]) => { const p = S.plan[`${S.calDay}|${m}`]; return { l, r: p && recipeById(p.recipeId) }; }).filter(x => x.r);
  const due = choresDue(S.calDay);
  const todayEvents = eventsOn(today).length;
  const people = S.profiles || [];

  view.innerHTML = `
    <section class="hero viola">
      <div><h1>${people.length === 1 ? 'Il mio' : 'Il nostro'}<br>calendario</h1>
        <p>${todayEvents ? `Oggi ${plural(todayEvents, 'impegno', 'impegni')}` : 'Oggi niente impegni'}${choresDue(today).length ? `, ${plural(choresDue(today).length, 'faccenda', 'faccende')} da fare.` : '.'}</p>
        <div class="stats">${people.length > 1 ? people.map(p => `<span class="stat"><i class="dot" style="background:var(--${whoTint(p.id)}-ink)"></i>${esc(p.name)}</span>`).join('') + `<span class="stat"><i class="dot" style="background:var(--viola-ink)"></i>${bothLabel()}</span>` : ''}</div>
      </div>
      ${ch('love', 'heart', 150)}
    </section>
    <button class="calsearch" id="calSearch">${icon('search')}<span>Cerca nel calendario</span></button>
    <div class="monthbar"><button class="round sm" data-m="-1" aria-label="Mese prima">${icon('chev-l')}</button>
      <b>${MONTHS[sel.getMonth()].replace(/^./, c => c.toUpperCase())} ${sel.getFullYear()}</b>
      <button class="round sm" data-m="1" aria-label="Mese dopo">${icon('chev-r')}</button></div>
    <div class="month">
      ${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(d => `<span class="wd">${d}</span>`).join('')}
      ${cells.slice(0, lastRow).map(c => { const ds = ymd(c); const es = eventsOn(ds); const out = c.getMonth() !== sel.getMonth();
        const dots = [...new Set(es.map(evTint))].slice(0, 3);
        return `<button class="mday ${out ? 'out' : ''} ${ds === S.calDay ? 'active' : ''} ${ds === today ? 'today' : ''}" data-d="${ds}">
          <b>${c.getDate()}</b><span class="mdots">${dots.map(t => `<i style="background:var(--${t}-ink)"></i>`).join('')}</span></button>`; }).join('')}
    </div>
    <h2 class="sec rowsec"><span>${S.calDay === today ? 'Oggi' : sel.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}</span>
      <span class="rowbtns"><button class="btn sm line" id="newBday">${icon('cake')} Compleanno</button><button class="btn sm dark" id="newEvent">${icon('plus')} Evento</button></span></h2>
    ${evs.length ? evs.map(e => `
      <button class="ev t-${evTint(e)} ${e.photo ? 'withpic' : ''} ${isBday(e) ? 'bday' : ''}" data-ev="${e.id}">
        ${e.photo ? `<img class="evpic" src="${esc(e.photo)}" alt="">` : ''}
        ${isBday(e) ? `<span class="evtime evcake">${icon('cake')}</span>` : `<span class="evtime">${e.start ? esc(e.start) : 'Tutto il giorno'}${e.end ? `<small>${esc(e.end)}</small>` : ''}</span>`}
        <span><b>${esc(e.title)}</b><span class="vmeta">${isBday(e) ? (bdayAge(e, S.calDay) > 0 ? `compie ${bdayAge(e, S.calDay)} anni` : 'compleanno') : esc(whoName(e.who))}${!isBday(e) && e.repeat !== 'none' ? ` · ${REPEAT.find(r => r[0] === e.repeat)[1].toLowerCase()}` : ''}${e.notes ? ' · ' + esc(e.notes) : ''}</span></span>
      </button>`).join('') : `<div class="empty" style="padding-top:4px"><span>Nessun impegno in questo giorno.</span></div>`}
    ${meals.length ? `<div class="sub">Si mangia</div>${meals.map(x => `<div class="evline">${esc(x.l)}: <b>${esc(x.r.name)}</b></div>`).join('')}` : ''}
    <h2 class="sec rowsec"><span>Faccende</span><button class="btn sm line" id="newChore">${icon('plus')} Faccenda</button></h2>
    ${(S.chores || []).length ? (S.chores || []).slice().sort((a, b) => a.due.localeCompare(b.due)).map(c => { const who = choreWho(c); const late = c.due < today; const now = c.due === today;
      const todo = late || now;
      const badge = `<i class="cstat"><svg viewBox="0 0 24 24">${todo ? '<path d="M12 6v7M12 17.5v.5"/>' : '<path d="m5 12.5 4.5 4.5L19 7.5"/>'}</svg></i>`;
      return `<div class="chore ${todo ? 'todo' : 'done'}">
        ${(person(who) || {}).photo ? `<div class="shot photo"><img src="${esc(person(who).photo)}" alt="">${badge}</div>` : `<div class="shot"><span class="ini">${esc((person(who) || { name: '?' }).name.charAt(0))}</span>${badge}</div>`}
        <div><b>${esc(c.name)}</b><span class="vmeta">${c.mode === 'single' ? 'Sempre' : 'Tocca a'} ${esc((person(who) || { name: '—' }).name)}${c.mode === 'single' ? '' : ', a turno'} · ${late ? `<span class="late">in ritardo dal ${fromYmd(c.due).getDate()}</span>` : now ? 'oggi' : 'il ' + fromYmd(c.due).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' })} · ogni ${plural(c.every, 'giorno', 'giorni')}</span>${typeof noteInline === 'function' ? noteInline('chore', c.id) : ''}</div>
        <div class="ractions">${todo ? `<button class="btn sm todobtn" data-done="${c.id}">Da fare</button>` : `<button class="btn sm donebtn" data-undo="${c.id}" ${c.undo ? '' : 'disabled'}>${icon('check')} Fatto</button>`}<button class="round sm" data-ce="${c.id}" aria-label="Modifica">${icon('edit')}</button></div>
      </div>`; }).join('') : '<div class="empty" style="padding-top:4px"><span>Aggiungi lavatrice, spazzatura, bagno: l’app fa i turni per voi.</span></div>'}
    ${typeof wasteHTML === 'function' ? wasteHTML() : ''}
    <p class="hint">I promemoria sul telefono arriveranno con la sincronizzazione. Intanto puoi aggiungere un evento al calendario dell’iPhone dalla sua scheda.</p>`;

  view.querySelectorAll('.mday').forEach(b => b.onclick = () => { S.calDay = b.dataset.d; renderCalendar(); });
  view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const d = fromYmd(S.calDay); S.calDay = ymd(new Date(d.getFullYear(), d.getMonth() + Number(b.dataset.m), 1)); renderCalendar(); });
  view.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => openEvent(S.events.find(e => e.id === b.dataset.ev)));
  view.querySelectorAll('[data-done]').forEach(b => b.onclick = () => choreDone(b.dataset.done));
  view.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => choreUndo(b.dataset.undo));
  view.querySelectorAll('[data-ce]').forEach(b => b.onclick = () => openChore(S.chores.find(c => c.id === b.dataset.ce)));
  $('#newEvent').onclick = () => openEvent(null);
  $('#newBday').onclick = () => openBirthday(null);
  $('#calSearch').onclick = () => openCalSearch();
  $('#newChore').onclick = () => openChore(null);
  if (typeof bindWaste === 'function') bindWaste();
}

// ---------- Eventi ----------
function openEvent(e) {
  if (isBday(e)) return openBirthday(e);
  const people = S.profiles || [];
  const ev = e ? { ...e } : { id: DB.uid(), title: '', date: S.calDay, start: '', end: '', who: 'both', repeat: 'none', notes: '' };
  openSheet(`
    <div class="sheet-head"><div><h3>${e ? 'Evento' : 'Nuovo evento'}</h3><p class="lead">Colore di chi partecipa.</p></div>${ch('happy', 'note', 90)}</div>
    ${photoPickerHTML(ev.photo, 'Foto (facoltativa)')}
    <label class="f"><span>Titolo</span><input id="e-title" value="${esc(ev.title)}" placeholder="es. Cena con amici"></label>
    <div class="three">
      <label class="f"><span>Giorno</span><input id="e-date" type="date" value="${ev.date}"></label>
      <label class="f"><span>Dalle</span><input id="e-start" type="time" value="${esc(ev.start)}"></label>
      <label class="f"><span>Alle</span><input id="e-end" type="time" value="${esc(ev.end)}"></label>
    </div>
    <div ${people.length < 2 ? 'hidden' : ''}><span class="f"><span>Chi</span></span>
    <div class="seg ppl" id="e-who">${people.map(p => `<button type="button" data-s="${p.id}" class="${ev.who === p.id ? 'on' : ''}">${esc(p.name)}</button>`).join('')}<button type="button" data-s="both" class="${ev.who === 'both' || !person(ev.who) ? 'on' : ''}">${bothLabel()}</button></div></div>
    <span class="f"><span>Si ripete</span></span>
    <div class="seg" id="e-rep">${REPEAT.map(([k, l]) => `<button type="button" data-s="${k}" class="${ev.repeat === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <label class="f"><span>Note</span><input id="e-notes" value="${esc(ev.notes)}" placeholder="facoltative"></label>
    <div class="actions"><button class="btn line" id="e-cancel">Annulla</button><button class="btn dark" id="e-save">Salva</button></div>
    ${e ? `<div class="actions"><button class="btn line" id="e-ics">${icon('cal')} Nel calendario iPhone</button><button class="btn danger" id="e-del">Elimina</button></div>` : ''}
  `, sh => {
    segBind(sh.querySelector('#e-who')); segBind(sh.querySelector('#e-rep'));
    sh.querySelector('#e-cancel').onclick = closeSheet;
    sh.querySelector('#e-save').onclick = async () => {
      ev.title = sh.querySelector('#e-title').value.trim();
      if (!ev.title) return toast('Scrivi un titolo', 'thinking');
      ev.date = sh.querySelector('#e-date').value || ev.date;
      ev.start = sh.querySelector('#e-start').value; ev.end = sh.querySelector('#e-end').value;
      ev.who = segValue(sh.querySelector('#e-who')); ev.repeat = segValue(sh.querySelector('#e-rep'));
      ev.notes = sh.querySelector('#e-notes').value.trim();
      ev.photo = sh.querySelector('.photo-pick').dataset.photo || ev.photo || null;
      await DB.put('events', ev);
      S.events = [...S.events.filter(x => x.id !== ev.id), ev];
      S.calDay = ev.date; closeSheet(); render(); toast('Evento salvato', 'excited');
    };
    const del = sh.querySelector('#e-del');
    if (del) del.onclick = async () => {
      if (!(await ask(`Eliminare ${ev.title}${ev.repeat !== 'none' ? ' e tutte le sue ripetizioni' : ''}?`, 'Elimina', true, 'worried'))) return openEvent(e);
      await DB.del('events', ev.id); S.events = S.events.filter(x => x.id !== ev.id); render(); toast('Evento eliminato', 'sleepy');
    };
    const ics = sh.querySelector('#e-ics');
    if (ics) ics.onclick = () => shareIcs(ev);
  });
}

function shareIcs(ev) {
  const d = ev.date.replace(/-/g, '');
  const t = s => s ? s.replace(':', '') + '00' : '';
  const rr = ev.repeat === 'weekly' ? 'RRULE:FREQ=WEEKLY\r\n' : ev.repeat === 'monthly' ? 'RRULE:FREQ=MONTHLY\r\n' : ev.repeat === 'yearly' ? 'RRULE:FREQ=YEARLY\r\n' : '';
  const when = ev.start ? `DTSTART:${d}T${t(ev.start)}\r\nDTEND:${d}T${t(ev.end || ev.start)}\r\n` : `DTSTART;VALUE=DATE:${d}\r\n`;
  const txt = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SBIRULAPP//IT\r\nBEGIN:VEVENT\r\nUID:${ev.id}@sbirulapp\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\n${when}${rr}SUMMARY:${ev.title.replace(/[,;]/g, ' ')}\r\nDESCRIPTION:${whoName(ev.who)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  const file = new File([txt], 'evento.ics', { type: 'text/calendar' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = 'evento.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Faccende ----------
async function choreDone(id) {
  const c = S.chores.find(x => x.id === id);
  const who = person(choreWho(c));
  c.undo = { due: c.due, next: c.next || 0 };
  if (c.mode !== 'single') c.next = ((c.next || 0) + 1) % c.turn.length;
  c.due = ymd(addDays(new Date(), c.every));
  await DB.put('chores', c);
  render();
  const actor = person(meId());
  if (typeof Chat !== 'undefined' && actor) Chat.event(`${actor.name} ha fatto: ${c.name}${c.mode !== 'single' && person(choreWho(c)) ? `. Prossima volta tocca a ${person(choreWho(c)).name}` : ''}`);
  toast(c.mode === 'single' ? `${c.name} fatto. Prossima volta tra ${plural(c.every, 'giorno', 'giorni')}` : `${c.name} fatto${who ? ' da ' + who.name : ''}. Ora tocca a ${(person(choreWho(c)) || { name: '' }).name}`, 'excited');
}

// tocco sul verde: torna "da fare" (se l'avete segnata per sbaglio)
async function choreUndo(id) {
  const c = S.chores.find(x => x.id === id);
  if (!c || !c.undo) return;
  if (!(await ask(`${c.name}: rimettere da fare?`, 'Rimetti da fare', false, 'thinking'))) return render();
  c.due = c.undo.due; c.next = c.undo.next; delete c.undo;
  await DB.put('chores', c); render();
}

function openChore(c) {
  const people = S.profiles || [];
  const ch_ = c ? { mode: 'alternate', ...c } : { id: DB.uid(), name: '', every: 7, mode: 'alternate', owner: meId ? meId() : (people[0] || {}).id, turn: people.map(p => p.id), next: 0, due: ymd(new Date()) };
  if (people.length < 2) ch_.mode = 'single';
  const turn = (ch_.turn || []).filter(id => person(id));
  if (!turn.length) people.forEach(p => turn.push(p.id));
  const whoSel = ch_.mode === 'single' ? ch_.owner : turn[(ch_.next || 0) % turn.length];
  openSheet(`
    <div class="sheet-head"><div><h3>${c ? 'Faccenda' : 'Nuova faccenda'}</h3><p class="lead">Sempre la stessa persona oppure a turno.</p></div>${ch('wink', 'none', 90)}</div>
    <label class="f"><span>Cosa</span><input id="c-name" value="${esc(ch_.name)}" placeholder="es. Spazzatura"></label>
    <div class="two">
      <label class="f"><span>Ogni quanti giorni</span><input id="c-every" inputmode="numeric" value="${ch_.every}"></label>
      <label class="f"><span>Prossima volta</span><input id="c-due" type="date" value="${ch_.due}"></label>
    </div>
    <div ${people.length < 2 ? 'hidden' : ''}>
    <span class="f"><span>Chi la fa</span></span>
    <div class="seg" id="c-mode" style="grid-template-columns:1fr 1fr"><button type="button" data-s="single" class="${ch_.mode === 'single' ? 'on' : ''}">Solo una persona</button><button type="button" data-s="alternate" class="${ch_.mode !== 'single' ? 'on' : ''}">A turno</button></div>
    <span class="f"><span id="c-wholabel">${ch_.mode === 'single' ? 'La fa sempre' : 'La prossima volta tocca a'}</span></span>
    <div class="seg ppl" id="c-who">${people.map(p => `<button type="button" data-s="${p.id}" class="${whoSel === p.id ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>
    <div id="c-turnbox" ${ch_.mode === 'single' || people.length < 3 ? 'hidden' : ''}><span class="f"><span>Partecipano ai turni</span></span>
    <div class="chips" id="c-turn">${people.map(p => `<button type="button" class="chip ${turn.includes(p.id) ? 'on' : ''}" data-t="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>
    </div>
    <div class="actions"><button class="btn line" id="c-cancel">Annulla</button><button class="btn dark" id="c-save">Salva</button></div>
    ${c && typeof noteButton === 'function' ? noteButton('chore', c.id) : ''}
    ${c ? '<button class="btn danger block" id="c-del" style="margin-top:10px">Elimina faccenda</button>' : ''}
  `, sh => {
    if (!sh.querySelector('#c-who button.on') && sh.querySelector('#c-who button')) sh.querySelector('#c-who button').classList.add('on');
    segBind(sh.querySelector('#c-mode'), m => { sh.querySelector('#c-wholabel').textContent = m === 'single' ? 'La fa sempre' : 'La prossima volta tocca a'; sh.querySelector('#c-turnbox').hidden = m === 'single' || people.length < 3; });
    sh.querySelectorAll('#c-turn [data-t]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    segBind(sh.querySelector('#c-who'));
    if (c && typeof bindNoteButton === 'function') bindNoteButton(sh, () => openChore(S.chores.find(x => x.id === c.id)));
    sh.querySelector('#c-cancel').onclick = closeSheet;
    sh.querySelector('#c-save').onclick = async () => {
      ch_.name = sh.querySelector('#c-name').value.trim();
      if (!ch_.name) return toast('Scrivi la faccenda', 'thinking');
      ch_.every = Math.max(1, parseInt(sh.querySelector('#c-every').value, 10) || 7);
      ch_.due = sh.querySelector('#c-due').value || ch_.due;
      ch_.mode = segValue(sh.querySelector('#c-mode'));
      const who = segValue(sh.querySelector('#c-who'));
      const picked = [...sh.querySelectorAll('#c-turn .chip.on')].map(b => b.dataset.t);
      ch_.turn = people.length < 3 || !picked.length ? people.map(p => p.id) : picked;
      if (ch_.mode === 'alternate' && !ch_.turn.includes(who)) ch_.turn = people.map(p => p.id).filter(id => id === who || ch_.turn.includes(id));
      if (ch_.mode === 'single') ch_.owner = who; else ch_.next = Math.max(0, ch_.turn.indexOf(who));
      await DB.put('chores', ch_);
      S.chores = [...S.chores.filter(x => x.id !== ch_.id), ch_]; closeSheet(); render(); toast('Faccenda salvata', 'happy');
    };
    const del = sh.querySelector('#c-del');
    if (del) del.onclick = async () => {
      if (!(await ask(`Eliminare ${ch_.name}?`, 'Elimina', true, 'worried'))) return openChore(c);
      await DB.del('chores', ch_.id); S.chores = S.chores.filter(x => x.id !== ch_.id); render();
    };
  });
}

// ---------- Compleanni ----------
// Un compleanno è un evento { kind: 'birthday', name, date (giorno di nascita), year: true se l'anno è vero, repeat: 'yearly' }
Object.assign(ICONS, {
  cake: '<path d="M4.5 20.5v-6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v6.5M3.5 20.5h17"/><path d="M4.5 16c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 1.5-.7 1.5-.7M12 12V8.5M8 12V9.5M16 12V9.5"/><path d="M12 6.2c-.7-.6-.7-1.6 0-2.7.7 1.1.7 2.1 0 2.7z"/>'
});

function openBirthday(e) {
  const thisYear = new Date().getFullYear();
  const b = e ? { ...e } : { id: DB.uid(), kind: 'birthday', name: '', date: S.calDay, year: false, repeat: 'yearly', who: 'both', notes: '' };
  // senza anno teniamo la data nell'anno in corso per il campo del modulo
  const shown = b.year ? b.date : `${thisYear}${b.date.slice(4)}`;
  openSheet(`
    <div class="sheet-head"><div><h3>${e ? 'Compleanno' : 'Nuovo compleanno'}</h3><p class="lead">Torna ogni anno nel calendario e nella home.</p></div>${ch('love', 'heart', 90)}</div>
    ${photoPickerHTML(b.photo, 'Foto (facoltativa)')}
    <label class="f"><span>Di chi</span><input id="b-name" value="${esc(b.name || '')}" placeholder="es. Mamma, Luca"></label>
    <label class="f"><span>Giorno</span><input id="b-date" type="date" value="${shown}"></label>
    <label class="toggle"><span><b>So l’anno di nascita</b><span class="vmeta">Così vedete quanti anni compie</span></span><input type="checkbox" id="b-year" ${b.year ? 'checked' : ''}><i></i></label>
    <label class="f" style="margin-top:12px"><span>Note</span><input id="b-notes" value="${esc(b.notes || '')}" placeholder="es. idea regalo"></label>
    <div class="actions"><button class="btn line" id="b-cancel">Annulla</button><button class="btn dark" id="b-save">Salva</button></div>
    ${e ? `<div class="actions"><button class="btn line" id="b-ics">${icon('cal')} Nel calendario iPhone</button><button class="btn danger" id="b-del">Elimina</button></div>` : ''}
  `, sh => {
    sh.querySelector('#b-cancel').onclick = closeSheet;
    sh.querySelector('#b-save').onclick = async () => {
      b.name = sh.querySelector('#b-name').value.trim();
      if (!b.name) return toast('Scrivi di chi è il compleanno', 'thinking');
      const d = sh.querySelector('#b-date').value || shown;
      b.year = sh.querySelector('#b-year').checked;
      if (b.year && Number(d.slice(0, 4)) >= thisYear) return toast('Metti l’anno di nascita, oppure togli la spunta', 'thinking');
      // senza anno: data nel passato così compare già da quest'anno
      b.date = b.year ? d : `${Math.min(thisYear, 2000)}${d.slice(4)}`;
      b.title = `Compleanno di ${b.name}`; b.repeat = 'yearly'; b.who = 'both'; b.start = ''; b.end = '';
      b.notes = sh.querySelector('#b-notes').value.trim();
      b.photo = sh.querySelector('.photo-pick').dataset.photo || b.photo || null;
      await DB.put('events', b);
      S.events = [...S.events.filter(x => x.id !== b.id), b];
      S.calDay = nextOccurrence(b, ymd(new Date())) || S.calDay; closeSheet(); render(); toast('Compleanno salvato', 'love');
    };
    const del = sh.querySelector('#b-del');
    if (del) del.onclick = async () => {
      if (!(await ask(`Eliminare il compleanno di ${b.name}?`, 'Elimina', true, 'worried'))) return openBirthday(e);
      await DB.del('events', b.id); S.events = S.events.filter(x => x.id !== b.id); render(); toast('Compleanno eliminato', 'sleepy');
    };
    const ics = sh.querySelector('#b-ics');
    if (ics) ics.onclick = () => shareIcs(b);
  });
}

// prossima volta (da 'from' in poi) in cui cade un evento; null se è già passato e non si ripete
function nextOccurrence(e, from) {
  if (!e.repeat || e.repeat === 'none') return e.date >= from ? e.date : null;
  let d = fromYmd(e.date > from ? e.date : from);
  for (let i = 0; i < 370; i++) { const ds = ymd(d); if (eventsOn(ds).some(x => x.id === e.id)) return ds; d = addDays(d, 1); }
  return null;
}

// ---------- Cerca nel calendario ----------
function openCalSearch(q = '') {
  openSheet(`
    <h3>Cerca nel calendario</h3>
    <div class="search-wrap"><input class="field-in" id="cs-q" type="search" placeholder="Evento, compleanno, faccenda, nota" value="${esc(q)}" autocomplete="off"></div>
    <div id="cs-res"></div>`, sh => {
    const inp = sh.querySelector('#cs-q'); const res = sh.querySelector('#cs-res');
    const today = ymd(new Date());
    const dlabel = ds => { const d = fromYmd(ds); return ds === today ? 'Oggi' : d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }); };
    const draw = () => {
      const v = inp.value.trim().toLowerCase();
      if (!v) {
        const soon = (S.events || []).filter(isBday).map(e => ({ e, d: nextOccurrence(e, today) })).filter(x => x.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
        res.innerHTML = soon.length ? `<div class="sub">Prossimi compleanni</div>${soon.map(x => hitHTML(x.e, x.d)).join('')}` : '<p class="vmeta" style="margin:4px 6px">Scrivi una parola: cerca tra eventi, compleanni, note e faccende.</p>';
        return bind();
      }
      const hit = s => (s || '').toLowerCase().includes(v);
      const evs = (S.events || []).filter(e => hit(e.title) || hit(e.notes) || hit(e.name) || (!isBday(e) && hit(whoName(e.who))))
        .map(e => ({ e, d: nextOccurrence(e, today) || e.date, past: !nextOccurrence(e, today) }));
      const next = evs.filter(x => !x.past).sort((a, b) => a.d.localeCompare(b.d));
      const past = evs.filter(x => x.past).sort((a, b) => b.d.localeCompare(a.d));
      const chores = (S.chores || []).filter(c => hit(c.name));
      res.innerHTML = (next.length ? `<div class="sub">In arrivo</div>${next.map(x => hitHTML(x.e, x.d)).join('')}` : '')
        + (chores.length ? `<div class="sub">Faccende</div>${chores.map(c => `<button class="cshit" data-go="${c.due}"><span class="cshd">${esc(dlabel(c.due))}</span><span><b>${esc(c.name)}</b><span class="vmeta">tocca a ${esc((person(choreWho(c)) || { name: '—' }).name)}</span></span></button>`).join('')}` : '')
        + (past.length ? `<div class="sub">Già passati</div>${past.map(x => hitHTML(x.e, x.d)).join('')}` : '')
        || `<div class="empty" style="padding-top:4px">${ch('thinking', 'search', 90)}<b>Niente con “${esc(inp.value.trim())}”</b></div>`;
      bind();
    };
    const hitHTML = (e, ds) => `<button class="cshit t-${evTint(e)}" data-go="${ds}"><span class="cshd">${esc(dlabel(ds))}</span><span><b>${isBday(e) ? icon('cake') + ' ' : ''}${esc(e.title)}</b><span class="vmeta">${isBday(e) ? (bdayAge(e, ds) > 0 ? `compie ${bdayAge(e, ds)} anni` : 'ogni anno') : [e.start, whoName(e.who), e.repeat !== 'none' ? REPEAT.find(r => r[0] === e.repeat)[1].toLowerCase() : ''].filter(Boolean).map(esc).join(' · ')}${e.notes ? ' · ' + esc(e.notes) : ''}</span></span></button>`;
    const bind = () => res.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { S.calDay = b.dataset.go; closeSheet(); if (S.tab !== 'calendar') setTab('calendar'); else renderCalendar(); const t = document.querySelector('.rowsec'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    inp.oninput = draw; draw();
    setTimeout(() => inp.focus(), 60);
  });
}
