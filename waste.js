// Raccolta differenziata: calendario settimanale dei rifiuti, sotto Faccende nel calendario.
// Salvato in settings { id: 'waste', days: { 0..6: [tipo...] }, when: 'sera'|'mattina' }
// days usa getDay(): 0 = domenica. Il giorno indicato è quello in cui si porta fuori il sacco.
const WASTE = [
  // id, nome, nome corto, colore (convenzioni italiane), icona
  ['umido', 'Umido', 'Umido', '#9a6b4b', '<path d="M12 21c-4.5 0-7-3.2-7-7.2C5 9.6 8 7 12 8c4-1 7 1.6 7 5.8 0 4-2.5 7.2-7 7.2z"/><path d="M12 8c0-2 1-3.6 2.6-4.6"/><path d="M12.4 6.2c1.6-.4 3 .1 3.8 1.2"/>'],
  ['plastica', 'Plastica e metalli', 'Plastica', '#e0ac2b', '<path d="M10 2.5h4v3l2 3V20a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 20V8.5l2-3z"/><path d="M8 12h8M8 16h8"/>'],
  ['carta', 'Carta e cartone', 'Carta', '#3f7fd6', '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/><path d="m7.8 5.5 8.4 4"/>'],
  ['vetro', 'Vetro', 'Vetro', '#3e9e62', '<path d="M10 2.5h4V7c1.8.9 3 2.7 3 4.8V20a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20v-8.2C7 9.7 8.2 7.9 10 7z"/><path d="M7 14h10"/>'],
  ['secco', 'Indifferenziato', 'Secco', '#5d6170', '<path d="M8.5 8.5C6.3 10.3 5 13.6 5 16.5 5 19.2 6.8 21 9.3 21h5.4c2.5 0 4.3-1.8 4.3-4.5 0-2.9-1.3-6.2-3.5-8z"/><path d="M8.5 8.5h7M10 8.5 9 4.5M14 8.5l1-4M9 4.5c1 .7 2 .9 3 .9s2-.2 3-.9"/>']
];
const WASTE_DEFAULT = { id: 'waste', days: { 1: ['umido'], 2: ['plastica'], 3: ['secco'], 4: ['umido', 'carta'], 6: ['vetro'] }, when: 'sera' };
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LONG = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];

const wasteType = id => WASTE.find(w => w[0] === id);
const wasteCfg = () => (S.settings && S.settings.waste) || WASTE_DEFAULT;
const wasteOn = date => ((wasteCfg().days || {})[(typeof date === 'string' ? fromYmd(date) : date).getDay()] || []).filter(wasteType);
const wasteNames = ids => ids.map(id => wasteType(id)[2]).join(' e ').replace(/ e (?=.* e )/g, ', ');
function wasteIcon(id, size = 30) {
  const w = wasteType(id); if (!w) return '';
  return `<span class="wicon" style="--wc:${w[3]};width:${size}px;height:${size}px" title="${w[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${w[4]}</svg></span>`;
}
// chi porta fuori: la faccenda "spazzatura" se esiste
function wasteChore() { return (S.chores || []).find(c => /spazzatura|rifiuti|differenziata|raccolta/i.test(c.name)); }

async function firstRunWaste() {
  if (S.settings.waste) return;
  await DB.put('settings', WASTE_DEFAULT);
  S.settings.waste = WASTE_DEFAULT;
}

function wasteHTML() {
  const today = new Date(); const cfg = wasteCfg();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const now = wasteOn(today); const tomorrow = wasteOn(addDays(today, 1));
  const c = wasteChore(); const who = c && person(choreWho(c));
  const when = cfg.when === 'mattina' ? 'Stamattina' : 'Stasera';
  const next = days.slice(1).find(d => wasteOn(d).length);
  return `
    <h2 class="sec rowsec"><span>Raccolta differenziata</span><button class="round sm" id="wasteEdit" aria-label="Imposta il calendario della raccolta">${icon('edit')}</button></h2>
    <div class="wnow ${now.length ? 'on' : ''}">
      <div class="wnow-icons">${now.length ? now.map(id => wasteIcon(id, 46)).join('') : wasteIcon((next ? wasteOn(next)[0] : 'secco'), 46)}</div>
      <div><span class="mini">${now.length ? `${when} porta fuori` : 'Oggi niente da portare fuori'}</span>
        <b>${now.length ? esc(now.map(id => wasteType(id)[1]).join(' + ')) : next ? `Prossimo: ${esc(wasteNames(wasteOn(next)))} ${DAY_LONG[next.getDay()].toLowerCase()}` : 'Nessun ritiro in calendario'}</b>
        <span class="vmeta">${who ? `Tocca a ${esc(who.name)}` : ''}${who && tomorrow.length ? ' · ' : ''}${tomorrow.length ? `domani ${esc(wasteNames(tomorrow).toLowerCase())}` : ''}</span></div>
    </div>
    <div class="days wdays">
      ${days.map((d, i) => { const t = wasteOn(d);
        return `<button class="day wday ${i === 0 ? 'active' : ''}" data-wd="${d.getDay()}" aria-label="${DAY_LONG[d.getDay()]}: ${t.length ? esc(t.map(id => wasteType(id)[1]).join(', ')) : 'nessun ritiro'}">
          <span>${WEEKDAYS[d.getDay()]}</span><b>${d.getDate()}</b>
          <span class="wstack">${t.length ? t.map(id => wasteIcon(id, 26)).join('') : '<i class="wnone"></i>'}</span></button>`; }).join('')}
    </div>
    <div class="wlegend">${WASTE.map(w => `<span>${wasteIcon(w[0], 22)}${w[2]}</span>`).join('')}</div>
    ${typeof wasteGuideHTML === 'function' ? wasteGuideHTML() : ''}`;
}

