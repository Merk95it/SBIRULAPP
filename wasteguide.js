// Guida "cosa va dove": per ogni sacco una tendina con Cosa sì / Cosa no, modificabile.
// Salvata in settings { id: 'wasteguide', types: { umido: { yes: [], no: [] }, ... }, extra: [{ id, title, yes, no, text }] }
// I valori iniziali vengono dal cartello del condominio fotografato da Merk.
'use strict';

const WG_DEFAULT = {
  umido: {
    yes: ['Piccole potature', 'Fiori recisi', 'Scarti e bucce di frutta e verdura', 'Fondi di caffè', 'Filtri di tè e tisane', 'Avanzi di pane, pasta e riso', 'Pesce, carne e cibi in genere', 'Ossa', 'Gusci di uova', 'Lische di pesce', 'Lettiere biodegradabili', 'Sacchetti compostabili'],
    no: ['Materiali non biodegradabili e compostabili', 'Pannolini', 'Deiezioni di animali', 'Mozziconi di sigaretta', 'Garze e cerotti', 'Gusci di molluschi']
  },
  carta: {
    yes: ['Giornali, libri e riviste (senza cellophane)', 'Quaderni', 'Cataloghi', 'Cartoncino e cartone ondulato', 'Interno dei rotoli di carta igienica e carta casa', 'Carta da ufficio', 'Scatole e involucri di carta o cartone', 'Buste di carta per il pane e gli alimenti'],
    no: ['Carta chimica, carbone, vetrata', 'Carta plastificata o paraffinata (affettati, forneria, retro adesivi)', 'Carta da forno', 'Carta sporca o unta', 'Cartoni della pizza sporchi', 'Scontrini', 'Sacchetti di plastica']
  },
  vetro: {
    yes: ['Bottiglie in vetro', 'Contenitori in vetro', 'Barattoli in vetro', 'Flaconi in vetro', 'Fiale di essenze ed estratti', 'Vasetti per alimenti (puliti)'],
    no: ['Specchi', 'Cristallo', 'Ceramica e porcellana', 'Lampadine', 'Tubi al neon', 'Lampade a risparmio energetico', 'Plexiglass', 'Lastre e cocci in vetro', 'Contenitori di materiali tossici o nocivi', 'Pyrex e vetri da forno', 'Coperchi dei contenitori']
  },
  plastica: {
    yes: ['Imballaggi in plastica', 'Bottiglie e flaconi di sapone e detersivo', 'Sacchetti e pellicole di plastica', 'Vaschette di plastica per alimenti', 'Polistirolo da imballaggio (piccole quantità)', 'Confezioni di snack e merendine', 'Tappi in plastica e in metallo', 'Piatti e bicchieri usa e getta in plastica', 'Pluriball', 'Lattine in alluminio', 'Scatolette metalliche', 'Barattoli e tubetti', 'Fogli di alluminio', 'Cartoni per bevande (puliti)'],
    no: ['Giocattoli', 'Spugne', 'Innaffiatoi', 'Bacinelle, imbuti, scolapasta', 'Secchi e secchielli', 'Sedie in plastica', 'Beni durevoli in plastica', 'Tovaglie plastificate', 'Lettiere', 'Cestini portarifiuti', 'Apparecchiature elettriche ed elettroniche', 'CD, DVD, musicassette, VHS', 'Contenitori etichettati come pericolosi']
  },
  secco: {
    yes: ['Materiale non riciclabile', 'Stracci', 'Giocattoli non elettronici', 'CD, DVD, videocassette e custodie', 'Rasoi usa e getta', 'Spazzolini', 'Pannolini e assorbenti non biodegradabili', 'Cancelleria (biro, portapenne, inserti)', 'Lampadine a incandescenza', 'Guanti'],
    no: ['Pile', 'Farmaci', 'Lampade LED', 'Telefonini', 'Ferro e rottami', 'Rifiuti elettrici ed elettronici (anche piccoli: MP3, radio)', 'Calcinacci', 'Ingombranti (anche piccoli)', 'Tutto ciò che si può differenziare']
  }
};
// suggerimenti in più da cui scegliere con un tocco
const WG_SUGGEST = {
  umido: ['Tovaglioli di carta usati', 'Fazzoletti di carta usati', 'Gusci di frutta secca', 'Noccioli', 'Tappi di sughero', 'Cenere spenta di legna', 'Capsule di caffè compostabili', 'Foglie e piante da appartamento', 'Lettiere vegetali', 'Gomme da masticare', 'Olio da cucina', 'Capsule di caffè in plastica o alluminio'],
  carta: ['Cartoni della pizza puliti', 'Scatole delle scarpe', 'Sacchetti di carta dei negozi', 'Fotografie', 'Carta oleata', 'Tovaglioli usati', 'Fazzoletti usati', 'Brick del latte (dipende dal comune)'],
  vetro: ['Bottiglie di olio e aceto', 'Vasetti delle conserve', 'Bicchieri rotti', 'Tazzine in ceramica', 'Vasi di fiori in terracotta'],
  plastica: ['Blister dei farmaci (vuoti)', 'Grucce degli abiti', 'Retine di frutta e verdura', 'Bombolette spray vuote', 'Vasetti dello yogurt', 'Capsule di caffè', 'Spazzolini', 'Penne', 'Posate di plastica'],
  secco: ['Mozziconi di sigaretta', 'Garze e cerotti', 'Carta da forno', 'Scontrini', 'Spugne', 'Capsule di caffè in plastica', 'Lettiere minerali', 'Cotton fioc', 'Polvere dell’aspirapolvere', 'Pile', 'Bottiglie di vetro']
};
const WG_EXTRA_DEFAULT = [
  { id: 'verde', title: 'Raccolta del verde', text: 'Obbligatori gli appositi sacchi, da comprare allo sportello Gelsia Ambiente di via Loreto 25, dal lunedì al venerdì 8:30-12:30 (1,81 € + IVA cad.).', yes: ['Tagli di siepe', 'Potature', 'Sfalci d’erba'], no: ['Legno trattato', 'Ceppi di albero'] },
  { id: 'ingombranti', title: 'Ingombranti e RAEE grandi', text: 'Ritiro a domicilio su prenotazione con il servizio clienti Gelsia Ambiente, numero verde 800 445964. Lasciare davanti al proprio civico, senza ostacolare il passaggio, nelle quantità indicate alla prenotazione.', yes: ['Materassi', 'Frigoriferi', 'Lavatrici', 'Televisori', 'Mobili', 'Reti in metallo', 'Grandi elettrodomestici', 'Divani e poltrone', 'Sedie'], no: ['Bidoni con prodotti chimici', 'Residui industriali', 'Porte e finestre', 'Parti strutturali', 'Inerti', 'Vetri e specchi', 'Ceramiche e sanitari', 'Pneumatici', 'Pezzi d’auto'] },
  { id: 'pile', title: 'Pile e farmaci scaduti', text: 'Negli appositi contenitori sul territorio oppure alla piattaforma ecologica di via delle Industrie.', yes: ['Pile', 'Farmaci scaduti'], no: [] }
];

