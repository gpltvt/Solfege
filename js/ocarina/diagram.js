// Dessin de l'ocarina 12 trous (SVG), vu de dessus comme dans la notice :
// les 10 trous du dessus sur le corps, les 2 trous des pouces sous l'embouchure.
// Mode cliquable : chaque clic ouvre ou bouche un trou (exercice « forme le doigté »).

import { HOLES, HALF_HOLES } from './fingerings.js';

const NS = 'http://www.w3.org/2000/svg';
// Position et rayon de chaque trou dans un repère de 120 × 72.
const GEOMETRY = {
  Lp: [14, 30, 5.2], Lr: [26, 22, 5.2], Lm: [39, 17, 5.2], Li: [51, 24, 5.2],
  Ri: [69, 24, 5.2], Rm: [81, 17, 5.2], Rr: [94, 22, 5.2], Rp: [106, 30, 5.2],
  Ls: [41, 29, 2.8], Rs: [83, 29, 2.8],
  Lt: [44, 62, 4.6], Rt: [76, 62, 4.6],
};
const BODY = 'M6 36 C2 22 18 8 40 6 C52 5 56 9 60 9 C64 9 68 5 80 6 C102 8 118 22 114 36 C110 46 86 46 70 44 L68 52 L52 52 L50 44 C34 46 10 46 6 36 Z';

const el = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

// states : { Lp: 'closed' | 'half' | 'open', ... }. options.size : largeur en px ; options.onToggle(id) : mode cliquable.
export function ocarinaSVG(states, { size = 120, label = '', onToggle = null, muted = false } = {}) {
  const svg = el('svg', { viewBox: '0 0 120 72', width: size, height: Math.round(size * 0.6), class: `ocarina${muted ? ' muted' : ''}` });
  svg.setAttribute('role', onToggle ? 'group' : 'img');
  svg.setAttribute('aria-label', label || describe(states));
  svg.append(el('path', { d: BODY, class: 'oc-body' }));

  for (const hole of HOLES) {
    const [cx, cy, r] = GEOMETRY[hole.id];
    const state = states[hole.id] ?? 'open';
    const g = el('g', { class: `oc-hole oc-${hole.kind}`, 'data-hole': hole.id, 'data-state': state });
    g.append(el('circle', { cx, cy, r, class: 'oc-ring' }));
    if (state === 'closed') g.append(el('circle', { cx, cy, r, class: 'oc-fill' }));
    if (state === 'half') g.append(el('path', { d: `M${cx} ${cy - r} A${r} ${r} 0 0 0 ${cx} ${cy + r} Z`, class: 'oc-fill' }));
    const title = el('title');
    title.textContent = `${hole.label} : ${state === 'closed' ? 'bouché' : state === 'half' ? 'à moitié' : 'ouvert'}`;
    g.append(title);

    if (onToggle) {
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', title.textContent);
      g.append(el('circle', { cx, cy, r: Math.max(r + 3, 7), class: 'oc-hit' }));
      g.addEventListener('click', () => onToggle(hole.id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(hole.id); }
      });
    }
    svg.append(g);
  }
  return svg;
}

// Cycle d'un trou dans le mode cliquable : ouvert -> bouché (-> à moitié pour l'auriculaire droit) -> ouvert.
export function nextState(id, state) {
  if (state === 'open') return 'closed';
  if (state === 'closed' && HALF_HOLES.has(id)) return 'half';
  return 'open';
}

function describe(states) {
  const closed = HOLES.filter((h) => states[h.id] === 'closed').map((h) => h.label);
  const half = HOLES.filter((h) => states[h.id] === 'half').map((h) => h.label);
  if (closed.length === 0 && half.length === 0) return 'Doigté : tous les trous ouverts';
  return `Doigté : ${closed.length} trou(s) bouché(s) : ${closed.join(', ')}${half.length ? `. À moitié : ${half.join(', ')}` : ''}`;
}

// Version texte du SVG (pour l'insérer dans la partition de l'éditeur, dessinée par VexFlow).
export function ocarinaGroup(states, x, y, width) {
  const scale = width / 120;
  const g = el('g', { transform: `translate(${x - width / 2} ${y}) scale(${scale})`, class: 'ocarina-mini' });
  const svg = ocarinaSVG(states);
  [...svg.childNodes].forEach((child) => g.append(child));
  return g;
}
