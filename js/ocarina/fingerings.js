// Doigtés de l'ocarina 12 trous en Do (alto C, doigté « asiatique », comme la notice Deekec).
// Sans dépendance au navigateur : testable seul.
//
// Les notes sont écrites comme dans la notice : le Do grave est le Do central (c/4, sur la petite ligne sous la portée).
// L'ocarina alto sonne une octave plus haut que ce qui est écrit (le Do grave sonne c/5).
//
// Pour corriger un doigté, il suffit de modifier la table FINGERINGS ci-dessous.

import { midiNumber, parsePitch, LETTERS } from '../music.js';

// Les 12 trous. side : main gauche (L) ou droite (R) ; kind : front (dessus), sub (petit trou), thumb (dessous).
export const HOLES = [
  { id: 'Lp', label: 'auriculaire gauche', kind: 'front' },
  { id: 'Lr', label: 'annulaire gauche', kind: 'front' },
  { id: 'Lm', label: 'majeur gauche', kind: 'front' },
  { id: 'Li', label: 'index gauche', kind: 'front' },
  { id: 'Ri', label: 'index droit', kind: 'front' },
  { id: 'Rm', label: 'majeur droit', kind: 'front' },
  { id: 'Rr', label: 'annulaire droit', kind: 'front' },
  { id: 'Rp', label: 'auriculaire droit', kind: 'front' },
  { id: 'Ls', label: 'petit trou gauche (près du majeur gauche)', kind: 'sub' },
  { id: 'Rs', label: 'petit trou droit (près du majeur droit)', kind: 'sub' },
  { id: 'Lt', label: 'pouce gauche', kind: 'thumb' },
  { id: 'Rt', label: 'pouce droit', kind: 'thumb' },
];
export const HALF_HOLES = new Set(); // trous qu'on peut boucher à moitié (aucun sur la notice Deekec)

const LEFT = ['Lt', 'Li', 'Lm', 'Lr', 'Lp'];
const RIGHT = ['Rt', 'Ri', 'Rm', 'Rr', 'Rp'];

// spec (note écrite) -> trous bouchés. « Rp/2 » = auriculaire droit à moitié.
export const FINGERINGS = {
  // La et Si graves : absents de la notice, doigtés habituels des 12 trous (petits trous bouchés).
  'a/3': [...LEFT, ...RIGHT, 'Ls', 'Rs'],
  'b/3': [...LEFT, ...RIGHT, 'Rs'],
  'c/4': [...LEFT, ...RIGHT],
  'c/4#': [...LEFT, 'Rt', 'Ri', 'Rm', 'Rr', 'Rs'],
  'd/4': [...LEFT, 'Rt', 'Ri', 'Rm', 'Rr'],
  'd/4#': [...LEFT, 'Rt', 'Ri', 'Rm', 'Rs'],
  'e/4': [...LEFT, 'Rt', 'Ri', 'Rm'],
  'f/4': [...LEFT, 'Rt', 'Ri'], // absent de la notice (oubli d'impression) : doigté habituel
  'f/4#': [...LEFT, 'Rt', 'Rr'],
  'g/4': [...LEFT, 'Rt'],
  'g/4#': ['Lt', 'Li', 'Lm', 'Lp', 'Rt', 'Rr'],
  'a/4': ['Lt', 'Li', 'Lm', 'Lp', 'Rt'],
  'a/4#': ['Lt', 'Li', 'Lp', 'Rt', 'Rr'],
  'b/4': ['Lt', 'Li', 'Lp', 'Rt'],
  'c/5': ['Lt', 'Lp', 'Rt'],
  'c/5#': ['Lp', 'Rt', 'Rr'],
  'd/5': ['Lp', 'Rt'],
  'd/5#': ['Lp', 'Rr'],
  'e/5': ['Lp'],
  'f/5': [],
};

// Un doigté sous forme d'objet : { Lp: 'closed' | 'half' | 'open', ... }
export function holeStates(spec) {
  const list = FINGERINGS[spec];
  if (!list) return null;
  const states = Object.fromEntries(HOLES.map((h) => [h.id, 'open']));
  for (const entry of list) {
    const [id, half] = entry.split('/');
    states[id] = half ? 'half' : 'closed';
  }
  return states;
}

export const sameFingering = (a, b) => HOLES.every((h) => a[h.id] === b[h.id]);

// Note écrite (avec son altération réelle) -> spec de la table, ou null si l'ocarina ne peut pas la jouer.
// Les enharmoniques sont acceptées : un si♭ utilise le doigté du la♯.
const BY_MIDI = new Map(Object.keys(FINGERINGS).map((spec) => {
  const [pitch, acc] = [spec.slice(0, 3), spec[3] ?? null];
  return [midiNumber(pitch, acc), spec];
}));
export function fingeringSpec(pitch, accidental) {
  return BY_MIDI.get(midiNumber(pitch, accidental)) ?? null;
}

export const RANGE = { low: 'a/3', high: 'f/5' };

// L'ocarina alto sonne une octave au-dessus de l'écriture.
export const OCTAVE_SHIFT = 1;
export function soundingPitch(pitch) {
  const { letter, octave } = parsePitch(pitch);
  return `${letter}/${octave + OCTAVE_SHIFT}`;
}
export const soundingMidi = (pitch, accidental) => midiNumber(pitch, accidental) + 12 * OCTAVE_SHIFT;

// Liste ordonnée de toutes les notes jouables (pour le tableau des doigtés).
export const ALL_SPECS = Object.keys(FINGERINGS).sort((a, b) => {
  const m = (s) => midiNumber(s.slice(0, 3), s[3] ?? null);
  return m(a) - m(b);
});

export { LETTERS };
