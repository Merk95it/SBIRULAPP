// Tutorial guidato con Cheddy: dopo l'accesso e il profilo, un giro dell'app in al massimo 10 passi.
// L'utente tocca davvero le sezioni illuminate; Cheddy spiega cosa fanno. Avanti / Salta sempre a portata.
'use strict';

const Tour = (() => {
  const KEY = 'sbirulapp-tour';
  let root = null, steps = [], i = 0, phase = 'tap', target = null, raf = 0;

  const userKey = () => KEY + ':' + ((typeof Auth !== 'undefined' && Auth.uid && Auth.uid()) || 'locale');
  const seen = () => { try { return !!localStorage.getItem(userKey()); } catch (e) { return true; } };
  const markSeen = () => { try { localStorage.setItem(userKey(), new Date().toISOString()); } catch (e) { /* ignora */ } };

  const tabBtn = t => document.querySelector(`.tabbar .tab[data-tab="${t}"]`);
  const visible = el => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  const tabOn = t => visible(tabBtn(t)) && (t === 'list' || t === 'pantry' || typeof sectionOn !== 'function' || sectionOn(t));

  // ----- I passi -----
  function build() {
    const name = (typeof me === 'function' && me()) ? me().name : '';
    const all = [
      { mood: 'excited', title: name ? `Ciao ${name}, sono Cheddy!` : 'Ciao, sono Cheddy!',
        text: 'Ti faccio fare un giro della casa: in pochi passi vedi cosa sa fare l’app. Tocca tu le sezioni che ti illumino.',
        next: 'Iniziamo', before: () => go('pantry') },
      { mood: 'happy', title: 'La home', at: () => view.querySelector('.htitle') || view.querySelector('.hero'),
        text: 'Ogni giorno qui trovi il riassunto: promemoria che vi lasciate, agenda, pasti, faccende e cosa manca in casa. Tocca una scheda per saltare alla sezione.',
        before: () => go('pantry') },
      { tab: 'list', mood: 'happy', title: 'La spesa', tap: 'Tocca la borsa in basso per aprire la spesa.',
        text: 'In alto scegli Dispensa o Lista spesa. Ogni prodotto ha foto e ultimo prezzo: toccalo per cambiare stato, verde c’è, giallo quasi finito, rosso finito. Gialli e rossi finiscono da soli nella lista.' },
      { tab: 'recipes', mood: 'wink', title: 'Ricette e pasti', tap: 'Ora tocca il libro: ricette e piano pasti.',
        text: 'Salva le vostre ricette e decidi pranzo e cena della settimana. Gli ingredienti che mancano vanno in lista con un tocco.' },
      { tab: 'calendar', mood: 'happy', title: 'Calendario', tap: 'Tocca il calendario.',
        text: 'Impegni tuoi, degli altri o insieme. Sotto trovi le faccende a turno e la raccolta differenziata, con cosa va in quale sacco.' },
      { tab: 'todo', mood: 'thinking', title: 'Cose da fare', tap: 'Tocca la spunta: le cose da fare.',
        text: 'Le tue cose e quelle di casa, con una data se serve. Quando una scade oggi compare il pallino sulla sezione.' },
      { tab: 'more', mood: 'excited', prop: 'coin', title: 'Spese', tap: 'Tocca il grafico: le spese.',
        text: 'Segna chi ha pagato e l’app divide da sola. Vedi chi deve cosa, il budget, le spese fisse, gli scontrini e i documenti come le bollette.' },
      { mood: 'love', title: 'La chat di casa', at: () => document.getElementById('chatBall'),
        text: 'Messaggi e adesivi per chi vive con te. Se ti dà fastidio, trascinala verso destra e si nasconde a metà.',
        before: () => go('pantry') },
      { mood: 'wink', title: 'Il tuo profilo', at: () => document.getElementById('avatar'),
        text: 'Tocca la tua foto quando vuoi: persone di casa, invito con QR, notifiche, tema chiaro o scuro e sezioni da nascondere.' },
      { mood: 'excited', prop: 'sparkles', title: 'Tutto pronto!',
        text: 'Per ripassare, scorri in fondo alla home: trovi Guarda il tutorial e il tasto per uscire dall’account.',
        next: 'Inizia a usare l’app', last: true, before: () => go('pantry') }
    ];
    return all.filter(s => !s.tab || tabOn(s.tab)).filter(s => !s.at || s.title !== 'La chat di casa' || document.getElementById('chatBall'));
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
        animation: t-in .28s cubic-bezier(.2,.9,.3,1.2); }
      #tour .t-card.center { top: 50%; transform: translateY(-50%); }
      #tour .t-card.bottom { bottom: calc(112px + env(safe-area-inset-bottom)); }
      #tour .t-card.top { top: calc(86px + env(safe-area-inset-top)); }
      @keyframes t-in { from { opacity: 0; translate: 0 14px; } to { opacity: 1; translate: 0 0; } }
      #tour .t-head { display: flex; gap: 10px; align-items: center; }
      #tour .t-head .cheddy { flex: none; margin: -8px -4px -6px -6px; }
      #tour .t-head h2 { margin: 0; font-size: 21px; line-height: 1.1; letter-spacing: -.3px; }
      #tour .t-head small { display: block; color: var(--muted); font-size: 12.5px; font-weight: 600; margin-bottom: 3px; letter-spacing: .04em; text-transform: uppercase; }
      #tour .t-text { margin: 10px 2px 12px; font-size: 15.5px; line-height: 1.42; }
      #tour .t-tapmsg { display: flex; gap: 8px; align-items: center; margin: 10px 2px 12px; font-size: 15.5px; font-weight: 600; }
      #tour .t-tapmsg i { width: 10px; height: 10px; border-radius: 50%; background: #8b5cf6; flex: none; animation: t-dot 1s ease-in-out infinite alternate; }
      @keyframes t-dot { to { transform: scale(1.5); opacity: .5; } }
      #tour .t-foot { display: flex; align-items: center; gap: 10px; }
      #tour .t-dots { display: flex; gap: 5px; flex: 1; }
      #tour .t-dots b { width: 7px; height: 7px; border-radius: 50%; background: var(--line, rgba(0,0,0,.12)); }
      #tour .t-dots b.on { background: var(--ink); width: 18px; border-radius: 4px; }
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
    if (s.before && phase !== 'explain') s.before();
    target = null;
    if (s.tab && phase === 'tap') target = tabBtn(s.tab);
    else if (s.tab) target = view.querySelector('.hero');
    else if (s.at) target = s.at();
    if (target && !visible(target)) target = null;
    if (target && s.tab && phase === 'explain') window.scrollTo({ top: 0 });

    const tapping = s.tab && phase === 'tap';
    const dots = steps.map((_, k) => `<b class="${k === i ? 'on' : ''}"></b>`).join('');
    root.className = (target ? 'has-target ' : '') + (tapping ? 'tap' : '');
    root.innerHTML = `<div class="t-block"></div><div class="t-ring"></div>${hand}
      <div class="t-card" role="dialog" aria-live="polite" aria-label="Tutorial">
        <div class="t-head">${Cheddy({ mood: s.mood || 'happy', prop: s.prop || 'none', size: 64 })}
          <div><small>Passo ${i + 1} di ${steps.length}</small><h2>${esc(s.title)}</h2></div></div>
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

  function start() {
    if (root) return;
    css();
    steps = build(); i = 0; phase = 'tap';
    root = document.createElement('div'); root.id = 'tour';
    document.body.appendChild(root);
    addEventListener('resize', onMove); addEventListener('scroll', onMove, true);
    show();
  }

  function end(skipped) {
    markSeen();
    removeEventListener('resize', onMove); removeEventListener('scroll', onMove, true);
    if (root) { root.remove(); root = null; }
    if (S.tab !== 'pantry') setTab('pantry');
    if (typeof toast === 'function') toast(skipped ? 'Il tutorial è sempre in fondo alla home' : 'Buon divertimento!', skipped ? 'wink' : 'love');
  }

  // Primo avvio dopo accesso e profilo: parte da solo, una volta per account su questo telefono.
  function auto() {
    let alexa = null; try { alexa = sessionStorage.getItem('sbirulapp-alexa-link'); } catch (e) { /* ignora */ }
    if (!seen() && !alexa) setTimeout(start, 700); // durante il collegamento di Alexa il tutorial aspetta
  }

  // Fondo della home: Guarda il tutorial ed Esci
  function footHTML() {
    css();
    const logged = typeof Auth !== 'undefined' && Auth.configured() && Auth.session && Auth.session();
    return `<div class="hfoot">
      <button class="btn line block" id="h-tour" type="button">${Cheddy({ mood: 'wink', size: 40 })}Guarda il tutorial</button>
      ${logged ? `<button class="btn line block h-out" id="h-out" type="button">Esci dall’account${Auth.username() ? ` (${esc(Auth.username())})` : ''}</button>` : ''}
    </div>`;
  }
  function bindFoot() {
    const t = document.getElementById('h-tour'); if (t) t.onclick = start;
    const o = document.getElementById('h-out'); if (o) o.onclick = () => Gate.logout(true);
  }

  return { start, auto, footHTML, bindFoot };
})();
