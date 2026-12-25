// Éditeur de partitions : état, actions (placer, déplacer, supprimer…) et événements.

import { getScore, saveScore } from '../storage/scores.js';
import { createMeasure } from '../models.js';
import {
  CLEF_INFO, KEY_SIGNATURES, LETTERS, accidentalForAlteration, clampStep, frenchNoteName, keyInfo, measureBeats,
  measureCapacity, noteBeats, parsePitch, pitchToStep, resolveAccidentals, stepToPitch,
} from '../music.js';
import { playPitch, playScore, stopPlayback, isPlaying } from '../audio.js';
import { renderScore, hitTest } from './render.js';
import { createPiano } from './piano.js';
import { makeDraggable } from './floating.js';
import { fingeringSpec } from '../ocarina/fingerings.js';

const $ = (id) => document.getElementById(id);
const EPSILON = 1e-9;
const PRINT_WIDTH = 680; // largeur (px) d'une page A4 avec marges
const PRINT_ROWS_PER_PAGE = 5;
const PRINT_ROWS_WITH_FINGERINGS = 4;

let score = null;
let selection = null; // { m, n } : mesure et position de la note sélectionnée
let duration = 'q';
let dotMode = false; // la prochaine note sera pointée
let printing = false; // vrai pendant la préparation de l'export PDF
let restMode = false;
let showFingerings = false; // doigtés d'ocarina sous les notes
let layout = null;
let active = false;
let saveTimer = null;
const piano = createPiano($('piano'), (pitch, accidental) => addFromPiano(pitch, accidental));
const pianoPanel = makeDraggable($('piano-panel'), $('piano-handle'), $('piano-reset'), 'solfege.pianoPos');

function showPiano(visible) {
  $('piano-panel').hidden = !visible;
  if (visible) pianoPanel.apply();
}

/* ---------- Historique (annuler / rétablir) ---------- */

const HISTORY_LIMIT = 100;
let undoStack = [];
let redoStack = [];

// Copie de ce qui peut être annulé : le contenu et les réglages de la partition (pas le titre).
const capture = () => structuredClone({
  measures: score.measures, clef: score.clef, keySignature: score.keySignature, timeSignature: score.timeSignature,
  tempo: score.tempo, selection,
});

// À appeler juste AVANT chaque modification.
function record() {
  undoStack.push(capture());
  if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
  redoStack = [];
}

function restore(state) {
  score.measures = state.measures;
  score.clef = state.clef;
  score.keySignature = state.keySignature;
  score.timeSignature = state.timeSignature;
  score.tempo = state.tempo;
  selection = state.selection;
  syncControls();
  message('');
  changed();
}

function undo() {
  if (undoStack.length === 0) return;
  redoStack.push(capture());
  restore(undoStack.pop());
}

function redo() {
  if (redoStack.length === 0) return;
  undoStack.push(capture());
  restore(redoStack.pop());
}

// Remet les champs de réglage et le clavier de piano en accord avec la partition.
function syncControls() {
  $('score-clef').value = score.clef;
  $('score-key').value = score.keySignature ?? 'C';
  $('score-time').value = `${score.timeSignature.beats}/${score.timeSignature.beatType}`;
  $('score-tempo').value = score.tempo;
  piano.setOctave(CLEF_INFO[score.clef].pianoOctave);
}

/* ---------- Ouverture / fermeture ---------- */

export async function openEditor(id) {
  await flushSave();
  const found = id ? await getScore(id) : null;
  if (!found) return false;
  score = found;
  selection = null;
  active = true;
  undoStack = [];
  redoStack = [];
  $('score-title').value = score.title;
  syncControls();
  $('editor-message').textContent = '';
  $('save-status').textContent = 'Enregistré';
  showPiano($('toggle-piano').checked);
  render();
  return true;
}

export async function closeEditor() {
  if (!active) return;
  active = false;
  stopPlayback();
  updatePlayButton();
  await flushSave();
}

/* ---------- Affichage et enregistrement ---------- */

