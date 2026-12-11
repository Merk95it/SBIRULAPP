// Cheddy alla finestra: nel riquadro grande di ogni sezione Cheddy è affacciato,
// con le zampe appoggiate sul bordo in basso, e fa qualcosa di diverso per ogni schermata.
const ChScene = (() => {
  const C = { fur: '#DDA65E', furLight: '#F0C78A', furDark: '#B97B40', ear: '#A9692F', muzzle: '#F6DDB0', ink: '#2A1E17', blush: '#F59E8B', tongue: '#F27C7C' };
  const defs = `<defs>
    <radialGradient id="chs-head" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="${C.furLight}"/><stop offset=".55" stop-color="${C.fur}"/><stop offset="1" stop-color="${C.furDark}"/></radialGradient>
    <radialGradient id="chs-ear" cx="40%" cy="20%" r="90%"><stop offset="0" stop-color="#C98442"/><stop offset="1" stop-color="#8E5525"/></radialGradient>
    <radialGradient id="chs-muz" cx="45%" cy="30%" r="70%"><stop offset="0" stop-color="#FFF1D6"/><stop offset="1" stop-color="#E9C48C"/></radialGradient>
    <linearGradient id="chs-paw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.fur}"/><stop offset=".7" stop-color="${C.furLight}"/><stop offset="1" stop-color="#E7B472"/></linearGradient>
    <linearGradient id="chs-arm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.furDark}"/><stop offset=".45" stop-color="${C.fur}"/><stop offset="1" stop-color="${C.furDark}"/></linearGradient>
    <radialGradient id="chs-nose" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#5A4536"/><stop offset="1" stop-color="${C.ink}"/></radialGradient>
  </defs>`;

  function eyes(m) {
    const eye = x => `<g class="s-eye"><ellipse cx="${x}" cy="88" rx="8" ry="9.5" fill="${C.ink}"/><g class="s-pupil"><circle cx="${x + 2.8}" cy="84.5" r="2.9" fill="#fff"/><circle cx="${x - 2.2}" cy="91.5" r="1.2" fill="#fff" opacity=".8"/></g></g>`;
    const shut = x => `<path d="M${x - 8} 88 Q${x} 95 ${x + 8} 88" stroke="${C.ink}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    const happy = x => `<path d="M${x - 8} 90 Q${x} 80 ${x + 8} 90" stroke="${C.ink}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    if (m === 'sleep') return shut(80) + shut(120);
    if (m === 'joy') return happy(80) + happy(120);
    let s = `<g class="s-eyes">${eye(80)}${eye(120)}</g>`;
    if (m === 'hungry' || m === 'worried') s += `<path d="M68 72 L86 77" stroke="${C.furDark}" stroke-width="3.4" stroke-linecap="round"/><path d="M132 72 L114 77" stroke="${C.furDark}" stroke-width="3.4" stroke-linecap="round"/>`;
    return s;
  }
  function mouth(m) {
    const base = `<path d="M100 112 V117" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`;
    const smile = `<path d="M88 117 Q94 124 100 117 Q106 124 112 117" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const open = `<g class="s-chomp"><path d="M84 117 Q100 142 116 117 Z" fill="${C.ink}"/><path d="M88 118 l3 5 l3 -5 M106 118 l3 5 l3 -5" fill="#fff"/><path d="M93 128 Q100 136 107 128 Q100 124 93 128Z" fill="${C.tongue}"/></g>`;
    if (m === 'hungry') return base + `<g class="s-shut">${smile}<path d="M108 121 q3 8 0 11 q-3 -3 0 -11Z" fill="#9AD8FF" class="s-drool"/></g>` + open;
    if (m === 'sleep') return base + `<ellipse cx="100" cy="121" rx="3.5" ry="4" fill="${C.ink}"/>`;
    if (m === 'joy') return base + `<path d="M86 117 Q100 136 114 117 Z" fill="${C.ink}"/><path d="M92 125 Q100 134 108 125 Q100 121 92 125Z" fill="${C.tongue}"/>`;
    if (m === 'worried') return base + `<path d="M90 124 Q95 119 100 122 Q105 119 110 124" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return base + smile;
  }
  const hat = `<g class="s-hat" transform="rotate(-8 100 40)"><path d="M70 50 C56 50 54 24 74 24 C76 8 100 4 106 18 C114 4 140 10 135 28 C150 30 146 52 132 50 Z" fill="#fff" stroke="#E4E0F2" stroke-width="2"/><rect x="71" y="44" width="62" height="14" rx="5" fill="#F4F1FB" stroke="#E4E0F2" stroke-width="2"/></g>`;

  // m: look | hungry | cook | joy | sleep | worried
  function svg(m, extra = '') {
    return `<svg class="chs" viewBox="0 0 200 210" role="img" aria-label="Cheddy">${defs}
      <g class="s-arms"><rect x="58" y="150" width="30" height="48" rx="15" fill="url(#chs-arm)"/><rect x="112" y="150" width="30" height="48" rx="15" fill="url(#chs-arm)"/></g>
      <g transform="translate(-8 14) scale(1.08)"><g class="s-head">
        <g class="s-ears"><path class="s-ear-l" d="M52 56 C28 54 20 90 30 118 C36 132 54 128 58 112 C62 96 66 68 52 56Z" fill="url(#chs-ear)"/>
          <path class="s-ear-r" d="M148 56 C172 54 180 90 170 118 C164 132 146 128 142 112 C138 96 134 68 148 56Z" fill="url(#chs-ear)"/></g>
        <ellipse cx="100" cy="94" rx="57" ry="51" fill="url(#chs-head)"/>
        <ellipse cx="82" cy="64" rx="22" ry="10" fill="#fff" opacity=".16" transform="rotate(-18 82 64)"/>
        <g class="s-face">
          <ellipse cx="100" cy="114" rx="31" ry="23" fill="url(#chs-muz)"/>
          <ellipse cx="66" cy="110" rx="9" ry="6" fill="${C.blush}" opacity=".45"/><ellipse cx="134" cy="110" rx="9" ry="6" fill="${C.blush}" opacity=".45"/>
          ${eyes(m)}
          <ellipse cx="100" cy="104" rx="12.5" ry="9" fill="url(#chs-nose)"/><ellipse cx="96" cy="101" rx="4" ry="2.2" fill="#fff" opacity=".65"/>
          ${mouth(m)}
        </g>
        ${m === 'cook' ? hat : ''}
      </g></g>
      <g class="s-paws">
        <g class="s-paw-l"><ellipse cx="73" cy="196" rx="19" ry="12" fill="url(#chs-paw)"/><path d="M66 199 v6 M73 200 v7 M80 199 v6" stroke="${C.furDark}" stroke-width="2.2" stroke-linecap="round" opacity=".55"/></g>
        <g class="s-paw-r"><ellipse cx="127" cy="196" rx="19" ry="12" fill="url(#chs-paw)"/><path d="M120 199 v6 M127 200 v7 M134 199 v6" stroke="${C.furDark}" stroke-width="2.2" stroke-linecap="round" opacity=".55"/></g>
      </g>
      ${extra}
    </svg>`;
  }

  const spoon = `<g class="s-spoon"><rect x="146" y="120" width="7" height="52" rx="3.5" fill="#8B6A4E" transform="rotate(24 150 170)"/><ellipse cx="166" cy="124" rx="11" ry="8" fill="#9C7A5C" transform="rotate(24 166 124)"/><ellipse cx="166" cy="123" rx="7" ry="4.5" fill="#E2483F" transform="rotate(24 166 123)"/></g>`;
  const zzz = `<g class="s-zzz" font-family="Outfit, sans-serif" font-weight="700" fill="#8B5CF6"><text x="150" y="56" font-size="22">z</text><text x="166" y="38" font-size="15">z</text><text x="178" y="24" font-size="11">z</text></g>`;

  // oggetti appoggiati sul vetro o sul davanzale (dentro il riquadro)
  const splat = `<svg class="x-splat" viewBox="0 0 80 80" aria-hidden="true"><path d="M40 10c6 0 8 8 13 9s12-4 15 2-4 10-2 15 9 9 5 15-11 2-14 7 0 12-7 13-8-7-13-8-11 5-15-1 3-10 1-15-9-7-5-13 10-3 12-8 4-16 10-16z" fill="#E2483F" opacity=".82"/><path d="M27 58c-1 6 0 13 3 13s3-8 1-13z M52 60c0 5 1 9 3 9s2-6 0-9z" fill="#E2483F" opacity=".75"/><ellipse cx="33" cy="30" rx="7" ry="4" fill="#fff" opacity=".35"/></svg>`;
  const tomato = `<svg class="x-sill x-tomato" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="37" rx="14" ry="3" fill="#000" opacity=".12"/><circle cx="20" cy="22" r="14" fill="#E9483E"/><ellipse cx="14" cy="16" rx="5" ry="3" fill="#fff" opacity=".45"/><path d="M20 9l-6-3 4 4-7 1 7 2-3 5 5-4 5 4-3-5 7-2-7-1 4-4z" fill="#3E9E62"/></svg>`;
  const basket = `<svg class="x-sill x-basket" viewBox="0 0 60 56" aria-hidden="true"><ellipse cx="30" cy="53" rx="24" ry="3" fill="#000" opacity=".12"/><g class="x-carrot"><path d="M37 26l8-22 3 2-6 21z" fill="#F08A2E"/><path d="M46 4l2-4 2 5 4-2-3 5z" fill="#3E9E62"/></g><circle cx="20" cy="24" r="8" fill="#F43F5E"/><path d="M8 26 Q30 -4 52 26" stroke="#8B5CF6" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="4" y="24" width="52" height="28" rx="10" fill="#A78BFA"/><path d="M16 30v16M30 30v16M44 30v16" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/></svg>`;
  const coin = `<div class="x-sill x-coin" aria-hidden="true"><i><b>€</b></i></div>`;
  const fog = `<svg class="x-fog" viewBox="0 0 90 70" aria-hidden="true"><ellipse cx="45" cy="35" rx="42" ry="32" fill="#fff" opacity=".55" class="x-fogcloud"/><path class="x-fogheart" d="M45 52 C24 38 28 18 40 22 C44 23 45 27 45 29 C45 27 46 23 50 22 C62 18 66 38 45 52Z" fill="none" stroke="rgba(120,100,200,.75)" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  const bite = `<div class="x-bite" aria-hidden="true"><i></i><i></i><i></i></div><div class="x-crumbs" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  const growl = `<svg class="x-growl" viewBox="0 0 40 30" aria-hidden="true"><path d="M4 8q6-6 12 0t12 0 M8 20q6-6 12 0t12 0" stroke="#B97B40" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;

  // sceglie la scena in base alla schermata e allo stato della casa (Cheddy 2D intero)
  function pick(tab) {
    const h = new Date().getHours();
    if (h >= 23 || h < 6) return { mood: 'sleepy', prop: 'zzz', kind: 'sleep' };
    if (tab === 'pantry') {
      const out = (S.items || []).filter(i => i.status === 'out').length;
      if (out) return { mood: 'hungry', prop: 'none', kind: 'hungry', glass: bite + growl };
      return { mood: 'happy', prop: 'heart', kind: 'look' };
    }
    if (tab === 'recipes') return { mood: 'happy', prop: 'chef', kind: 'cook', glass: splat + tomato };
    if (tab === 'list') return { mood: 'happy', prop: 'basket', kind: 'shop' };
    if (tab === 'calendar') return { mood: 'love', prop: 'none', kind: 'fog', glass: fog };
    if (tab === 'todo') return { mood: 'thinking', prop: 'note', kind: 'look' };
    if (tab === 'more') {
      const over = typeof EXP_CATS !== 'undefined' && EXP_CATS.some(([id]) => S.budgets[id] && (typeof visibleExpenses === 'function' ? visibleExpenses() : S.expenses || []).filter(e => e.category === id && e.date.slice(0, 7) === ymd(new Date()).slice(0, 7)).reduce((s, e) => s + e.amount, 0) > S.budgets[id]);
      return { mood: over ? 'worried' : 'happy', prop: 'coin', kind: over ? 'look' : 'money' };
    }
    return { mood: 'happy', prop: 'none', kind: 'look' };
  }

  function mount() {
    const hero = document.querySelector('#view .hero'); if (!hero) return;
    const old = hero.querySelector(':scope > .cheddy'); if (!old) return;
    const sc = pick(S.tab === 'list' && S.shopView === 'pantry' ? 'pantry' : S.tab);
    const size = Number(old.getAttribute('width')) || 150;
    const div = document.createElement('div');
    div.className = `chflat k-${sc.kind}`;
    div.innerHTML = Cheddy({ mood: sc.mood, prop: sc.prop, size, label: 'Cheddy' });
    old.replaceWith(div);
    hero.classList.add('haswin', `w-${sc.kind}`);
    if (sc.glass) hero.insertAdjacentHTML('beforeend', `<div class="glass-fx">${sc.glass}</div>`);
  }
  return { svg, mount };
})();
