// Cheddy: la mascotte di SBIRULAPP, un cucciolo color miele in stile cartoon.
// cheddy({ mood, prop, size }) restituisce un SVG.
// mood: happy | excited | worried | sleepy | thinking | wink | love
// prop: basket | sparkles | coin | search | heart | note | none
const Cheddy = (() => {
  const C = {
    fur: '#DDA65E', furDark: '#C2854A', ear: '#B4743A', muzzle: '#F2D3A1',
    ink: '#2A1E17', blush: '#F59E8B', tongue: '#F27C7C', white: '#FFFFFF'
  };

  function eyes(mood) {
    const L = 80, R = 120, Y = 86;
    const dot = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="8.5" fill="${C.ink}"/><circle cx="${x + 2.6}" cy="${y - 3.2}" r="2.6" fill="${C.white}"/><circle cx="${x - 2.2}" cy="${y + 3}" r="1.1" fill="${C.white}" opacity=".8"/>`;
    const arc = (x, y, up = true) => `<path d="M${x - 8} ${y + (up ? 2 : -2)} Q${x} ${y + (up ? -8 : 8)} ${x + 8} ${y + (up ? 2 : -2)}" stroke="${C.ink}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    const heart = (x, y) => `<path d="M${x} ${y + 7} C${x - 12} ${y - 1} ${x - 7} ${y - 11} ${x} ${y - 4} C${x + 7} ${y - 11} ${x + 12} ${y - 1} ${x} ${y + 7}Z" fill="#E5484D"/>`;
    switch (mood) {
      case 'excited': return arc(L, Y) + arc(R, Y);
      case 'sleepy': return arc(L, Y + 2, false) + arc(R, Y + 2, false);
      case 'wink': return dot(L, Y) + arc(R, Y);
      case 'love': return heart(L, Y) + heart(R, Y);
      case 'hungry': case 'worried': return dot(L, Y + 1) + dot(R, Y + 1) +
        `<path d="M${L - 10} ${Y - 16} L${L + 6} ${Y - 12}" stroke="${C.furDark}" stroke-width="3.4" stroke-linecap="round"/><path d="M${R + 10} ${Y - 16} L${R - 6} ${Y - 12}" stroke="${C.furDark}" stroke-width="3.4" stroke-linecap="round"/>`;
      case 'thinking': return `<ellipse cx="${L}" cy="${Y}" rx="7.5" ry="8.5" fill="${C.ink}"/><circle cx="${L + 3.5}" cy="${Y - 4}" r="2.6" fill="${C.white}"/><ellipse cx="${R}" cy="${Y}" rx="7.5" ry="8.5" fill="${C.ink}"/><circle cx="${R + 3.5}" cy="${Y - 4}" r="2.6" fill="${C.white}"/>` +
        `<path d="M${R - 9} ${Y - 17} Q${R} ${Y - 22} ${R + 9} ${Y - 16}" stroke="${C.furDark}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
      default: return dot(L, Y) + dot(R, Y);
    }
  }

  function mouth(mood) {
    const base = `<path d="M100 109 V114" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`;
    switch (mood) {
      case 'excited': case 'love':
        return base + `<path d="M86 114 Q100 134 114 114 Z" fill="${C.ink}"/><path d="M92 122 Q100 132 108 122 Q100 118 92 122Z" fill="${C.tongue}"/>`;
      case 'hungry':
        return base + `<g class="ch-shut"><path d="M88 114 Q94 121 100 114 Q106 121 112 114" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path class="ch-drool" d="M108 118 q3 8 0 11 q-3 -3 0 -11Z" fill="#9AD8FF"/></g>` +
          `<g class="ch-chomp"><path d="M84 114 Q100 140 116 114 Z" fill="${C.ink}"/><path d="M88 115 l3 5 l3 -5 M106 115 l3 5 l3 -5" fill="#fff"/><path d="M93 125 Q100 133 107 125 Q100 121 93 125Z" fill="${C.tongue}"/></g>`;
      case 'worried':
        return base + `<path d="M90 121 Q95 116 100 119 Q105 116 110 121" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case 'sleepy':
        return base + `<ellipse cx="100" cy="119" rx="4" ry="4.5" fill="${C.ink}"/>`;
      case 'thinking':
        return base + `<path d="M94 118 Q101 116 108 119" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      default:
        return base + `<path d="M88 114 Q94 121 100 114 Q106 121 112 114" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }

  function prop(p) {
    switch (p) {
      case 'basket': return `<g transform="translate(118 138)">
        <path d="M8 14 Q30 -16 52 14" stroke="#8B5CF6" stroke-width="5" fill="none" stroke-linecap="round"/>
        <rect x="0" y="12" width="60" height="38" rx="12" fill="#A78BFA"/>
        <path d="M14 20 V42 M30 20 V42 M46 20 V42" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>
        <circle cx="16" cy="12" r="8" fill="#FB923C"/><circle cx="34" cy="9" r="8" fill="#F43F5E"/><rect x="40" y="0" width="9" height="16" rx="3" fill="#38BDF8"/></g>
        <ellipse cx="128" cy="162" rx="10" ry="8" fill="${C.fur}"/>`;
      case 'coin': return `<g transform="translate(130 128)"><circle cx="22" cy="22" r="22" fill="#FBBF24"/><circle cx="22" cy="22" r="16" fill="none" stroke="#F59E0B" stroke-width="3"/><text x="22" y="29" font-family="Outfit, sans-serif" font-size="20" font-weight="700" fill="#B45309" text-anchor="middle">€</text></g><ellipse cx="132" cy="172" rx="10" ry="8" fill="${C.fur}"/>`;
      case 'search': return `<g transform="translate(124 128)"><circle cx="22" cy="20" r="17" fill="#E0F2FE" fill-opacity=".8" stroke="#2563EB" stroke-width="6"/><path d="M34 33 L50 50" stroke="#2563EB" stroke-width="8" stroke-linecap="round"/></g><ellipse cx="134" cy="160" rx="10" ry="8" fill="${C.fur}"/>`;
      case 'note': return `<g transform="translate(122 126) rotate(8)"><rect width="46" height="56" rx="8" fill="#fff" stroke="#C4B5FD" stroke-width="3"/><path d="M10 16 H36 M10 27 H36 M10 38 H26" stroke="#A78BFA" stroke-width="3.5" stroke-linecap="round"/></g><ellipse cx="130" cy="162" rx="10" ry="8" fill="${C.fur}"/>`;
      case 'chef': return `<g transform="rotate(-6 100 40)"><path d="M70 46 C58 46 56 22 74 22 C76 8 98 4 104 16 C112 4 136 10 132 26 C146 28 142 48 130 46 Z" fill="#fff" stroke="#E4E0F2" stroke-width="2"/><rect x="72" y="40" width="58" height="14" rx="5" fill="#fff" stroke="#E4E0F2" stroke-width="2"/></g>
        <g transform="translate(122 140)"><ellipse cx="22" cy="20" rx="24" ry="9" fill="#7C6AE6"/><path d="M-2 18 Q22 46 46 18" fill="#A78BFA"/><rect x="44" y="14" width="22" height="7" rx="3.5" fill="#5B4BC4"/><circle cx="14" cy="16" r="5" fill="#FB923C"/><circle cx="28" cy="14" r="4" fill="#4CC38A"/></g><ellipse cx="128" cy="164" rx="10" ry="8" fill="${C.fur}"/>`;
      case 'heart': return `<path d="M150 64 C134 52 140 36 152 42 C164 36 170 52 154 64 Z" fill="#F43F5E" opacity=".9"/>`;
      case 'sparkles': return ['M38 46', 'M160 36', 'M168 112'].map((m, i) => {
        const s = [10, 8, 6][i]; const [x, y] = m.slice(1).split(' ').map(Number);
        return `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z" fill="${['#FB923C', '#8B5CF6', '#38BDF8'][i]}"/>`;
      }).join('');
      case 'zzz': return `<text x="150" y="52" font-family="Outfit, sans-serif" font-weight="700" font-size="20" fill="#8B5CF6" opacity=".8">z</text><text x="164" y="36" font-family="Outfit, sans-serif" font-weight="700" font-size="14" fill="#8B5CF6" opacity=".6">z</text>`;
      default: return '';
    }
  }

  return function cheddy({ mood = 'happy', prop: p = 'none', size = 120, label = 'Cheddy' } = {}) {
    const tilt = mood === 'thinking' ? -6 : mood === 'excited' ? 4 : mood === 'worried' ? -3 : 0;
    return `<svg class="cheddy m-${mood}" width="${size}" height="${size}" viewBox="0 0 200 200" role="img" aria-label="${label}">
  <ellipse cx="100" cy="188" rx="58" ry="7" fill="#1E1B2E" opacity=".08"/>
  <!-- corpo e zampe -->
  <g class="ch-body">
  <path d="M52 182 C46 140 64 118 100 118 C136 118 154 140 148 182 Z" fill="${C.fur}"/>
  <path d="M84 132 C88 150 112 150 116 132 C112 140 88 140 84 132Z" fill="${C.muzzle}" opacity=".7"/>
  <rect x="70" y="150" width="24" height="36" rx="12" fill="${C.fur}"/><rect x="106" y="150" width="24" height="36" rx="12" fill="${C.fur}"/>
  <path d="M74 182 H90 M110 182 H126" stroke="${C.furDark}" stroke-width="2" opacity=".5" stroke-linecap="round"/>
  <g class="ch-tail"><ellipse cx="150" cy="170" rx="14" ry="10" fill="${C.furDark}" transform="rotate(-30 150 170)"/></g>
  </g>
  <g class="ch-head"><g transform="rotate(${tilt} 100 90)">
    <!-- orecchie -->
    <path class="ch-ear-l" d="M52 52 C30 52 22 86 32 112 C38 126 54 122 58 108 C62 92 66 64 52 52Z" fill="${C.ear}"/>
    <path class="ch-ear-r" d="M148 52 C170 52 178 86 168 112 C162 126 146 122 142 108 C138 92 134 64 148 52Z" fill="${C.ear}"/>
    <!-- testa -->
    <ellipse cx="100" cy="88" rx="56" ry="50" fill="${C.fur}"/>
    <path d="M70 46 C84 36 116 36 130 46 C116 42 84 42 70 46Z" fill="${C.furDark}" opacity=".35"/>
    <ellipse cx="100" cy="110" rx="30" ry="23" fill="${C.muzzle}"/>
    <ellipse cx="68" cy="106" rx="9" ry="6" fill="${C.blush}" opacity="${mood === 'worried' || mood === 'hungry' ? 0.2 : 0.45}"/>
    <ellipse cx="132" cy="106" rx="9" ry="6" fill="${C.blush}" opacity="${mood === 'worried' ? 0.2 : 0.45}"/>
    <g class="ch-eyes">${eyes(mood)}</g>
    <ellipse cx="100" cy="101" rx="12" ry="8.5" fill="${C.ink}"/>
    <ellipse cx="96" cy="98" rx="4" ry="2.4" fill="${C.white}" opacity=".7"/>
    ${mouth(mood)}
    ${mood === 'worried' ? `<path d="M150 70 q4 8 0 12 q-4 -4 0 -12Z" fill="#7DD3FC"/>` : ''}
  </g></g>
  <g class="ch-prop">${prop(p)}</g>
</svg>`;
  };
})();