function bindWaste() {
  const e = $('#wasteEdit'); if (e) e.onclick = openWasteWeek;
  view.querySelectorAll('[data-wd]').forEach(b => b.onclick = () => openWasteDay(Number(b.dataset.wd)));
  if (typeof bindWasteGuide === 'function') bindWasteGuide();
}

async function saveWaste(cfg) {
  await DB.put('settings', cfg); S.settings.waste = cfg;
}

const wasteTiles = (sel, key = '') => `<div class="wtiles">${WASTE.map(w => `<button type="button" class="wtile ${sel.includes(w[0]) ? 'on' : ''}" data-wt="${w[0]}" ${key}>${wasteIcon(w[0], 40)}<span>${w[1]}</span></button>`).join('')}</div>`;

function openWasteDay(dow) {
  const cfg = JSON.parse(JSON.stringify(wasteCfg()));
  openSheet(`
    <div class="sheet-head"><div><h3>${DAY_LONG[dow]}</h3><p class="lead">Cosa si porta fuori ogni ${DAY_LONG[dow].toLowerCase()}? Tocca per accendere o spegnere.</p></div>${ch('thinking', 'note', 90)}</div>
    ${wasteTiles(cfg.days[dow] || [])}
    <div class="actions"><button class="btn line" id="w-cancel">Annulla</button><button class="btn dark" id="w-save">Salva</button></div>`, sh => {
    sh.querySelectorAll('[data-wt]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    sh.querySelector('#w-cancel').onclick = closeSheet;
    sh.querySelector('#w-save').onclick = async () => {
      cfg.days[dow] = [...sh.querySelectorAll('[data-wt].on')].map(b => b.dataset.wt);
      await saveWaste(cfg); closeSheet(); renderCalendar(); toast('Raccolta aggiornata', 'happy');
    };
  });
}

function openWasteWeek() {
  const cfg = JSON.parse(JSON.stringify(wasteCfg()));
  openSheet(`
    <div class="sheet-head"><div><h3>Calendario della raccolta</h3><p class="lead">Segnate il giorno in cui portate fuori ogni sacco, come nel calendario del vostro comune.</p></div>${ch('happy', 'note', 90)}</div>
    <div class="wgrid">
      <span></span>${WASTE.map(w => `<span class="wgh">${wasteIcon(w[0], 28)}<small>${w[2]}</small></span>`).join('')}
      ${WEEK_ORDER.map(d => `<b>${WEEKDAYS[d]}</b>${WASTE.map(w => `<button type="button" class="wcell ${(cfg.days[d] || []).includes(w[0]) ? 'on' : ''}" style="--wc:${w[3]}" data-d="${d}" data-t="${w[0]}" aria-label="${DAY_LONG[d]} ${w[1]}"></button>`).join('')}`).join('')}
    </div>
    <label>Quando si porta fuori</label>
    <div class="seg" id="w-when"><button type="button" data-s="sera" class="${cfg.when !== 'mattina' ? 'on' : ''}">La sera</button><button type="button" data-s="mattina" class="${cfg.when === 'mattina' ? 'on' : ''}">La mattina</button></div>
    <p class="hint">Chi lo fa si decide nella faccenda Spazzatura, sopra: sempre la stessa persona o a turno.</p>
    <div class="actions"><button class="btn line" id="w-cancel">Annulla</button><button class="btn dark" id="w-save">Salva</button></div>`, sh => {
    sh.querySelectorAll('.wcell').forEach(b => b.onclick = () => b.classList.toggle('on'));
    segBind(sh.querySelector('#w-when'));
    sh.querySelector('#w-cancel').onclick = closeSheet;
    sh.querySelector('#w-save').onclick = async () => {
      const days = {};
      sh.querySelectorAll('.wcell.on').forEach(b => { (days[b.dataset.d] = days[b.dataset.d] || []).push(b.dataset.t); });
      await saveWaste({ id: 'waste', days, when: segValue(sh.querySelector('#w-when')) });
      closeSheet(); renderCalendar(); toast('Calendario della raccolta salvato', 'happy');
    };
  });
}
