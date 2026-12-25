// Générateurs de questions (sans dépendance au navigateur : testable seul).
// Une question : { key, prompt, staff?, sound?, answers?, correct, reveal?, afterSound?, pianoTarget?, octave? }

import {
  DURATIONS, KEY_SIGNATURES, LETTERS, keyAlterations, keyInfo, parsePitch, pitchToStep, stepToPitch,
} from '../music.js';
import { fingeringSpec, soundingPitch, soundingMidi } from '../ocarina/fingerings.js';

export const NOTE_NAMES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const DURATION_NAMES = { w: 'Ronde', h: 'Blanche', q: 'Noire', 8: 'Croche', 16: 'Double croche' };
const REST_NAMES = { w: 'Pause', h: 'Demi-pause', q: 'Soupir', 8: 'Demi-soupir' };
const INTERVAL_NAMES = { 1: 'Seconde', 2: 'Tierce', 3: 'Quarte', 4: 'Quinte', 5: 'Sixte', 6: 'Septième', 7: 'Octave' };

export const accidentalSymbol = (a) => (a === '#' ? '♯' : a === 'b' ? '♭' : '');
export const noteLabel = (pitch, accidental) =>
  NOTE_NAMES[LETTERS.indexOf(parsePitch(pitch).letter)] + accidentalSymbol(accidental);

