// Théorie musicale « pure » : aucune dépendance au navigateur.
// Une note est repérée par son "degré" (step) : do0 = 0, ré0 = 1, ... si0 = 6, do1 = 7, etc.
// Monter ou descendre d'un degré = passer à la ligne ou à l'interligne suivant(e).

export const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const SEMITONES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

// Durées en nombre de noires (« temps » quand le dénominateur est 4).
export const DURATIONS = { w: 4, h: 2, q: 1, 8: 0.5, 16: 0.25 };

export function parsePitch(pitch) {
  const [letter, octave] = pitch.split('/');
  return { letter, octave: Number(octave) };
}

export const pitchToStep = (pitch) => {
  const { letter, octave } = parsePitch(pitch);
  return octave * 7 + LETTERS.indexOf(letter);
};

export const stepToPitch = (step) => `${LETTERS[step % 7]}/${Math.floor(step / 7)}`;

export const MIN_STEP = pitchToStep('c/1');
export const MAX_STEP = pitchToStep('c/8');
export const clampStep = (step) => Math.min(MAX_STEP, Math.max(MIN_STEP, step));

// Pour chaque clé : la note de la ligne du haut, la hauteur d'un silence, l'octave du clavier.
export const CLEF_INFO = {
  treble: { topStep: pitchToStep('f/5'), restPitch: 'b/4', pianoOctave: 4 },
  bass: { topStep: pitchToStep('a/3'), restPitch: 'd/3', pianoOctave: 2 },
};

// Position verticale <-> degré. topLineY = ordonnée de la ligne du haut de la portée,
// spacing = distance entre deux lignes (un degré = spacing / 2).
export const yFromStep = (step, clef, topLineY, spacing) =>
  topLineY + (CLEF_INFO[clef].topStep - step) * (spacing / 2);

export const stepFromY = (y, clef, topLineY, spacing) =>
  clampStep(CLEF_INFO[clef].topStep - Math.round((y - topLineY) / (spacing / 2)));

// Durée en temps d'une note ; le point (dotted) ajoute la moitié de sa valeur.
export const noteBeats = (note) => DURATIONS[note.duration] * (note.dotted ? 1.5 : 1);

export const measureBeats = (measure) =>
  measure.notes.reduce((total, note) => total + noteBeats(note), 0);

export const measureCapacity = (ts) => (ts.beats * 4) / ts.beatType;

// Numéro MIDI (do central = 60) : permet de comparer deux notes de même son (ex. la♯ et si♭).
export function midiNumber(pitch, accidental) {
  const { letter, octave } = parsePitch(pitch);
  const offset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return 12 * (octave + 1) + SEMITONES[letter] + offset;
}

export const frequency = (pitch, accidental) =>
  440 * Math.pow(2, (midiNumber(pitch, accidental) - 69) / 12);

// Nom français d'une note : 'c/4' + '#' -> « Do♯ 4 ».
const FRENCH_NAMES = { c: 'Do', d: 'Ré', e: 'Mi', f: 'Fa', g: 'Sol', a: 'La', b: 'Si' };
export function frenchNoteName(pitch, accidental) {
  const { letter, octave } = parsePitch(pitch);
  const sign = accidental === '#' ? '♯' : accidental === 'b' ? '♭' : accidental === 'n' ? '♮' : '';
  return `${FRENCH_NAMES[letter]}${sign} ${octave}`;
}

/* ---------- Armures (altérations à la clé) ---------- */