function render() {
  const box = $('score-container');
  // Pendant le redessin la partition est vide un instant : la page raccourcit et le navigateur remonte.
  // On fige donc la hauteur et on remet le défilement exactement où il était.
  const { scrollX, scrollY } = window;
  box.style.minHeight = `${box.offsetHeight}px`;
  const options = {};
  if (printing) options.pageRows = showFingerings ? PRINT_ROWS_WITH_FINGERINGS : PRINT_ROWS_PER_PAGE;
  if (showFingerings) options.fingerings = resolveAccidentals(score);
  layout = renderScore(box, score, printing ? null : selection, options);
  box.style.minHeight = '';
  window.scrollTo(scrollX, scrollY);
  updateControls();
}

// Fait défiler la page, si besoin, pour que la portée de la note sélectionnée reste visible
// (par exemple quand une mesure se remplit et que la note suivante passe à la ligne).
// Si le clavier flottant est au-dessus de la note, on s'arrange pour qu'elle ne soit pas cachée derrière.
function revealSelection() {
  const measure = selection && layout?.measures[selection.m];
  if (!measure) return;
  const box = layout.svg.getBoundingClientRect();
  const top = box.top + measure.top;
  const bottom = box.top + measure.bottom;
  const margin = 24;
  let viewTop = margin;
  let viewBottom = window.innerHeight - margin;

  const panel = $('piano-panel');
  if (!panel.hidden) {
    const rect = panel.getBoundingClientRect();
    const noteX = box.left + (measure.notes[selection.n]?.cx ?? rect.left);
    if (noteX >= rect.left - 20 && noteX <= rect.right + 20) {
      if (rect.top > window.innerHeight / 2) viewBottom = Math.min(viewBottom, rect.top - margin);
      else viewTop = Math.max(viewTop, rect.bottom + margin);
    }
  }

  let delta = 0;
  if (top < viewTop) delta = top - viewTop;
  else if (bottom > viewBottom) delta = bottom - viewBottom;
  if (delta !== 0) window.scrollBy({ top: delta, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function message(text) {
  $('editor-message').textContent = text;
}

function changed() {
  render();
  revealSelection();
  $('save-status').textContent = 'Enregistrement…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 400);
}

async function flushSave() {
  if (saveTimer === null || !score) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    await saveScore(score);
    $('save-status').textContent = 'Enregistré';
  } catch {
    $('save-status').textContent = "Erreur d'enregistrement";
  }
}

function selectedNote() {
  return selection ? score.measures[selection.m]?.notes[selection.n] : null;
}

const DURATION_NAMES = { w: 'ronde', h: 'blanche', q: 'noire', 8: 'croche', 16: 'double croche' };

function updateControls() {
  document.querySelectorAll('[data-duration]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.duration === duration)));
  $('rest-toggle').setAttribute('aria-pressed', String(restMode));
  $('dot-toggle').setAttribute('aria-pressed', String(dotMode));
  const note = selectedNote();
  if (!note) {
    $('selection-info').textContent = 'Aucune note sélectionnée. Clique sur une note pour la modifier au clavier.';
  } else {
    const resolved = resolveAccidentals(score).get(note);
    const what = note.rest ? 'Silence' : frenchNoteName(note.pitch, note.accidental ?? resolved);
    const outOfRange = showFingerings && !note.rest && !fingeringSpec(note.pitch, resolved ?? null);
    $('selection-info').textContent =
      `Sélection : ${what}, ${DURATION_NAMES[note.duration]}${note.dotted ? ' pointée' : ''} (mesure ${selection.m + 1})`
      + (outOfRange ? ' · trop grave ou trop aiguë pour l’ocarina (du La 3 au Fa 5)' : '');
  }
}

function updatePlayButton() {
  $('play-score').textContent = isPlaying() ? '■ Arrêter' : '▶ Écouter';
}

/* ---------- Actions sur la partition ---------- */

function ensureTrailingMeasure() {
  const last = score.measures.at(-1);
  if (measureBeats(last) >= measureCapacity(score.timeSignature) - EPSILON) score.measures.push(createMeasure());
}

function insertNote(m, index, note) {
  const measure = score.measures[m];
  if (measureBeats(measure) + noteBeats(note) > measureCapacity(score.timeSignature) + EPSILON) {
    message('Cette mesure est complète : choisis une durée plus courte ou clique sur une autre mesure.');
    return false;
  }
  record();
  measure.notes.splice(index, 0, note);
  selection = { m, n: index };
  ensureTrailingMeasure();
  message('');
  changed();
  return true;
}

function preview(note) {
  if (!note.rest) playPitch(note.pitch, resolveAccidentals(score).get(note), 0.4);
}

function moveSelected(delta) {
  const note = selectedNote();
  if (!note || note.rest) return;
  record();
  note.pitch = stepToPitch(clampStep(pitchToStep(note.pitch) + delta));
  changed();
  preview(note);
}

function setSelectedDuration(newDuration) {
  const note = selectedNote();
  if (!note || note.duration === newDuration) return;
  const total = measureBeats(score.measures[selection.m]) - noteBeats(note) + noteBeats({ duration: newDuration, dotted: note.dotted });
  if (total > measureCapacity(score.timeSignature) + EPSILON) {
    message('Il n’y a pas assez de place dans la mesure pour cette durée.');
    return;
  }
  record();
  note.duration = newDuration;
  ensureTrailingMeasure();
  message('');
  changed();
  preview(note);
}

function toggleDotted() {
  const note = selectedNote();
  if (!note) return;
  const dotted = !note.dotted;
  const total = measureBeats(score.measures[selection.m]) - noteBeats(note) + noteBeats({ duration: note.duration, dotted });
  if (total > measureCapacity(score.timeSignature) + EPSILON) {
    message('Il n’y a pas assez de place dans la mesure pour pointer cette note.');
    return;
  }
  record();
  note.dotted = dotted;
  ensureTrailingMeasure();
  message('');
  changed();
  preview(note);
}

// Export PDF : on réaffiche la partition à la largeur d'une page, on ouvre la fenêtre d'impression
// du navigateur (choisir « Enregistrer au format PDF »), puis on remet l'affichage normal.
function exportPdf() {
  const container = $('score-container');
  const previousTitle = document.title;
  document.title = score.title; // nom de fichier proposé par le navigateur
  $('print-title').textContent = score.title;
  printing = true;
  container.style.width = `${PRINT_WIDTH}px`;
  render();
  const restore = () => {
    window.removeEventListener('afterprint', restore);
    printing = false;
    container.style.width = '';
    document.title = previousTitle;
    render();
  };
  window.addEventListener('afterprint', restore);
  window.print();
}

function toggleAccidental(symbol) {
  const note = selectedNote();
  if (!note || note.rest) return;
  record();
  note.accidental = note.accidental === symbol ? null : symbol;
  changed();
  preview(note);
}

function deleteSelected() {
  if (!selection) return;
  record();
  score.measures[selection.m].notes.splice(selection.n, 1);
  selection = selection.n > 0 ? { m: selection.m, n: selection.n - 1 } : null;
  message('');
  changed();
}

function selectNeighbor(direction) {
  const all = [];
  score.measures.forEach((measure, m) => measure.notes.forEach((_, n) => all.push({ m, n })));
  if (all.length === 0) return;
  const current = selection ? all.findIndex((p) => p.m === selection.m && p.n === selection.n) : -1;
  const next = current === -1 ? (direction > 0 ? 0 : all.length - 1)
    : Math.min(all.length - 1, Math.max(0, current + direction));
  selection = all[next];
  render();
  revealSelection();
  preview(selectedNote());
}

// Le clavier de piano insère après la note sélectionnée, sinon à la fin de la partition.
// Dans une armure à bémols, les touches noires s'écrivent avec des bémols (la♯ devient si♭).
// Le signe n'est écrit que s'il est nécessaire : l'armure ou une altération déjà posée dans la mesure peut suffire.
function addFromPiano(pitch, accidental) {
  const capacity = measureCapacity(score.timeSignature);
  const length = noteBeats({ duration, dotted: dotMode });
  let m = selection ? selection.m : score.measures.length - 1;
  let index = selection ? selection.n + 1 : score.measures[m].notes.length;
  while (measureBeats(score.measures[m]) + length > capacity + EPSILON && m < score.measures.length - 1) {
    m++;
    index = 0;
  }

  let spelled = pitch;
  let wanted = accidental === '#' ? 1 : 0;
  if (accidental === '#' && keyInfo(score.keySignature).kind === 'flat') {
    const { letter, octave } = parsePitch(pitch);
    spelled = `${LETTERS[LETTERS.indexOf(letter) + 1]}/${octave}`;
    wanted = -1;
  }
  const note = {
    pitch: spelled, duration, rest: false, dotted: dotMode,
    accidental: accidentalForAlteration(score, m, index, spelled, wanted),
  };
  if (insertNote(m, index, note)) preview(note);
}

/* ---------- Événements ---------- */

$('score-container').addEventListener('click', (event) => {
  if (!layout) return;
  const box = layout.svg.getBoundingClientRect();
  const hit = hitTest(layout, event.clientX - box.left, event.clientY - box.top);
  if (!hit) return;

  if (hit.type === 'note') {
    selection = { m: hit.m, n: hit.n };
    render();
    preview(selectedNote());
    return;
  }
  const note = restMode
    ? { pitch: CLEF_INFO[score.clef].restPitch, duration, accidental: null, rest: true, dotted: dotMode }
    : { pitch: stepToPitch(hit.step), duration, accidental: null, rest: false, dotted: dotMode };
  if (insertNote(hit.m, hit.index, note)) preview(note);
});

function setNextDuration(value) { duration = value; updateControls(); }
function toggleRest() { restMode = !restMode; updateControls(); }
function toggleDotMode() { dotMode = !dotMode; updateControls(); }
function addMeasure() { record(); score.measures.push(createMeasure()); changed(); }
function removeMeasure() {
  if (score.measures.length <= 1) return;
  const last = score.measures.at(-1);
  if (last.notes.length > 0 && !confirm('La dernière mesure contient des notes. La supprimer ?')) return;
  record();
  score.measures.pop();
  if (selection && selection.m >= score.measures.length) selection = null;
  changed();
}
function togglePlay() {
  if (isPlaying()) stopPlayback();
  else playScore(score, updatePlayButton);
  updatePlayButton();
}
function setFingerings(visible) {
  showFingerings = visible;
  $('toggle-ocarina').checked = visible;
  try { localStorage.setItem('solfege.ocarina', visible ? '1' : '0'); } catch { /* ignoré */ }
  if (active) render();
}
try { showFingerings = localStorage.getItem('solfege.ocarina') === '1'; } catch { /* ignoré */ }
$('toggle-ocarina').checked = showFingerings;
$('toggle-ocarina').addEventListener('change', (e) => { setFingerings(e.target.checked); e.currentTarget.blur(); });

function togglePiano() {
  const box = $('toggle-piano');
  box.checked = !box.checked;
  box.dispatchEvent(new Event('change'));
}

// Les pastilles « Prochaine note » sont cliquables, mais le clavier reste le moyen principal.
document.querySelectorAll('[data-duration]').forEach((button) =>
  button.addEventListener('click', () => { setNextDuration(button.dataset.duration); button.blur(); }));
$('rest-toggle').addEventListener('click', (e) => { toggleRest(); e.currentTarget.blur(); });
$('dot-toggle').addEventListener('click', (e) => { toggleDotMode(); e.currentTarget.blur(); });
$('export-pdf').addEventListener('click', exportPdf);

/* Guide des touches : visible par défaut, on retient le choix. */
function setGuide(visible) {
  $('editor-layout').dataset.guide = visible ? 'on' : 'off';
  $('guide-toggle').setAttribute('aria-expanded', String(visible));
  $('guide-toggle').textContent = visible ? 'Masquer' : 'Afficher le guide des touches';
  $('guide-body').hidden = !visible;
  try { localStorage.setItem('solfege.guide', visible ? '1' : '0'); } catch { /* ignoré */ }
}
function toggleGuide() { setGuide($('editor-layout').dataset.guide !== 'on'); }
let guideStored = '1';
try { guideStored = localStorage.getItem('solfege.guide') ?? '1'; } catch { /* ignoré */ }
setGuide(guideStored !== '0');
$('guide-toggle').addEventListener('click', (e) => { toggleGuide(); e.currentTarget.blur(); });

$('score-title').addEventListener('input', (event) => {
  score.title = event.target.value.trim() || 'Sans titre';
  $('save-status').textContent = 'Enregistrement…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 400);
});

$('score-clef').addEventListener('change', (event) => {
  record();
  score.clef = event.target.value;
  piano.setOctave(CLEF_INFO[score.clef].pianoOctave);
  changed();
});

// Liste des armures : « Sol majeur / Mi mineur · 1 ♯ ».
for (const key of KEY_SIGNATURES) {
  const option = document.createElement('option');
  option.value = key.id;
  const size = key.count === 0 ? 'aucune altération' : `${key.count} ${key.kind === 'sharp' ? '♯' : '♭'}`;
  option.textContent = `${key.major} majeur / ${key.minor} mineur · ${size}`;
  $('score-key').append(option);
}

$('score-key').addEventListener('change', (event) => {
  record();
  score.keySignature = event.target.value;
  message('');
  changed();
});

$('score-time').addEventListener('change', (event) => {
  const [beats, beatType] = event.target.value.split('/').map(Number);
  const capacity = (beats * 4) / beatType;
  if (score.measures.some((measure) => measureBeats(measure) > capacity + EPSILON)) {
    message('Impossible : certaines mesures contiennent trop de temps pour ce nouveau rythme.');
    event.target.value = `${score.timeSignature.beats}/${score.timeSignature.beatType}`;
    return;
  }
  record();
  score.timeSignature = { beats, beatType };
  ensureTrailingMeasure();
  message('');
  changed();
});

$('score-tempo').addEventListener('change', (event) => {
  record();
  score.tempo = Math.min(220, Math.max(30, Number(event.target.value) || 90));
  event.target.value = score.tempo;
  changed();
});

$('play-score').addEventListener('click', (e) => { togglePlay(); e.currentTarget.blur(); });

// Après avoir touché à un réglage, on rend le clavier à l'éditeur pour que les raccourcis fonctionnent.
for (const id of ['score-clef', 'score-key', 'score-time', 'toggle-piano']) {
  $(id).addEventListener('change', (e) => e.currentTarget.blur());
}
$('score-tempo').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.currentTarget.blur(); });
$('score-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.currentTarget.blur(); });

// Le clavier de piano est optionnel ; on retient ce choix d'une visite à l'autre.
try { $('toggle-piano').checked = localStorage.getItem('solfege.piano') === '1'; } catch { /* stockage indisponible */ }
$('toggle-piano').addEventListener('change', (event) => {
  showPiano(event.target.checked);
  try { localStorage.setItem('solfege.piano', event.target.checked ? '1' : '0'); } catch { /* ignoré */ }
});

const DURATION_KEYS = { r: 'w', b: 'h', n: 'q', c: '8', d: '16' };

document.addEventListener('keydown', (event) => {
  if (!active || event.altKey || event.target.closest('input, select, textarea')) return;
  const key = event.key.toLowerCase();

  if (event.ctrlKey || event.metaKey) {
    if (key === 'z' && !event.shiftKey) { event.preventDefault(); undo(); }
    else if (key === 'y' || (key === 'z' && event.shiftKey)) { event.preventDefault(); redo(); }
    else if (key === 'p') { event.preventDefault(); exportPdf(); }
    return;
  }
  // Espace et Entrée activent un bouton ou un lien quand il a le focus : on ne s'en mêle pas.
  if ((key === ' ' || key === 'enter') && event.target.closest('button, a')) return;

  let action = null;
  if (event.key === 'ArrowUp') action = () => moveSelected(event.shiftKey ? 7 : 1);
  else if (event.key === 'ArrowDown') action = () => moveSelected(event.shiftKey ? -7 : -1);
  else if (event.key === 'ArrowLeft') action = () => selectNeighbor(-1);
  else if (event.key === 'ArrowRight') action = () => selectNeighbor(1);
  else if (event.key === 'Delete' || event.key === 'Backspace') action = deleteSelected;
  else if (event.key === 'Escape') action = () => { selection = null; render(); };
  else if (event.key === '+') action = () => toggleAccidental('#');
  else if (event.key === '-') action = () => toggleAccidental('b');
  else if (event.key === '=') action = () => toggleAccidental('n');
  else if (key === ' ') action = togglePlay;
  else if (key in DURATION_KEYS) {
    action = event.shiftKey ? () => setSelectedDuration(DURATION_KEYS[key]) : () => setNextDuration(DURATION_KEYS[key]);
  } else if (key === 'p') action = event.shiftKey ? toggleDotted : toggleDotMode;
  else if (key === 's') action = toggleRest;
  else if (key === 'm') action = event.shiftKey ? removeMeasure : addMeasure;
  else if (key === 'k') action = togglePiano;
  else if (key === 'o') action = () => setFingerings(!showFingerings);
  else if (key === 'h') action = toggleGuide;

  if (action) {
    event.preventDefault();
    action();
  }
});

let resizeTimer = null;
window.addEventListener('resize', () => {
  if (!active) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(render, 150);
});