// « f/4# » -> { pitch: 'f/4', accidental: '#' } ; « g/3 » -> { pitch: 'g/3', accidental: null }
export function parseSpec(spec) {
  const match = spec.match(/^([a-g]\/\d)([#b])?$/);
  return { pitch: match[1], accidental: match[2] ?? null };
}

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (list) => list[rand(0, list.length - 1)];
const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rand(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const note = (pitch, duration = 'q', accidental = null) => ({ pitch, duration, accidental, rest: false });
const nameAnswers = () => NOTE_NAMES.map((name) => ({ id: name, label: name }));

// Plage d'écoute : do4 (degré 28) à do6 (degré 42).
const EAR_MIN = pitchToStep('c/4');
const EAR_MAX = pitchToStep('c/6');
const inEarRange = (step) => step >= EAR_MIN && step <= EAR_MAX;

/* ---------- Lecture ---------- */

function noteName(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  return {
    key: spec,
    prompt: 'Quelle est cette note ?',
    staff: { clef: cfg.clef, items: [note(pitch, 'w', accidental)], width: 150 },
    answers: nameAnswers(),
    correct: NOTE_NAMES[LETTERS.indexOf(parsePitch(pitch).letter)],
    afterSound: [{ pitch, accidental }],
  };
}

function durationName(cfg) {
  const duration = pick(cfg.pool);
  return {
    key: duration,
    prompt: 'Comment s’appelle cette note ?',
    staff: { clef: 'treble', items: [note('b/4', duration)], width: 150 },
    answers: cfg.pool.map((d) => ({ id: d, label: DURATION_NAMES[d] })),
    correct: duration,
  };
}

function restName(cfg) {
  const duration = pick(cfg.pool);
  return {
    key: duration,
    prompt: 'Comment s’appelle ce silence ?',
    staff: { clef: 'treble', items: [{ pitch: 'b/4', duration, accidental: null, rest: true }], width: 150 },
    answers: cfg.pool.map((d) => ({ id: d, label: REST_NAMES[d] })),
    correct: duration,
  };
}

const formatBeats = (n) => `${String(n).replace('.', ',')} temps`;

function beatsCount(cfg) {
  const items = [];
  let total = 0;
  for (let i = rand(2, 4); i > 0; i--) {
    const duration = pick(cfg.durations);
    const rest = Boolean(cfg.allowRests) && Math.random() < 0.3;
    items.push({ pitch: pick(['g/4', 'a/4', 'b/4', 'c/5', 'd/5', 'e/5']), duration, accidental: null, rest });
    total += DURATIONS[duration];
  }
  const distractors = shuffle([total - 1, total - 0.5, total + 0.5, total + 1].filter((n) => n > 0)).slice(0, 3);
  const options = [total, ...distractors].sort((a, b) => a - b);
  return {
    key: items.map((n) => `${n.duration}${n.rest ? 'r' : ''}`).join(','),
    prompt: 'Combien de temps dure cet ensemble de notes (et de silences) ? Une noire = 1 temps.',
    staff: { clef: 'treble', items, width: 120 + items.length * 50 },
    answers: options.map((n) => ({ id: String(n), label: formatBeats(n) })),
    correct: String(total),
  };
}

function pianoKey(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  return {
    key: spec,
    prompt: 'Joue cette note sur le clavier.',
    staff: { clef: cfg.clef, items: [note(pitch, 'w', accidental)], width: 150 },
    pianoTarget: { pitch, accidental },
    octave: cfg.octave,
  };
}

/* ---------- Oreille ---------- */

function earDirection(cfg) {
  const gap = rand(cfg.minGap, cfg.maxGap);
  let direction = pick([1, -1]);
  const start = rand(EAR_MIN, EAR_MIN + 7);
  if (!inEarRange(start + direction * gap)) direction = -direction;
  const pitches = [start, start + direction * gap].map(stepToPitch);
  return {
    key: pitches.join('>'),
    prompt: 'Écoute les deux notes. La deuxième est-elle plus aiguë ou plus grave que la première ?',
    sound: pitches.map((pitch) => ({ pitch })),
    answers: [{ id: 'up', label: 'Plus aiguë' }, { id: 'down', label: 'Plus grave' }],
    correct: direction > 0 ? 'up' : 'down',
    reveal: { clef: 'treble', items: pitches.map((pitch) => note(pitch)), width: 200 },
  };
}

function earInterval(cfg) {
  const size = pick(cfg.steps);
  let direction = pick(cfg.directions.map((d) => (d === 'up' ? 1 : -1)));
  const start = rand(EAR_MIN + 2, EAR_MIN + 9);
  if (!inEarRange(start + direction * size)) direction = -direction;
  const pitches = [start, start + direction * size].map(stepToPitch);
  return {
    key: pitches.join('>'),
    prompt: 'Quel est l’intervalle entre ces deux notes ?',
    sound: pitches.map((pitch) => ({ pitch })),
    answers: [...cfg.steps].sort((a, b) => a - b).map((s) => ({ id: String(s), label: INTERVAL_NAMES[s] })),
    correct: String(size),
    reveal: { clef: 'treble', items: pitches.map((pitch) => note(pitch)), width: 200 },
  };
}

const CONTOURS = [
  { id: 'up-up', label: 'Monte, monte ↗ ↗', moves: [1, 1] },
  { id: 'up-down', label: 'Monte, descend ↗ ↘', moves: [1, -1] },
  { id: 'down-up', label: 'Descend, monte ↘ ↗', moves: [-1, 1] },
  { id: 'down-down', label: 'Descend, descend ↘ ↘', moves: [-1, -1] },
];

function earContour() {
  const contour = pick(CONTOURS);
  let steps;
  do {
    const first = rand(EAR_MIN + 3, EAR_MIN + 10) ;
    const second = first + contour.moves[0] * rand(1, 3);
    steps = [first, second, second + contour.moves[1] * rand(1, 3)];
  } while (!steps.every(inEarRange));
  const pitches = steps.map(stepToPitch);
  return {
    key: pitches.join('>'),
    prompt: 'Écoute les trois notes. Comment la mélodie évolue-t-elle ?',
    sound: pitches.map((pitch) => ({ pitch })),
    answers: CONTOURS.map((c) => ({ id: c.id, label: c.label })),
    correct: contour.id,
    reveal: { clef: 'treble', items: pitches.map((pitch) => note(pitch)), width: 240 },
  };
}

function earDegree(cfg) {
  const target = pick(cfg.pool);
  const { pitch } = parseSpec(target);
  return {
    key: target,
    prompt: 'Tu entends d’abord un Do, puis une autre note. Laquelle est-ce ?',
    sound: [{ pitch: 'c/4' }, { pitch }],
    answers: nameAnswers(),
    correct: NOTE_NAMES[LETTERS.indexOf(parsePitch(pitch).letter)],
    reveal: { clef: 'treble', items: [note('c/4'), note(pitch)], width: 200 },
  };
}

/* ---------- Armures ---------- */

const alterationSymbol = (alt) => (alt === 1 ? '#' : alt === -1 ? 'b' : null);
const keyLabel = (id) => `${keyInfo(id).major} majeur`;
const countLabel = (id) => {
  const { kind, count } = keyInfo(id);
  if (count === 0) return 'Aucune';
  return `${count} ${kind === 'sharp' ? 'dièse' : 'bémol'}${count > 1 ? 's' : ''}`;
};
// Les armures dans l'ordre du tableau (bémols, Do, dièses), pour des réponses toujours rangées pareil.
const sortedKeys = (ids) => KEY_SIGNATURES.map((k) => k.id).filter((id) => ids.includes(id));

function keyCount(cfg) {
  const id = pick(cfg.keys);
  return {
    key: id,
    prompt: 'Combien d’altérations (dièses ou bémols) y a-t-il à la clé ?',
    staff: { clef: cfg.clef ?? 'treble', items: [], keySignature: id, width: 120 },
    answers: sortedKeys(cfg.keys).map((k) => ({ id: k, label: countLabel(k) })),
    correct: id,
  };
}

function keyName(cfg) {
  const id = pick(cfg.keys);
  return {
    key: id,
    prompt: 'Dans quelle tonalité majeure est écrit ce morceau ?',
    staff: { clef: cfg.clef ?? 'treble', items: [], keySignature: id, width: 120 },
    answers: sortedKeys(cfg.keys).map((k) => ({ id: k, label: keyLabel(k) })),
    correct: id,
  };
}

// Une note placée sur la portée, lue avec l'armure : « Fa♯ » dans une armure qui comporte un fa♯.
function noteInKey(cfg) {
  const id = pick(cfg.keys);
  const spec = pick(cfg.pool);
  const { pitch } = parseSpec(spec);
  const letterIndex = LETTERS.indexOf(parsePitch(pitch).letter);
  const keyAlt = keyAlterations(id);
  const alt = keyAlt[LETTERS[letterIndex]] ?? 0;
  const label = (index, a) => noteLabel(`${LETTERS[index]}/4`, alterationSymbol(a));
  const correct = label(letterIndex, alt);

  // Mêmes lettres avec d'autres signes (pièges classiques), plus la note voisine telle que l'armure l'écrit.
  const neighbor = (letterIndex + 1) % 7;
  const choices = new Set([correct]);
  [0, 1, -1].forEach((a) => choices.add(label(letterIndex, a)));
  choices.add(label(neighbor, keyAlt[LETTERS[neighbor]] ?? 0));
  const labels = shuffle([...choices]).slice(0, 4);
  if (!labels.includes(correct)) labels[0] = correct;

  return {
    key: `${id}:${spec}`,
    prompt: `Cette note est écrite en ${keyLabel(id)}. Quelle note joues-tu vraiment ?`,
    staff: { clef: cfg.clef ?? 'treble', items: [note(pitch, 'w')], keySignature: id, width: 150 },
    answers: shuffle(labels).map((l) => ({ id: l, label: l })),
    correct,
    afterSound: [{ pitch, accidental: alterationSymbol(alt) }],
  };
}

function pianoKeyInKey(cfg) {
  const id = pick(cfg.keys);
  const spec = pick(cfg.pool);
  const { pitch } = parseSpec(spec);
  const alt = keyAlterations(id)[parsePitch(pitch).letter] ?? 0;
  return {
    key: `${id}:${spec}`,
    prompt: `Joue cette note sur le clavier, en ${keyLabel(id)} : attention à l’armure !`,
    staff: { clef: cfg.clef ?? 'treble', items: [note(pitch, 'w')], keySignature: id, width: 150 },
    pianoTarget: { pitch, accidental: alterationSymbol(alt) },
    octave: cfg.octave,
  };
}

/* ---------- Ocarina ---------- */
// Les notes du pool sont écrites comme sur la notice (Do grave = c/4) ; le son est joué une octave plus haut.

const ocaSound = (pitch, accidental) => [{ pitch: soundingPitch(pitch), accidental }];

function ocaFingeringName(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  const labels = cfg.chromatic
    ? [...new Set(cfg.pool.map((s) => { const p = parseSpec(s); return noteLabel(p.pitch, p.accidental); }))]
      .sort((a, b) => NOTE_NAMES.indexOf(a.replace('♯', '')) - NOTE_NAMES.indexOf(b.replace('♯', '')) || a.length - b.length)
    : NOTE_NAMES;
  return {
    key: spec,
    prompt: 'Quelle note joue ce doigté ?',
    fingering: fingeringSpec(pitch, accidental),
    answers: labels.map((l) => ({ id: l, label: l })),
    correct: noteLabel(pitch, accidental),
    afterSound: ocaSound(pitch, accidental),
  };
}

function ocaBuildFingering(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  return {
    key: spec,
    prompt: 'Forme le doigté de cette note : clique sur les trous à boucher, puis valide.',
    staff: { clef: 'treble', items: [note(pitch, 'w', accidental)], width: 150 },
    buildTarget: fingeringSpec(pitch, accidental),
    targetLabel: noteLabel(pitch, accidental),
    afterSound: ocaSound(pitch, accidental),
  };
}

function ocaListen(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  const others = shuffle([...new Set(cfg.pool)].filter((s) => s !== spec)).slice(0, 3);
  return {
    key: spec,
    prompt: 'Écoute cette note : quel doigté la joue ?',
    sound: ocaSound(pitch, accidental),
    answerFingerings: true,
    answers: shuffle([spec, ...others]).map((s) => {
      const p = parseSpec(s);
      return { id: s, label: noteLabel(p.pitch, p.accidental), fingering: fingeringSpec(p.pitch, p.accidental) };
    }),
    correct: spec,
  };
}

function ocaPlay(cfg) {
  const spec = pick(cfg.pool);
  const { pitch, accidental } = parseSpec(spec);
  const target = fingeringSpec(pitch, accidental);
  return {
    key: spec,
    prompt: 'Joue cette note sur ton ocarina.',
    staff: { clef: 'treble', items: [note(pitch, 'w', accidental)], width: 150 },
    fingering: cfg.showFingering ? target : null,
    micTarget: { midi: soundingMidi(pitch, accidental), label: noteLabel(pitch, accidental), fingering: target },
    // Sans micro, la question devient « forme le doigté ».
    buildTarget: null,
    fallbackTarget: target,
    targetLabel: noteLabel(pitch, accidental),
    afterSound: ocaSound(pitch, accidental),
  };
}

// Mélange plusieurs types d'exercices ocarina dans la même leçon.
function ocaMix(cfg) {
  const type = pick(cfg.types);
  return { ...OCA_BUILDERS[type](cfg), key: `${type}:${Math.random()}` };
}
const OCA_BUILDERS = { ocaFingeringName, ocaBuildFingering, ocaListen, ocaPlay };

const BUILDERS = {
  ...OCA_BUILDERS, ocaMix,
  noteName, durationName, restName, beatsCount, pianoKey, earDirection, earInterval, earContour, earDegree,
  keyCount, keyName, noteInKey, pianoKeyInKey,
};

export function makeQuestions(exercise, count) {
  const build = BUILDERS[exercise.type];
  const questions = [];
  while (questions.length < count) {
    let question = build(exercise);
    // On évite deux questions identiques de suite.
    for (let tries = 0; tries < 10 && questions.length && question.key === questions.at(-1).key; tries++) {
      question = build(exercise);
    }
    questions.push(question);
  }
  return questions;
}