const wgCfg = () => (S.settings && S.settings.wasteguide) || { id: 'wasteguide', types: WG_DEFAULT, extra: WG_EXTRA_DEFAULT };
async function saveWg(cfg) { await DB.put('settings', cfg); S.settings.wasteguide = cfg; }
const wgList = (key, side) => { const c = wgCfg(); const t = WASTE.find(w => w[0] === key) ? c.types[key] : (c.extra || []).find(x => x.id === key); return (t && t[side]) || []; };

function wasteGuideHTML() {
  const c = wgCfg(); const q = (S.wgQ || '').trim().toLowerCase();
  const hits = q ? [...WASTE.flatMap(w => ['yes', 'no'].flatMap(side => wgList(w[0], side).filter(x => x.toLowerCase().includes(q)).map(x => ({ x, side, name: w[1], id: w[0] })))),
    ...(c.extra || []).flatMap(e => ['yes', 'no'].flatMap(side => (e[side] || []).filter(x => x.toLowerCase().includes(q)).map(x => ({ x, side, name: e.title, id: e.id }))))] : [];
  const chips = (arr, side) => arr.length ? `<div class="wgchips ${side}">${arr.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '<p class="vmeta" style="margin:4px 0 0">Niente in elenco.</p>';
  return `
    <h3 class="micro" style="margin-top:18px">Cosa va dove</h3>
    <div class="search-wrap wgsearch"><input class="field-in" id="wgQ" type="search" placeholder="Dove lo butto? es. scontrino, pile" value="${esc(S.wgQ || '')}"></div>
    ${q ? `<div class="card wghits">${hits.length ? hits.slice(0, 12).map(h => `<div class="wghit"><b>${esc(h.x)}</b><span class="${h.side}">${h.side === 'yes' ? 'Sì in' : 'No in'} ${esc(h.name)}</span></div>`).join('') : '<p style="margin:0">Non è in elenco: aggiungilo dalla tendina giusta.</p>'}</div>` : ''}
    <div class="wgacc">${WASTE.map(w => `
      <details class="wgd" style="--wc:${w[3]}" ${S.wgOpen === w[0] ? 'open' : ''} data-wg="${w[0]}">
        <summary>${wasteIcon(w[0], 34)}<span><b>${w[1]}</b><small>${wgList(w[0], 'yes').length} sì · ${wgList(w[0], 'no').length} no</small></span>${icon('chev', 'class="wgchev"')}</summary>
        <div class="wgbody"><span class="wglab yes">Cosa sì</span>${chips(wgList(w[0], 'yes'), 'yes')}
          <span class="wglab no">Cosa no</span>${chips(wgList(w[0], 'no'), 'no')}
          <button class="btn sm line" data-wgedit="${w[0]}">${icon('edit')} Modifica elenco</button></div>
      </details>`).join('')}
      ${(c.extra || []).map(e => `
      <details class="wgd extra" ${S.wgOpen === e.id ? 'open' : ''} data-wg="${e.id}">
        <summary><span class="wgdot">${icon('home')}</span><span><b>${esc(e.title)}</b><small>${esc((e.text || '').slice(0, 48))}${(e.text || '').length > 48 ? '…' : ''}</small></span>${icon('chev', 'class="wgchev"')}</summary>
        <div class="wgbody">${e.text ? `<p class="wgtext">${esc(e.text)}</p>` : ''}
          ${(e.yes || []).length ? `<span class="wglab yes">Sì</span>${chips(e.yes, 'yes')}` : ''}${(e.no || []).length ? `<span class="wglab no">No</span>${chips(e.no, 'no')}` : ''}
          <button class="btn sm line" data-wgedit="${e.id}">${icon('edit')} Modifica</button></div>
      </details>`).join('')}
      <button class="btn sm line block" id="wgAddExtra" style="margin-top:4px">${icon('plus')} Altra voce (es. olio esausto, abiti)</button>
    </div>`;
}

function bindWasteGuide() {
  const qi = $('#wgQ'); if (!qi) return;
  qi.oninput = () => { S.wgQ = qi.value; const pos = qi.selectionStart; render(); const n = $('#wgQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
  view.querySelectorAll('details.wgd').forEach(d => d.addEventListener('toggle', () => {
    if (d.open) { S.wgOpen = d.dataset.wg; view.querySelectorAll('details.wgd').forEach(o => { if (o !== d) o.open = false; }); }
    else if (S.wgOpen === d.dataset.wg) S.wgOpen = null;
  }));
  view.querySelectorAll('[data-wgedit]').forEach(b => b.onclick = () => openWgEdit(b.dataset.wgedit));
  $('#wgAddExtra').onclick = () => openWgEdit(null);
}

function openWgEdit(key) {
  const c = JSON.parse(JSON.stringify(wgCfg()));
  const w = key && WASTE.find(x => x[0] === key);
  const isNew = !key;
  const ex = w ? null : (c.extra || []).find(x => x.id === key) || { id: DB.uid(), title: '', text: '', yes: [], no: [] };
  const t = w ? (c.types[key] = c.types[key] || { yes: [], no: [] }) : ex;
  const sugg = w ? WG_SUGGEST[key] || [] : [];
  let side = 'yes';
  const body = () => {
    const free = sugg.filter(s => !t.yes.includes(s) && !t.no.includes(s));
    return `<div class="seg" id="wg-side"><button type="button" data-s="yes" class="${side === 'yes' ? 'on' : ''}">Cosa sì ${t.yes.length}</button><button type="button" data-s="no" class="${side === 'no' ? 'on' : ''}">Cosa no ${t.no.length}</button></div>
      <div class="wgchips edit ${side}">${t[side].map((x, i) => `<span>${esc(x)}<button type="button" data-rm="${i}" aria-label="Togli ${esc(x)}">${icon('close')}</button></span>`).join('') || '<p class="vmeta">Ancora vuoto.</p>'}</div>
      <div class="search-wrap"><input class="field-in" id="wg-new" placeholder="Aggiungi a mano"><button class="btn dark" id="wg-add" aria-label="Aggiungi">${icon('plus')}</button></div>
      ${free.length ? `<span class="f"><span>Suggerimenti: tocca per aggiungere a "${side === 'yes' ? 'Cosa sì' : 'Cosa no'}"</span></span><div class="chips">${free.map(s => `<button type="button" class="chip" data-sg="${esc(s)}">${icon('plus', 'style="width:14px;height:14px"')} ${esc(s)}</button>`).join('')}</div>` : ''}`;
  };
  openSheet(`
    <div class="sheet-head"><div><h3>${w ? w[1] : isNew ? 'Nuova voce' : esc(ex.title)}</h3><p class="lead">${w ? 'Scegli dai suggerimenti o scrivi tu. Tocca la x per togliere.' : 'Regole, orari e indirizzi da ricordare.'}</p></div>${w ? wasteIcon(key, 56) : ch('thinking', 'note', 80)}</div>
    ${w ? '' : `<label class="f"><span>Titolo</span><input id="wg-title" value="${esc(ex.title)}" placeholder="es. Olio esausto"></label>
      <label class="f"><span>Come funziona</span><textarea id="wg-text" rows="3" placeholder="es. Al centro di raccolta il sabato mattina">${esc(ex.text || '')}</textarea></label>`}
    <div id="wg-body">${body()}</div>
    <div class="actions">${!w && !isNew ? '<button class="btn danger" id="wg-del">Elimina</button>' : ''}${w ? '<button class="btn line" id="wg-reset">Ripristina cartello</button>' : ''}<button class="btn dark" id="wg-save">Salva</button></div>`, sh => {
    const bindBody = () => {
      const bd = sh.querySelector('#wg-body');
      segBind(bd.querySelector('#wg-side'), v => { side = v; bd.innerHTML = body(); bindBody(); });
      bd.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { t[side].splice(Number(b.dataset.rm), 1); bd.innerHTML = body(); bindBody(); });
      bd.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { t[side].push(b.dataset.sg); bd.innerHTML = body(); bindBody(); });
      const inp = bd.querySelector('#wg-new');
      const add = () => { const v = inp.value.trim(); if (!v) return; if (!t[side].some(x => x.toLowerCase() === v.toLowerCase())) t[side].push(v); bd.innerHTML = body(); bindBody(); bd.querySelector('#wg-new').focus(); };
      bd.querySelector('#wg-add').onclick = add; inp.onkeydown = e => { if (e.key === 'Enter') add(); };
    };
    bindBody();
    const reset = sh.querySelector('#wg-reset');
    if (reset) reset.onclick = () => { t.yes = [...WG_DEFAULT[key].yes]; t.no = [...WG_DEFAULT[key].no]; const bd = sh.querySelector('#wg-body'); bd.innerHTML = body(); bindBody(); };
    const del = sh.querySelector('#wg-del');
    if (del) del.onclick = async () => { c.extra = c.extra.filter(x => x.id !== ex.id); await saveWg(c); closeSheet(); render(); toast('Voce eliminata', 'sleepy'); };
    sh.querySelector('#wg-save').onclick = async () => {
      const left = sh.querySelector('#wg-new').value.trim(); if (left && !t[side].includes(left)) t[side].push(left);
      if (!w) { ex.title = sh.querySelector('#wg-title').value.trim(); ex.text = sh.querySelector('#wg-text').value.trim(); if (!ex.title) return toast('Scrivi un titolo', 'thinking'); if (isNew) c.extra = [...(c.extra || []), ex]; }
      await saveWg(c); S.wgOpen = w ? key : ex.id; closeSheet(); render(); toast('Elenco salvato', 'happy');
    };
  });
}