// Les 15 armures, des bémols aux dièses. `id` est le nom de la tonalité majeure au format VexFlow ;
// chaque armure sert aussi à la tonalité mineure relative (3 demi-tons plus bas).
export const KEY_SIGNATURES = [
  { id: 'Cb', major: 'Do♭', minor: 'La♭', kind: 'flat', count: 7 },
  { id: 'Gb', major: 'Sol♭', minor: 'Mi♭', kind: 'flat', count: 6 },
  { id: 'Db', major: 'Ré♭', minor: 'Si♭', kind: 'flat', count: 5 },
  { id: 'Ab', major: 'La♭', minor: 'Fa', kind: 'flat', count: 4 },
  { id: 'Eb', major: 'Mi♭', minor: 'Do', kind: 'flat', count: 3 },
  { id: 'Bb', major: 'Si♭', minor: 'Sol', kind: 'flat', count: 2 },
  { id: 'F', major: 'Fa', minor: 'Ré', kind: 'flat', count: 1 },
  { id: 'C', major: 'Do', minor: 'La', kind: 'none', count: 0 },
  { id: 'G', major: 'Sol', minor: 'Mi', kind: 'sharp', count: 1 },
  { id: 'D', major: 'Ré', minor: 'Si', kind: 'sharp', count: 2 },
  { id: 'A', major: 'La', minor: 'Fa♯', kind: 'sharp', count: 3 },
  { id: 'E', major: 'Mi', minor: 'Do♯', kind: 'sharp', count: 4 },
  { id: 'B', major: 'Si', minor: 'Sol♯', kind: 'sharp', count: 5 },
  { id: 'F#', major: 'Fa♯', minor: 'Ré♯', kind: 'sharp', count: 6 },
  { id: 'C#', major: 'Do♯', minor: 'La♯', kind: 'sharp', count: 7 },
];

const SHARP_ORDER = ['f', 'c', 'g', 'd', 'a', 'e', 'b'];
const FLAT_ORDER = ['b', 'e', 'a', 'd', 'g', 'c', 'f'];

export const keyInfo = (id) => KEY_SIGNATURES.find((k) => k.id === id) ?? KEY_SIGNATURES.find((k) => k.id === 'C');

// { f: 1, c: 1 } pour Sol majeur... (+1 = dièse, -1 = bémol ; les lettres absentes sont naturelles)
export function keyAlterations(id) {
  const { kind, count } = keyInfo(id);
  const alterations = {};
  if (kind === 'sharp') SHARP_ORDER.slice(0, count).forEach((letter) => { alterations[letter] = 1; });
  if (kind === 'flat') FLAT_ORDER.slice(0, count).forEach((letter) => { alterations[letter] = -1; });
  return alterations;
}

const symbolToAlteration = (symbol) => (symbol === '#' ? 1 : symbol === 'b' ? -1 : 0);
const alterationToSymbol = (alt) => (alt === 1 ? '#' : alt === -1 ? 'b' : null);

// Altération « implicite » d'une note à l'endroit où elle serait écrite : celle de l'armure, sauf si une
// altération écrite plus tôt dans la même mesure sur la même note (même octave) est toujours valable.
export function impliedAlteration(score, m, index, pitch) {
  let alteration = keyAlterations(score.keySignature)[parsePitch(pitch).letter] ?? 0;
  for (const note of score.measures[m].notes.slice(0, index)) {
    if (!note.rest && note.pitch === pitch && note.accidental) alteration = symbolToAlteration(note.accidental);
  }
  return alteration;
}

// Signe à écrire (« #», « b», « n » pour bécarre) pour obtenir `wanted` ; null si l'armure ou la mesure le donne déjà.
export function accidentalForAlteration(score, m, index, pitch, wanted) {
  if (impliedAlteration(score, m, index, pitch) === wanted) return null;
  return wanted === 1 ? '#' : wanted === -1 ? 'b' : 'n';
}

// Altération réellement jouée par chaque note : Map(note -> '#' | 'b' | null).
// Règle de la notation : un signe écrit reste valable jusqu'à la barre de mesure, sur la même hauteur.
export function resolveAccidentals(score) {
  const keyAlt = keyAlterations(score.keySignature);
  const resolved = new Map();
  for (const measure of score.measures) {
    const carried = new Map();
    for (const note of measure.notes) {
      if (note.rest) continue;
      let alteration;
      if (note.accidental) {
        alteration = symbolToAlteration(note.accidental);
        carried.set(note.pitch, alteration);
      } else {
        alteration = carried.has(note.pitch) ? carried.get(note.pitch) : keyAlt[parsePitch(note.pitch).letter] ?? 0;
      }
      resolved.set(note, alterationToSymbol(alteration));
    }
  }
  return resolved;
}
