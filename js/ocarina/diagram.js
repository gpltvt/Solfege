// Dessin de l'ocarina 12 trous (SVG), vu de dessus comme dans la notice :
// les 10 trous du dessus sur le corps, les 2 trous des pouces sous l'embouchure.
// Mode cliquable : chaque clic ouvre ou bouche un trou (exercice « forme le doigté »).

import { HOLES, HALF_HOLES } from './fingerings.js';

const NS = 'http://www.w3.org/2000/svg';
// Position et rayon de chaque trou, recopiés du dessin de la notice (repère de 345 × 255).
const GEOMETRY = {
  Li: [50, 150, 10.5], Lm: [95, 135, 10.5], Lr: [138, 112, 10.5], Lp: [160, 75, 10.5],
  Ri: [192, 120, 10.5], Rm: [222, 90, 10.5], Rr: [258, 62, 10.5], Rp: [298, 44, 7.5],
  Ls: [116, 160, 6.5], Rs: [205, 70, 6.5],
  Lt: [78, 215, 10], Rt: [196, 203, 10],
};
const VIEW = { w: 345, h: 255 };
const BODY = 'M18 160 C24 112 150 58 298 24 C338 16 346 40 324 58 C286 92 232 128 172 176 L168 238 C162 247 124 247 118 238 L112 184 C76 186 22 190 18 160 Z';
const BAND = 'M113 186 L171 180 L170 204 L115 207 Z';

const el = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

// states : { Lp: 'closed' | 'half' | 'open', ... }. options.size : largeur en px ; options.onToggle(id) : mode cliquable.
export function ocarinaSVG(states, { size = 120, label = '', onToggle = null, muted = false } = {}) {
  const svg = el('svg', { viewBox: `0 0 ${VIEW.w} ${VIEW.h}`, width: size, height: Math.round((size * VIEW.h) / VIEW.w), class: `ocarina${muted ? ' muted' : ''}` });
  svg.setAttribute('role', onToggle ? 'group' : 'img');
  svg.setAttribute('aria-label', label || describe(states));
  svg.append(el('path', { d: BODY, class: 'oc-body' }), el('path', { d: BAND, class: 'oc-band' }));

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
      g.append(el('circle', { cx, cy, r: Math.max(r + 6, 14), class: 'oc-hit' }));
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

// Groupe SVG (pour l'insérer dans la partition de l'éditeur, dessinée par VexFlow).
export function ocarinaGroup(states, x, y, width) {
  const scale = width / VIEW.w;
  const g = el('g', { transform: `translate(${x - width / 2} ${y}) scale(${scale})`, class: 'ocarina-mini' });
  const svg = ocarinaSVG(states);
  [...svg.childNodes].forEach((child) => g.append(child));
  return g;
}
