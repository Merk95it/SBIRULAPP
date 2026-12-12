// Tutorial guidato con Cheddy: dopo l'accesso e il profilo, un giro dell'app in al massimo 10 passi.
// L'utente tocca davvero le sezioni illuminate; Cheddy spiega cosa fanno. Avanti / Salta sempre a portata.
'use strict';

const Tour = (() => {
  const KEY = 'sbirulapp-tour';
  let root = null, steps = [], i = 0, phase = 'tap', target = null, raf = 0, single = false;

  const userKey = () => KEY + ':' + ((typeof Auth !== 'undefined' && Auth.uid && Auth.uid()) || 'locale');
  const seen = () => { try { return !!localStorage.getItem(userKey()); } catch (e) { return true; } };
  const markSeen = () => { try { localStorage.setItem(userKey(), new Date().toISOString()); } catch (e) { /* ignora */ } };

  const tabBtn = t => document.querySelector(`.tabbar .tab[data-tab="${t}"]`);
  const visible = el => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  const tabOn = t => visible(tabBtn(t)) && (t === 'list' || t === 'pantry' || typeof sectionOn !== 'function' || sectionOn(t));

  // ----- I passi -----
  // tab: prima tocchi la sezione nella barra in basso. in: passo dentro una sezione, illumina una singola funzione.
  const q = sel => () => view.querySelector(sel);
  const shop = sv => () => { if (S.shopView !== sv) { const b = view.querySelector(`.ssw[data-sv="${sv}"]`); if (b) b.click(); } };
  function build() {
    const name = (typeof me === 'function' && me()) ? me().name : '';
    const all = [
      { mood: 'excited', sec: 'Benvenuto', title: name ? `Ciao ${name}, sono Cheddy!` : 'Ciao, sono Cheddy!',
        text: 'Giro veloce della casa: ti mostro ogni funzione in una riga. Avanti per andare, Salta quando vuoi.', next: 'Iniziamo', before: () => go('pantry') },
      { in: 'pantry', sec: 'Home', mood: 'happy', title: 'Promemoria di oggi', at: () => view.querySelector('.htitle') || view.querySelector('.hero'),
        text: 'Il riassunto del giorno: agenda, pasti, faccende, cose da fare e cosa manca.' },
      { in: 'pantry', sec: 'Home', mood: 'wink', title: 'Lascia un promemoria', at: q('.note-add'),
        text: 'Un biglietto per te o per chi vive con te, con scadenza. Arriva come notifica.' },
      { in: 'pantry', sec: 'Home', mood: 'happy', title: 'Schede veloci', at: q('.hcard'),
        text: 'Ogni scheda ti porta dritto alla sezione giusta.' },

      { tab: 'list', sec: 'Spesa', mood: 'happy', title: 'Dispensa', tap: 'Tocca la borsa in basso: la spesa.', at: q('.ssw[data-sv="pantry"]'), before: shop('pantry'),
        text: 'Tutto quello che hai in casa, con foto e ultimo prezzo. Tocca un prodotto: verde c’è, giallo quasi finito, rosso finito.' },
      { in: 'list', sec: 'Spesa', mood: 'excited', title: 'Lista spesa', at: q('.ssw[data-sv="list"]'), before: shop('list'),
        text: 'Gialli e rossi arrivano qui da soli. Al supermercato scegli Stesso o Cambia marca e prezzo, poi Concludi spesa.' },
      { in: 'list', sec: 'Spesa', mood: 'wink', title: 'Aggiungi al volo', at: q('#extra'), before: shop('list'),
        text: 'Scrivi una cosa da prendere che non è in dispensa, es. candeline.' },
      { in: 'list', sec: 'Spesa', mood: 'happy', title: 'Carte fedeltà', at: q('#lcAdd'), before: shop('list'),
        text: 'Salva le carte dei negozi con il codice da mostrare alla cassa.' },
      { in: 'list', sec: 'Spesa', mood: 'thinking', prop: 'search', title: 'Cerca', at: () => document.getElementById('searchBtn'),
        text: 'Con la lente trovi subito un prodotto, con i suggerimenti mentre scrivi.' },

      { tab: 'recipes', sec: 'Ricette', mood: 'wink', title: 'La settimana', tap: 'Tocca il libro: ricette e pasti.', at: q('.day.active'),
        text: 'Scegli il giorno da organizzare.' },
      { in: 'recipes', sec: 'Ricette', mood: 'happy', title: 'Pranzo e cena', at: q('.meal'),
        text: 'Tocca un pasto e scegli la ricetta. Puoi aggiungere colazione e spuntini.' },
      { in: 'recipes', sec: 'Ricette', mood: 'thinking', title: 'Dieta', at: q('.dcard'),
        text: 'Le calorie di ognuno nei pasti del giorno.' },
      { in: 'recipes', sec: 'Ricette', mood: 'excited', prop: 'basket', title: 'Prepara la spesa', at: q('#prepShop'),
        text: 'Gli ingredienti che mancano per la settimana vanno in lista con un tocco.' },
      { in: 'recipes', sec: 'Ricette', mood: 'happy', title: 'Ricettario', at: () => view.querySelector('#newRecipe') || view.querySelector('#linkRecipe'),
        text: 'Nuova ricetta o importata da un link. Dentro la ricetta trovi i passaggi e il timer.' },

      { tab: 'calendar', sec: 'Calendario', mood: 'thinking', prop: 'search', title: 'Cerca nel calendario', tap: 'Tocca il calendario.', at: q('#calSearch'),
        text: 'Trovi subito un evento, un compleanno o una faccenda.' },
      { in: 'calendar', sec: 'Calendario', mood: 'happy', title: 'Il mese', at: q('.mday.today') ,
        text: 'Tocca un giorno per vedere gli impegni di tutti.' },
      { in: 'calendar', sec: 'Calendario', mood: 'love', title: 'Eventi e compleanni', at: () => view.querySelector('#newBday') || view.querySelector('#newEvent'),
        text: 'Aggiungi un evento per te, per gli altri o insieme, e i compleanni che tornano ogni anno.' },
      { in: 'calendar', sec: 'Calendario', mood: 'wink', title: 'Faccende', at: q('#newChore'),
        text: 'Lavatrice, bagno, spazzatura: a turno o sempre alla stessa persona. Rosso da fare, verde fatto.' },
      { in: 'calendar', sec: 'Calendario', mood: 'happy', title: 'Raccolta differenziata', at: () => { const b = view.querySelector('#wasteEdit'); return b ? b.closest('.rowsec') || b : null; },
        text: 'Cosa portare fuori stasera e il calendario della settimana. Con la matita imposti i giorni del tuo comune.' },
      { in: 'calendar', sec: 'Calendario', mood: 'thinking', title: 'Cosa va dove', at: q('#wgQ'),
        text: 'Scrivi un oggetto e scopri in quale sacco va.' },

      { tab: 'todo', sec: 'Cose da fare', mood: 'thinking', title: 'Mie o di casa', tap: 'Tocca la spunta: le cose da fare.', at: q('#tdView'),
        text: 'Filtra le tue cose da quelle condivise.' },
      { in: 'todo', sec: 'Cose da fare', mood: 'happy', title: 'Aggiungi', at: q('#tdQuick'),
        text: 'Scrivi e premi +. Puoi mettere una data, una foto e per chi è.' },

      { tab: 'more', sec: 'Spese', mood: 'excited', prop: 'coin', title: 'Chi deve a chi', tap: 'Tocca il grafico: le spese.', at: q('#settle'),
        text: 'L’app divide da sola e ti dice chi deve dare quanto a chi.' },
      { in: 'more', sec: 'Spese', mood: 'happy', prop: 'coin', title: 'Nuova spesa', at: q('#addExp'),
        text: 'Segna importo, chi ha pagato e come dividere. Può anche restare nascosta agli altri.' },
      { in: 'more', sec: 'Spese', mood: 'wink', title: 'Scontrino', at: q('#scan'),
        text: 'Fotografa lo scontrino e il totale si compila da solo.' },
      { in: 'more', sec: 'Spese', mood: 'thinking', title: 'Budget', at: q('.brow'),
        text: 'Un tetto al mese per categoria: ti avviso quando ti avvicini.' },
      { in: 'more', sec: 'Spese', mood: 'happy', title: 'Spese fisse', at: q('#addFixed'),
        text: 'Affitto, internet, abbonamenti: si segnano da sole ogni mese.' },
      { in: 'more', sec: 'Spese', mood: 'happy', title: 'Documenti e bollette', at: q('#docUp'),
        text: 'Carica PDF o foto nelle cartelle, con la data di scadenza delle bollette.' },
      { in: 'more', sec: 'Spese', mood: 'wink', title: 'Archivio scontrini', at: q('#rcAdd'),
        text: 'Conserva gli scontrini importanti e la data entro cui fare il reso.' },

      { in: 'pantry', sec: 'Casa', mood: 'love', title: 'La chat di casa', at: () => document.getElementById('chatBall'),
        text: 'Messaggi e adesivi per chi vive con te. Trascinala a destra per nasconderla a metà.' },
      { in: 'pantry', sec: 'Casa', mood: 'wink', title: 'Il tuo profilo', at: () => document.getElementById('avatar'),
        text: 'Condividi la casa con QR o link, notifiche, tema, sezioni da nascondere. Sotto le notifiche trovi Rivedi il tutorial.' },
      { in: 'pantry', sec: 'Casa', mood: 'thinking', title: 'Hai un dubbio?', at: () => document.getElementById('infoBtn'),
        text: 'Tocca questa i in alto: ti rispiego solo la sezione in cui sei, in pochi passi.' },
      { mood: 'excited', prop: 'sparkles', sec: 'Fine', title: 'Tutto pronto!',
        text: 'Ora tocca a te. Se ti serve, la i in alto ti rispiega ogni sezione. Buona casa!', next: 'Inizia a usare l’app', last: true, before: () => go('pantry') }
    ];
    return all.filter(s => (!s.tab || tabOn(s.tab)) && (!s.in || s.in === 'pantry' || tabOn(s.in)));
  }

  function go(tab) {
    if (typeof closeSheet === 'function' && document.getElementById('sheet') && !document.getElementById('sheet').hidden) closeSheet();
    if (S.tab !== tab) setTab(tab); else window.scrollTo({ top: 0 });
  }

  // ----- Interfaccia -----
  function css() {
    if (document.getElementById('tour-css')) return;
    const st = document.createElement('style'); st.id = 'tour-css';
    st.textContent = `
      #tour { position: fixed; inset: 0; z-index: 95; }
      #tour .t-block { position: absolute; inset: 0; background: rgba(16, 12, 30, .55); transition: background .25s; touch-action: none; }
      #tour.has-target .t-block { background: transparent; }
      #tour .t-ring { position: absolute; border-radius: 22px; pointer-events: none; display: none;
        box-shadow: 0 0 0 3px rgba(255,255,255,.95), 0 0 0 9999px rgba(16, 12, 30, .55); transition: left .3s, top .3s, width .3s, height .3s; }
      #tour.has-target .t-ring { display: block; }
      #tour.tap .t-ring { animation: t-pulse 1.4s ease-in-out infinite; }
      @keyframes t-pulse { 0%,100% { box-shadow: 0 0 0 3px rgba(255,255,255,.95), 0 0 0 9999px rgba(16,12,30,.55); }
        50% { box-shadow: 0 0 0 9px rgba(255,255,255,.55), 0 0 0 9999px rgba(16,12,30,.55); } }
      #tour .t-hand { position: absolute; width: 34px; height: 34px; pointer-events: none; display: none; animation: t-tap 1.4s ease-in-out infinite; }
      #tour.tap .t-hand { display: block; }
      @keyframes t-tap { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-4px,-6px) scale(.9); } }
      #tour .t-card { position: absolute; left: 14px; right: 14px; max-width: 460px; margin: 0 auto;
        background: var(--surface, #fff); color: var(--ink); border-radius: 26px; padding: 16px 16px 14px;
        box-shadow: 0 24px 60px -20px rgba(16,12,30,.55); border: 1px solid var(--edge, rgba(0,0,0,.06));
        animation: t-in .18s ease-out; }
      #tour .t-card.center { top: 50%; transform: translateY(-50%); }
      #tour .t-card.bottom { bottom: calc(112px + env(safe-area-inset-bottom)); }
      #tour .t-card.top { top: calc(86px + env(safe-area-inset-top)); }
      @keyframes t-in { from { opacity: 0; translate: 0 14px; } to { opacity: 1; translate: 0 0; } }
      #tour .t-head { display: flex; gap: 10px; align-items: center; }
      #tour .t-head .cheddy { flex: none; margin: -8px -4px -6px -6px; }
      #tour .t-head h2 { margin: 0; font-size: 21px; line-height: 1.1; letter-spacing: -.3px; }
      #tour .t-head small { display: block; color: var(--muted); font-size: 12.5px; font-weight: 600; margin-bottom: 3px; letter-spacing: .04em; text-transform: uppercase; }
      #tour .t-text { margin: 8px 2px 10px; font-size: 15px; line-height: 1.38; }
      #tour .t-tapmsg { display: flex; gap: 8px; align-items: center; margin: 10px 2px 12px; font-size: 15.5px; font-weight: 600; }
      #tour .t-tapmsg i { width: 10px; height: 10px; border-radius: 50%; background: #8b5cf6; flex: none; animation: t-dot 1s ease-in-out infinite alternate; }
      @keyframes t-dot { to { transform: scale(1.5); opacity: .5; } }
      #tour .t-foot { display: flex; align-items: center; gap: 10px; }
      #tour .t-dots { display: flex; gap: 5px; flex: 1; }
      #tour .t-bar { display: block; height: 5px; border-radius: 3px; background: var(--line, rgba(0,0,0,.12)); flex: 1; max-width: 140px; overflow: hidden; }
      #tour .t-bar span { display: block; height: 100%; background: var(--ink); border-radius: 3px; transition: width .25s; }
      #tour .t-dots { align-items: center; }
      #tour .t-skip { background: none; border: 0; color: var(--muted); font: inherit; font-size: 14.5px; padding: 10px 6px; }
      #tour .t-card.nudge { animation: t-nudge .4s; }
      @keyframes t-nudge { 25% { translate: -6px 0; } 75% { translate: 6px 0; } }
      .hfoot { margin: 22px 0 6px; display: grid; gap: 10px; }
      .hfoot .btn { display: flex; align-items: center; justify-content: center; gap: 8px; }
      .hfoot .btn .cheddy { margin: -12px 0 -12px -8px; }
      .hfoot .h-out { color: #b42330; }
    `;
    document.head.appendChild(st);
  }

  const hand = `<svg class="t-hand" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V4a1.5 1.5 0 0 1 3 0v6m0-1a1.5 1.5 0 0 1 3 0v4.5c0 4-2.6 7-6.5 7-2.8 0-4.2-1.3-5.6-3.4L4 13.4a1.5 1.5 0 0 1 2.4-1.8L9 14" fill="#fff" stroke="#15131f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function show() {
    const s = steps[i];
    // passo dentro una sezione: ci porto io l'utente
    if (s.in && S.tab !== s.in) { if (typeof closeSheet === 'function') closeSheet(); setTab(s.in); }
    if (s.tab && phase === 'tap' && S.tab === s.tab) phase = 'explain';
    if (s.before && !(s.tab && phase === 'tap')) s.before();
    target = null;
    if (s.tab && phase === 'tap') target = tabBtn(s.tab);
    else if (s.at) target = s.at();
    else if (s.tab) target = view.querySelector('.hero');
    if (target && !visible(target)) target = null;
    // funzione che qui non c'è (sezione vuota o spenta): passo al prossimo
    if ((s.in || (s.tab && phase === 'explain')) && s.at && !target && !s.last) { i++; phase = 'tap'; return show(); }
    if (target && !(s.tab && phase === 'tap') && target.closest('#view')) {
      const r = target.getBoundingClientRect();
      if (r.top < 90 || r.bottom > innerHeight - 260) target.scrollIntoView({ block: 'center' });
    } else if (s.tab && phase === 'tap') window.scrollTo({ top: 0 });

    const tapping = s.tab && phase === 'tap';
    const dots = `<span class="t-bar"><span style="width:${Math.round((i + 1) / steps.length * 100)}%"></span></span>`;
    root.className = (target ? 'has-target ' : '') + (tapping ? 'tap' : '');
    root.innerHTML = `<div class="t-block"></div><div class="t-ring"></div>${hand}
      <div class="t-card" role="dialog" aria-live="polite" aria-label="Tutorial">
        <div class="t-head">${Cheddy({ mood: s.mood || 'happy', prop: s.prop || 'none', size: 64 })}
          <div><small>${esc(s.sec || '')} · ${i + 1}/${steps.length}</small><h2>${esc(s.title)}</h2></div></div>
        ${tapping ? `<div class="t-tapmsg"><i></i><span>${esc(s.tap)}</span></div>` : `<p class="t-text">${esc(s.text)}</p>`}
        <div class="t-foot"><div class="t-dots">${dots}</div>
          ${s.last ? '' : '<button class="t-skip" type="button">Salta</button>'}
          ${tapping ? '' : `<button class="btn dark sm t-next" type="button">${esc(s.next || (s.last ? 'Fine' : 'Avanti'))}</button>`}</div>
      </div>`;
    const card = root.querySelector('.t-card');
    const skip = root.querySelector('.t-skip'); if (skip) skip.onclick = () => end(true);
    const nx = root.querySelector('.t-next'); if (nx) nx.onclick = next;
    root.querySelector('.t-block').onclick = e => {
      if (tapping && target) {
        const r = target.getBoundingClientRect();
        if (e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) {
          setTab(s.tab); phase = 'explain'; return setTimeout(show, 120);
        }
      }
      card.classList.remove('nudge'); void card.offsetWidth; card.classList.add('nudge');
    };
    place();
    if (nx) nx.focus({ preventScroll: true });
  }

  function place() {
    if (!root) return;
    const card = root.querySelector('.t-card'), ring = root.querySelector('.t-ring'), h = root.querySelector('.t-hand');
    card.classList.remove('center', 'top', 'bottom');
    if (!target) { card.classList.add('center'); return; }
    const r = target.getBoundingClientRect(), pad = 6;
    const round = target.classList.contains('tab') || target.id === 'chatBall' || target.id === 'avatar';
    Object.assign(ring.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: round ? '999px' : '26px' });
    Object.assign(h.style, { left: r.left + r.width / 2 - 4 + 'px', top: r.top + r.height / 2 + 2 + 'px' });
    card.classList.add(r.top + r.height / 2 > innerHeight / 2 ? 'top' : 'bottom');
  }

  function next() {
    const s = steps[i];
    if (s.last) return end(false);
    i++; phase = 'tap'; show();
  }

  function onMove() { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); }

  const SEC_OF = { pantry: ['Home', 'Casa'], list: ['Spesa'], recipes: ['Ricette'], calendar: ['Calendario'], todo: ['Cose da fare'], more: ['Spese'] };
  // section: rispiega solo la sezione aperta (pulsante i)
  function start(section) {
    if (root) return;
    css();
    steps = build(); i = 0; phase = 'tap'; single = !!section;
    if (section) {
      const names = SEC_OF[section] || [];
      steps = steps.filter(s => names.includes(s.sec) && s.title !== 'Hai un dubbio?')
        .map(s => { const x = { ...s, in: s.in || s.tab }; delete x.tab; return x; });
      if (!steps.length) return;
      const lastStep = steps[steps.length - 1];
      steps[steps.length - 1] = { ...lastStep, last: true, next: 'Ho capito' };
    }
    root = document.createElement('div'); root.id = 'tour';
    document.body.appendChild(root);
    addEventListener('resize', onMove); addEventListener('scroll', onMove, true);
    show();
  }

  function end(skipped) {
    if (single) {
      removeEventListener('resize', onMove); removeEventListener('scroll', onMove, true);
      if (root) { root.remove(); root = null; }
      window.scrollTo({ top: 0 });
      return;
    }
    markSeen();
    removeEventListener('resize', onMove); removeEventListener('scroll', onMove, true);
    if (root) { root.remove(); root = null; }
    if (S.tab !== 'pantry') setTab('pantry');
    if (typeof toast === 'function') toast(skipped ? 'Tocca la i in alto per rivedere una sezione' : 'Buon divertimento!', skipped ? 'wink' : 'love');
  }

  // Primo avvio dopo accesso e profilo: parte da solo, una volta per account su questo telefono.
  function auto() {
    let alexa = null; try { alexa = sessionStorage.getItem('sbirulapp-alexa-link'); } catch (e) { /* ignora */ }
    if (!seen() && !alexa) setTimeout(start, 700); // durante il collegamento di Alexa il tutorial aspetta
  }

  // Fondo della home: Esci (il tutorial si rivede dal menu profilo, sotto le notifiche)
  function footHTML() {
    css();
    const logged = typeof Auth !== 'undefined' && Auth.configured() && Auth.session && Auth.session();
    return `<div class="hfoot">
      ${logged ? `<button class="btn line block h-out" id="h-out" type="button">Esci dall’account${Auth.username() ? ` (${esc(Auth.username())})` : ''}</button>` : ''}
    </div>`;
  }
  function bindFoot() {
    const t = document.getElementById('h-tour'); if (t) t.onclick = start;
    const o = document.getElementById('h-out'); if (o) o.onclick = () => Gate.logout(true);
  }

  // Pulsante i nella barra in alto: rispiega la sezione aperta
  function infoButton() {
    const sb = document.getElementById('searchBtn');
    if (!sb || document.getElementById('infoBtn')) return;
    const st = document.createElement('style');
    st.textContent = `.topbar { grid-template-columns: 48px 1fr auto; } .tb-right { display: flex; align-items: center; gap: 8px; }
      #infoBtn { width: 34px; height: 34px; min-width: 34px; padding: 0; font: 700 16px/1 Georgia, 'Times New Roman', serif; font-style: italic; }`;
    document.head.appendChild(st);
    const wrap = document.createElement('div'); wrap.className = 'tb-right';
    const b = document.createElement('button'); b.id = 'infoBtn'; b.className = 'round'; b.type = 'button';
    b.setAttribute('aria-label', 'Spiegami questa sezione'); b.textContent = 'i';
    b.onclick = () => start(S.tab || 'pantry');
    sb.replaceWith(wrap); wrap.append(b, sb);
  }
  infoButton();

  return { start, auto, footHTML, bindFoot };
})();
