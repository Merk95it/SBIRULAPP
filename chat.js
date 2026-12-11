// Chat di casa: una pallina in basso a destra (si può nascondere a metà) per lasciarsi messaggi e adesivi di Cheddy.
// Store 'messages': { id, text, sticker, from, to: [profileId...] | 'all', at, readBy: [profileId...] }
// Adesivi: faccioni di Cheddy con espressioni molto marcate
const STICKERS = [['love', 'Ti amo'], ['excited', 'Evviva'], ['wink', 'Linguaccia'], ['sleepy', 'Che sonno'], ['worried', 'Che tristezza'], ['angry', 'Arrabbiato'], ['hungry', 'Ho fame']];
function Sticker(k, size = 92) {
  const ink = '#2A1E17';
  const heart = (x, y, s = 1, c = '#E5484D') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 7 C-12 -1 -7 -11 0 -4 C7 -11 12 -1 0 7Z" fill="${c}"/>`;
  const star = (x, y, r, c) => `<path transform="translate(${x} ${y})" d="M0 ${-r} Q${r * .22} ${-r * .22} ${r} 0 Q${r * .22} ${r * .22} 0 ${r} Q${-r * .22} ${r * .22} ${-r} 0 Q${-r * .22} ${-r * .22} 0 ${-r}Z" fill="${c}"/>`;
  const dot = (x, y, r = 7) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="${ink}"/><circle cx="${x + r * .35}" cy="${y - r * .4}" r="${r * .38}" fill="#fff"/>`;
  let face = '', extra = '', furTint = '', earTilt = 0;
  switch (k) {
    case 'love':
      face = heart(38, 48, 1.5) + heart(62, 48, 1.5) + `<path d="M40 68 Q50 84 60 68Z" fill="${ink}"/><path d="M44 74 Q50 80 56 74 Q50 71 44 74Z" fill="#F27C7C"/>`;
      extra = `<g class="sk-float">${heart(14, 20, 1, '#F43F5E')}${heart(86, 16, .8, '#FB7185')}${heart(84, 40, .6, '#F43F5E')}</g>`; break;
    case 'excited':
      face = `<path d="M30 50 Q38 38 46 50 M54 50 Q62 38 70 50" stroke="${ink}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M34 64 Q50 94 66 64Z" fill="${ink}"/><path d="M41 76 Q50 86 59 76 Q50 72 41 76Z" fill="#F27C7C"/>`;
      extra = `<g class="sk-spark">${star(12, 22, 8, '#FBBF24')}${star(88, 18, 7, '#8B5CF6')}${star(90, 52, 5, '#38BDF8')}${star(10, 54, 5, '#FB923C')}</g>`; earTilt = -14; break;
    case 'wink':
      face = dot(38, 48, 8) + `<path d="M54 50 Q62 42 70 50" stroke="${ink}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M38 66 Q50 74 62 66" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path class="sk-tongue" d="M48 68 Q47 84 55 84 Q62 82 58 68Z" fill="#F27C7C" stroke="${ink}" stroke-width="2"/>`;
      extra = star(86, 24, 7, '#FBBF24'); break;
    case 'sleepy':
      face = `<path d="M30 50 Q38 56 46 50 M54 50 Q62 56 70 50" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="71" rx="4" ry="5" fill="${ink}"/>`;
      extra = `<circle class="sk-bubble" cx="62" cy="62" r="7" fill="#BFE6FF" stroke="#7DC4F0" stroke-width="1.5" opacity=".9"/><g class="sk-z" font-family="Outfit, sans-serif" font-weight="800" fill="#8B5CF6"><text x="72" y="26" font-size="20">Z</text><text x="86" y="12" font-size="14">z</text></g>`; break;
    case 'worried':
      face = dot(38, 50, 8) + dot(62, 50, 8) + `<path d="M28 38 L44 34 M72 38 L56 34" stroke="#B97B40" stroke-width="4" stroke-linecap="round"/><path d="M38 74 Q44 66 50 72 Q56 66 62 74" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      extra = `<path class="sk-tear" d="M33 58 Q29 72 33 82 Q37 72 33 58Z" fill="#7DD3FC"/><path class="sk-tear sk-tear2" d="M67 58 Q63 72 67 82 Q71 72 67 58Z" fill="#7DD3FC"/>`; break;
    case 'angry':
      furTint = '<ellipse cx="50" cy="54" rx="40" ry="36" fill="#EF4444" opacity=".28"/>';
      face = `<path d="M28 36 L46 44 M72 36 L54 44" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>` + dot(38, 52, 6) + dot(62, 52, 6) + `<rect x="38" y="67" width="24" height="10" rx="3" fill="#fff" stroke="${ink}" stroke-width="2.5"/><path d="M44 67v10M50 67v10M56 67v10" stroke="${ink}" stroke-width="1.8"/>`;
      extra = `<g class="sk-steam" fill="#cfd3dc"><circle cx="12" cy="18" r="7"/><circle cx="20" cy="10" r="5"/><circle cx="88" cy="18" r="7"/><circle cx="80" cy="10" r="5"/></g>`; break;
    case 'hungry':
      face = `<ellipse cx="38" cy="48" rx="10" ry="11" fill="${ink}"/><circle cx="41" cy="44" r="4.5" fill="#fff"/><circle cx="35" cy="52" r="2" fill="#fff"/><ellipse cx="62" cy="48" rx="10" ry="11" fill="${ink}"/><circle cx="65" cy="44" r="4.5" fill="#fff"/><circle cx="59" cy="52" r="2" fill="#fff"/>
        <path d="M38 68 Q50 78 62 68" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M56 70 Q66 66 64 76 Q60 78 56 70Z" fill="#F27C7C"/><path class="sk-drool" d="M44 72 Q42 84 45 88 Q48 84 46 72Z" fill="#9AD8FF"/>`;
      extra = `<g transform="translate(78 22) rotate(20)"><path d="M-8 -6 Q0 -14 8 -6 L4 10 L-4 10Z" fill="#F6C177"/><circle cx="-3" cy="-4" r="2" fill="#E2483F"/><circle cx="3" cy="-1" r="2" fill="#E2483F"/></g>`; break;
    default:
      face = dot(38, 50) + dot(62, 50) + `<path d="M40 68 Q45 74 50 68 Q55 74 60 68" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  return `<svg class="sticker sk-${k}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${(STICKERS.find(s => s[0] === k) || [0, 'Adesivo'])[1]}">
    <ellipse cx="50" cy="95" rx="30" ry="4" fill="#000" opacity=".08"/>
    <g class="sk-ears" transform="rotate(${earTilt} 50 50)"><ellipse cx="16" cy="52" rx="11" ry="22" fill="#A9692F" transform="rotate(14 16 52)"/><ellipse cx="84" cy="52" rx="11" ry="22" fill="#A9692F" transform="rotate(-14 84 52)"/></g>
    <ellipse cx="50" cy="55" rx="38" ry="35" fill="#DDA65E"/>${furTint}
    <ellipse cx="38" cy="32" rx="14" ry="6" fill="#fff" opacity=".2" transform="rotate(-14 38 32)"/>
    <ellipse cx="50" cy="69" rx="19" ry="14" fill="#F6DDB0"/>
    <ellipse cx="25" cy="64" rx="7" ry="4.5" fill="#F59E8B" opacity="${k === 'love' || k === 'excited' ? .8 : .45}"/><ellipse cx="75" cy="64" rx="7" ry="4.5" fill="#F59E8B" opacity="${k === 'love' || k === 'excited' ? .8 : .45}"/>
    ${face}
    <ellipse cx="50" cy="61" rx="7" ry="5" fill="${ink}"/><ellipse cx="48" cy="59.5" rx="2.2" ry="1.2" fill="#fff" opacity=".6"/>
    ${extra}
  </svg>`;
}
const Chat = (() => {
  let ball, peek, tucked = false, peekTimer = null;
  const KEY = 'sbirulapp-ball';

  const visible = () => { const my = meId(); return (S.messages || []).filter(m => m.from === my || m.to === 'all' || (Array.isArray(m.to) && m.to.includes(my))).sort((a, b) => a.at.localeCompare(b.at)); };
  const unread = () => { const my = meId(); return visible().filter(m => m.from !== my && !(m.readBy || []).includes(my)); };

  // mini Cheddy che si affaccia dal bordo destro come da una finestra: testa, occhi, muso e zampe paralleli al bordo
  const peekSVG = `<div class="pk"><svg viewBox="0 0 100 80" aria-hidden="true">
    <g class="pk-head">
      <ellipse cx="20" cy="46" rx="11" ry="20" fill="#A9692F" transform="rotate(18 20 46)"/>
      <ellipse cx="80" cy="46" rx="11" ry="20" fill="#A9692F" transform="rotate(-18 80 46)"/>
      <ellipse cx="50" cy="56" rx="32" ry="30" fill="#DDA65E"/>
      <ellipse cx="40" cy="38" rx="12" ry="5" fill="#fff" opacity=".2" transform="rotate(-16 40 38)"/>
      <ellipse cx="50" cy="68" rx="15" ry="10" fill="#F6DDB0"/>
      <ellipse cx="30" cy="62" rx="5" ry="3.4" fill="#F59E8B" opacity=".55"/><ellipse cx="70" cy="62" rx="5" ry="3.4" fill="#F59E8B" opacity=".55"/>
      <g class="pk-eyes"><ellipse cx="39" cy="51" rx="5" ry="5.8" fill="#2A1E17"/><ellipse cx="61" cy="51" rx="5" ry="5.8" fill="#2A1E17"/>
        <g class="pk-pupils"><circle cx="40.6" cy="48.8" r="1.9" fill="#fff"/><circle cx="62.6" cy="48.8" r="1.9" fill="#fff"/></g></g>
      <ellipse cx="50" cy="62" rx="6.5" ry="4.6" fill="#2A1E17"/><ellipse cx="48" cy="60.6" rx="2" ry="1.1" fill="#fff" opacity=".6"/>
    </g>
    <g class="pk-paws"><ellipse cx="25" cy="76" rx="11" ry="7.5" fill="#F0C78A"/><path d="M20 79v3M25 80v3M30 79v3" stroke="#B97B40" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="75" cy="76" rx="11" ry="7.5" fill="#F0C78A"/><path d="M70 79v3M75 80v3M80 79v3" stroke="#B97B40" stroke-width="2" stroke-linecap="round"/></g>
  </svg></div>`;

  function setTucked(v, save = true) {
    tucked = v; ball.classList.toggle('tucked', v); peek.hidden = !v;
    if (save) try { localStorage.setItem(KEY, v ? 'tucked' : 'open'); } catch (e) { /* ignora */ }
    clearInterval(peekTimer);
    if (v) { const go = () => { peek.classList.remove('out'); void peek.offsetWidth; peek.classList.add('out'); }; setTimeout(go, 1200); peekTimer = setInterval(go, 14000); }
  }

  function refresh() {
    if (!ball) return;
    const n = unread().length;
    const b = ball.querySelector('.cb-badge'); b.hidden = !n; b.textContent = n;
    ball.classList.toggle('has-new', !!n);
  }

  function init() {
    ball = document.createElement('button');
    ball.id = 'chatBall'; ball.className = 'chatball'; ball.setAttribute('aria-label', 'Chat di casa');
    ball.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/><path d="M8.5 11.2h.01M12 11.2h.01M15.5 11.2h.01" stroke-width="2.6"/></svg><span class="cb-badge" hidden></span>`;
    peek = document.createElement('div'); peek.className = 'chpeek'; peek.hidden = true; peek.innerHTML = peekSVG;
    document.body.append(peek, ball);
    // trascina a destra per nascondere a metà, a sinistra per riportarla; tocco = apri
    let x0 = 0, y0 = 0, moved = false;
    ball.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; moved = false; ball.setPointerCapture(e.pointerId); });
    ball.addEventListener('pointermove', e => {
      if (!ball.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 6) { moved = true; ball.style.transform = `translateX(${Math.max(-40, Math.min(60, dx + (tucked ? 30 : 0)))}px)`; }
    });
    ball.addEventListener('pointerup', e => {
      const dx = e.clientX - x0; ball.style.transform = '';
      if (moved) { if (dx > 24) setTucked(true); else if (dx < -24) setTucked(false); return; }
      if (tucked) return setTucked(false);
      open();
    });
    peek.onclick = () => setTucked(false);
    let st = null; try { st = localStorage.getItem(KEY); } catch (e) { /* ignora */ }
    setTucked(st === 'tucked', false);
    refresh();
  }

  // avviso automatico (faccenda fatta, promemoria fatto...): resta nello storico della chat
  async function event(text, to) {
    const my = meId(); const dest = (to || (S.profiles || []).map(p => p.id)).filter(id => id && id !== my);
    if (!dest.length) return;
    const m = { id: DB.uid(), kind: 'event', text, sticker: null, from: my, to: [...new Set(dest)], at: new Date().toISOString(), readBy: [my] };
    await DB.put('messages', m); S.messages = [...(S.messages || []), m]; refresh();
  }

  function bubble(m) {
    const my = meId();
    if (m.kind === 'event') {
      const t = new Date(m.at);
      return `<div class="msg-event"><span>${icon('check')}${esc(m.text)}<small>${t.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} ${t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</small></span></div>`;
    } const mine = m.from === my; const au = person(m.from);
    const to = m.to === 'all' ? '' : m.to.filter(id => id !== my).map(id => (person(id) || {}).name).filter(Boolean).join(', ');
    const t = new Date(m.at); const today = ymd(new Date()) === ymd(t);
    const when = (today ? '' : t.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ' ') + t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    return `<div class="msg ${mine ? 'me' : ''} ${m.sticker ? 'stk' : ''}">
      ${mine ? '' : `<div class="mav">${avatarHTML(au, 30)}</div>`}
      <div class="mbox">${m.sticker ? Sticker(m.sticker, 104) : `<p>${esc(m.text)}</p>`}
        <span class="mmeta">${mine ? (to ? 'a ' + esc(to) + ' · ' : '') : esc(au ? au.name : '') + (to && m.to.length > 1 ? ' a ' + esc(to) : '') + ' · '}${when}</span></div>
    </div>`;
  }

  function open() {
    const my = meId(); const others = (S.profiles || []).filter(p => p.id !== my);
    let sel = null; // null = tutti
    const draw = () => {
      const list = visible();
      openSheet(`
        <div class="sheet-head"><div><h3>Chat di casa</h3><p class="lead">${others.length ? 'Piccoli messaggi da trovare quando aprite l’app.' : 'Con una sola persona in casa diventa un blocco note.'}</p></div>${ch('love', 'heart', 84)}</div>
        <div class="chatlog" id="chatlog">${list.length ? list.map(bubble).join('') : `<div class="empty" style="padding:10px 0"><span>Ancora nessun messaggio. Scrivi qualcosa di carino.</span></div>`}</div>
        <div class="chatto" ${others.length < 1 ? 'hidden' : ''}><span>A</span>
          <div class="chips" id="c-to">${others.length > 1 ? `<button type="button" class="chip ${!sel ? 'on' : ''}" data-to="all">Tutti</button>` : ''}${others.map(p => `<button type="button" class="chip ${(sel ? sel.includes(p.id) : others.length === 1) ? 'on' : ''}" data-to="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>
        <div class="stickers">${STICKERS.map(([m, l]) => `<button type="button" data-stk="${m}" aria-label="Adesivo: ${l}">${Sticker(m, 54)}<small>${l}</small></button>`).join('')}</div>
        <div class="chatin"><input id="c-text" placeholder="Scrivi un messaggio" maxlength="400" enterkeyhint="send"><button class="round dark" id="c-send" aria-label="Invia"><svg class="ico" viewBox="0 0 24 24"><path d="M4 12 20 4l-5 16-3.5-6.5z"/><path d="m11.5 13.5 8.5-9.5"/></svg></button></div>`, sh => {
        const log = sh.querySelector('#chatlog'); log.scrollTop = log.scrollHeight;
        sh.querySelectorAll('[data-to]').forEach(b => b.onclick = () => {
          if (b.dataset.to === 'all') sel = null;
          else { sel = sel ? (sel.includes(b.dataset.to) ? sel.filter(x => x !== b.dataset.to) : [...sel, b.dataset.to]) : [b.dataset.to]; if (!sel.length || sel.length === others.length) sel = null; }
          sh.querySelectorAll('[data-to]').forEach(x => x.classList.toggle('on', x.dataset.to === 'all' ? !sel : sel ? sel.includes(x.dataset.to) : others.length === 1));
        });
        const send = async (text, sticker) => {
          const m = { id: DB.uid(), text: text || '', sticker: sticker || null, from: my, to: sel ? sel.slice() : 'all', at: new Date().toISOString(), readBy: [my] };
          await DB.put('messages', m); S.messages = [...(S.messages || []), m];
          const keep = sel; draw(); sel = keep;
        };
        const inp = sh.querySelector('#c-text');
        sh.querySelector('#c-send').onclick = () => { const t = inp.value.trim(); if (t) send(t); };
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const t = inp.value.trim(); if (t) send(t); } };
        sh.querySelectorAll('[data-stk]').forEach(b => b.onclick = () => send('', b.dataset.stk));
      });
    };
    draw();
    markRead();
  }

  async function markRead() {
    const my = meId();
    for (const m of unread()) { m.readBy = [...(m.readBy || []), my]; await DB.put('messages', m); }
    refresh();
  }

  // all'apertura: se ci sono messaggi nuovi, la pallina li annuncia
  function announce() {
    const u = unread(); if (!u.length) return;
    const last = u[u.length - 1]; const au = person(last.from);
    if (tucked) setTucked(false, false);
    ball.classList.add('wiggle'); setTimeout(() => ball.classList.remove('wiggle'), 2400);
    const pop = document.createElement('button');
    pop.className = 'chatpop';
    pop.innerHTML = `${avatarHTML(au, 28)}<span>${last.kind === 'event' ? '' : `<b>${esc(au ? au.name : 'Messaggio')}</b> `}${last.sticker ? 'ti ha mandato un adesivo' : esc(last.text.length > 60 ? last.text.slice(0, 60) + '…' : last.text)}</span>`;
    pop.onclick = () => { pop.remove(); open(); };
    document.body.append(pop);
    setTimeout(() => pop.classList.add('gone'), 6000); setTimeout(() => pop.remove(), 6600);
  }
  return { init, refresh, open, unread, announce, event };
})();
