// Espace « Apprendre » : liste des parcours, leçons, questions et résultats.

import { TRACKS, LESSONS } from './lessons.js';
import { makeQuestions, noteLabel } from './exercises.js';
import { renderStaff } from './staff.js';
import { createPiano } from '../editor/piano.js';
import { getProgress, markLessonCompleted, recordExerciseScore } from '../storage/progress.js';
import { playPitch, playSequence } from '../audio.js';
import { midiNumber } from '../music.js';
import { ALL_SPECS, HOLES, holeStates, sameFingering, soundingPitch } from '../ocarina/fingerings.js';
import { ocarinaSVG, nextState } from '../ocarina/diagram.js';
import { micSupported, startListening } from '../ocarina/pitch.js';
import { parseSpec } from './exercises.js';

const $ = (id) => document.getElementById(id);
const PANELS = ['learn-home', 'learn-intro', 'learn-quiz', 'learn-result', 'learn-chart'];

let trackId = 'main';
let lesson = null;
let questions = [];
let index = 0;
let correctCount = 0;
let answered = false;
let startedAt = 0;
let nextTimer = null;
let stopMic = null; // coupe le micro (exercices ocarina)
let micBroken = false; // le micro a échoué pendant cette leçon : on passe aux questions « forme le doigté »
let built = null; // doigté en cours de construction

const piano = createPiano($('quiz-piano'), (pitch, accidental) => onPianoKey(pitch, accidental));

function button(label, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', onClick);
  return el;
}

function show(panel) {
  PANELS.forEach((id) => { $(id).hidden = id !== panel; });
}

/* ---------- Accueil : parcours et leçons ---------- */

export async function openLearn() {
  clearTimeout(nextTimer);
  releaseMic();
  await renderHome();
  show('learn-home');
}

export function leaveLearn() {
  clearTimeout(nextTimer);
  releaseMic();
}

function releaseMic() {
  stopMic?.();
  stopMic = null;
}

async function renderHome() {
  const progress = await getProgress();
  const done = (id) => progress.completedLessons.includes(id);
  const mainLessons = LESSONS.filter((l) => l.track === 'main');
  $('progress-summary').textContent =
    `Niveau ${progress.level} · parcours principal : ${mainLessons.filter((l) => done(l.id)).length} sur ${mainLessons.length} leçons réussies`;
  $('progress-fill').style.width = `${(100 * mainLessons.filter((l) => done(l.id)).length) / mainLessons.length}%`;

  const tabs = $('track-tabs');
  tabs.replaceChildren();
  for (const track of TRACKS) {
    const tab = button(track.title, () => { trackId = track.id; renderHome(); });
    tab.setAttribute('aria-pressed', String(track.id === trackId));
    tabs.append(tab);
  }

  const track = TRACKS.find((t) => t.id === trackId);
  $('track-description').textContent = track.description;
  $('open-chart').hidden = trackId !== 'oca';

  const list = $('lesson-list');
  list.replaceChildren();
  list.classList.toggle('linear', Boolean(track.linear));
  const lessons = LESSONS.filter((l) => l.track === trackId);
  lessons.forEach((item, i) => {
    const unlocked = !track.linear || i === 0 || done(lessons[i - 1].id);
    const score = progress.exerciseScores[item.id];
    const row = document.createElement('li');
    row.dataset.state = !unlocked ? 'locked' : done(item.id) ? 'done' : 'open';
    row.style.setProperty('--n', `"${i + 1}"`);
    const start = button(item.title, () => openIntro(item));
    start.disabled = !unlocked;
    const status = document.createElement('span');
    status.className = 'lesson-status';
    status.textContent = !unlocked ? 'Verrouillée : réussis la leçon précédente'
      : done(item.id) ? `✓ Réussie · meilleur score ${score?.best}/${score?.total}`
      : score ? `Meilleur score ${score.best}/${score.total}`
      : 'Pas encore essayée';
    row.append(start, status);
    list.append(row);
  });
}

/* ---------- Introduction d'une leçon ---------- */

function openIntro(item) {
  lesson = item;
  $('intro-title').textContent = item.title;
  const text = $('intro-text');
  text.replaceChildren();
  for (const paragraph of item.intro) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    text.append(p);
  }
  $('intro-goal').textContent = `Objectif : au moins ${item.passScore} bonnes réponses sur ${item.count}.`;
  show('learn-intro');
}

/* ---------- Questions ---------- */

function beginQuiz() {
  micBroken = false;
  questions = makeQuestions(lesson.exercise, lesson.count);
  index = 0;
  correctCount = 0;
  startedAt = Date.now();
  show('learn-quiz');
  showQuestion();
}

function showQuestion() {
  const q = questions[index];
  answered = false;
  $('quiz-progress').textContent = `Question ${index + 1} sur ${questions.length}`;
  $('quiz-prompt').textContent = q.prompt;

  if (q.staff) renderStaff($('quiz-staff'), q.staff);
  else $('quiz-staff').replaceChildren();

  $('quiz-listen').hidden = !q.sound;
  const answers = $('quiz-answers');
  answers.replaceChildren();
  answers.classList.toggle('fingerings', Boolean(q.answerFingerings));
  for (const answer of q.answers ?? []) {
    const el = button(q.answerFingerings ? '' : answer.label, () => onAnswer(answer.id));
    el.dataset.id = answer.id;
    if (q.answerFingerings) {
      el.append(ocarinaSVG(holeStates(answer.fingering), { size: 130 }));
      el.setAttribute('aria-label', `Doigté ${q.answers.indexOf(answer) + 1}`);
    }
    answers.append(el);
  }

  // Ocarina : schéma affiché, doigté à construire, ou note à jouer au micro.
  releaseMic();
  $('quiz-mic').hidden = true;
  $('quiz-validate').hidden = true;
  const area = $('quiz-ocarina');
  area.replaceChildren();
  if (q.micTarget && (micBroken || !micSupported())) toFallback(q);
  if (q.fingering) area.append(ocarinaSVG(holeStates(q.fingering), { size: 220 }));
  if (q.buildTarget) startBuild();
  if (q.micTarget) startMicQuestion(q);

  $('quiz-piano').hidden = !q.pianoTarget;
  if (q.pianoTarget) piano.setOctave(q.octave);

  $('quiz-feedback').textContent = '';
  $('quiz-feedback').className = '';
  $('quiz-next').hidden = true;
  if (q.sound) playSequence(q.sound);
}

function finishQuestion(ok, text) {
  const q = questions[index];
  answered = true;
  releaseMic();
  $('mic-skip').disabled = true;
  if (ok) correctCount++;
  $('quiz-feedback').textContent = text;
  $('quiz-feedback').className = ok ? 'ok' : 'ko';
  if (q.reveal) renderStaff($('quiz-staff'), q.reveal);
  if (q.afterSound) playSequence(q.afterSound, 0.6);

  if (lesson.timed) {
    nextTimer = setTimeout(nextQuestion, ok ? 350 : 1200);
  } else {
    const next = $('quiz-next');
    next.hidden = false;
    next.textContent = index === questions.length - 1 ? 'Voir le résultat' : 'Suivant';
    next.focus();
  }
}

function onAnswer(id) {
  if (answered) return;
  const q = questions[index];
  const ok = id === q.correct;
  const correctLabel = q.answers.find((a) => a.id === q.correct).label;
  if (q.answerFingerings) {
    $('quiz-answers').querySelectorAll('button').forEach((el) => el.setAttribute('aria-label',
      q.answers.find((a) => a.id === el.dataset.id).label));
  }
  $('quiz-answers').querySelectorAll('button').forEach((el) => {
    el.disabled = true;
    if (el.dataset.id === q.correct) el.classList.add('correct');
    else if (el.dataset.id === id) el.classList.add('wrong');
  });
  finishQuestion(ok, ok ? 'Bravo !' : `Non, la bonne réponse était : ${correctLabel}.`);
}

function onPianoKey(pitch, accidental) {
  playPitch(pitch, accidental, 0.4);
  const target = questions[index]?.pianoTarget;
  if (answered || !target) return;
  const ok = midiNumber(pitch, accidental) === midiNumber(target.pitch, target.accidental);
  finishQuestion(ok, ok ? 'Bravo !' : `Tu as joué ${noteLabel(pitch, accidental)} ; il fallait jouer ${noteLabel(target.pitch, target.accidental)}.`);
}

/* ---------- Ocarina : construire un doigté ---------- */

function startBuild() {
  built = Object.fromEntries(HOLES.map((h) => [h.id, 'open']));
  drawBuild();
  const validate = $('quiz-validate');
  validate.hidden = false;
  validate.disabled = false;
}

function drawBuild() {
  const area = $('quiz-ocarina');
  area.replaceChildren(ocarinaSVG(built, {
    size: 280,
    label: 'Ocarina : clique sur un trou pour le boucher',
    onToggle: (id) => {
      if (answered) return;
      built[id] = nextState(id, built[id]);
      drawBuild();
      area.querySelector(`[data-hole="${id}"]`)?.focus();
    },
  }));
}

function validateBuild() {
  const q = questions[index];
  if (answered || !q.buildTarget) return;
  $('quiz-validate').disabled = true;
  const target = holeStates(q.buildTarget);
  const ok = sameFingering(built, target);
  if (!ok) {
    const area = $('quiz-ocarina');
    area.replaceChildren(
      figure(ocarinaSVG(built, { size: 200, muted: true }), 'Ton doigté'),
      figure(ocarinaSVG(target, { size: 200 }), `Le bon doigté : ${q.targetLabel}`),
    );
  }
  finishQuestion(ok, ok ? 'Bravo, c’est le bon doigté !' : `Pas tout à fait : compare avec le bon doigté de ${q.targetLabel}.`);
}

function figure(svg, caption) {
  const fig = document.createElement('figure');
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  fig.append(svg, cap);
  return fig;
}

/* ---------- Ocarina : jouer au micro ---------- */

// Sans micro, la question devient « forme le doigté ».
function toFallback(q) {
  q.micTarget = null;
  q.buildTarget = q.fallbackTarget;
  q.fingering = null;
  q.prompt = 'Forme le doigté de cette note : clique sur les trous à boucher, puis valide.';
  $('quiz-prompt').textContent = q.prompt;
}

const HOLD_FRAMES = 10; // ≈ 1/3 de seconde de note juste avant de valider

async function startMicQuestion(q) {
  const panel = $('quiz-mic');
  panel.hidden = false;
  $('mic-skip').disabled = false;
  $('mic-note').textContent = '…';
  $('mic-hint').textContent = '';
  $('mic-needle').style.left = '50%';
  $('mic-status').textContent = 'Autorise le micro si ton navigateur le demande…';
  let held = 0;
  const current = index;
  try {
    const stop = await startListening((heard) => {
      if (answered || index !== current) return;
      if (!heard) {
        held = 0;
        $('mic-note').textContent = '…';
        $('mic-hint').textContent = '';
        return;
      }
      $('mic-note').textContent = heard.name;
      $('mic-needle').style.left = `${50 + heard.cents}%`;
      $('mic-hint').textContent = Math.abs(heard.cents) <= 15 ? 'juste' : heard.cents > 0 ? 'un peu haut' : 'un peu bas';
      // On compare le nom de la note (l'octave exacte dépend du modèle d'ocarina).
      held = (heard.midi - q.micTarget.midi) % 12 === 0 ? held + 1 : 0;
      if (held >= HOLD_FRAMES) finishQuestion(true, `Bravo ! C’est bien un ${q.micTarget.label}.`);
    });
    if (answered || index !== current) { stop(); return; }
    stopMic = stop;
    $('mic-status').textContent = 'Le micro écoute : joue la note et tiens-la.';
  } catch {
    micBroken = true;
    panel.hidden = true;
    toFallback(q);
    $('quiz-ocarina').replaceChildren();
    startBuild();
    $('quiz-feedback').textContent = 'Micro indisponible (refusé ou absent) : forme le doigté à la place.';
    $('quiz-feedback').className = '';
  }
}

function skipMic() {
  const q = questions[index];
  if (answered || !q.micTarget) return;
  $('quiz-ocarina').replaceChildren(figure(ocarinaSVG(holeStates(q.micTarget.fingering), { size: 220 }), `Doigté de ${q.micTarget.label}`));
  finishQuestion(false, `Voici le doigté de ${q.micTarget.label}. Tu y arriveras la prochaine fois !`);
}

/* ---------- Tableau des doigtés ---------- */

function openChart() {
  const grid = $('chart-grid');
  grid.replaceChildren();
  for (const spec of ALL_SPECS) {
    const { pitch, accidental } = parseSpec(spec);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'chart-cell';
    const name = document.createElement('strong');
    name.textContent = `${noteLabel(pitch, accidental)} ${spec.startsWith('a/3') || spec.startsWith('b/3') ? 'grave' : parsePitchOctave(spec) === 5 ? 'aigu' : ''}`.trim();
    const staff = document.createElement('div');
    renderStaff(staff, { clef: 'treble', items: [{ pitch, duration: 'w', accidental, rest: false }], width: 90 });
    cell.append(name, ocarinaSVG(holeStates(spec), { size: 140 }), staff);
    cell.addEventListener('click', () => playPitch(soundingPitch(pitch), accidental, 0.8));
    grid.append(cell);
  }
  show('learn-chart');
}
const parsePitchOctave = (spec) => Number(spec[2]);

function nextQuestion() {
  index++;
  if (index >= questions.length) finishLesson();
  else showQuestion();
}

/* ---------- Résultat ---------- */

async function finishLesson() {
  const total = questions.length;
  const passed = correctCount >= lesson.passScore;
  await recordExerciseScore(lesson.id, correctCount, total);
  if (passed) await markLessonCompleted(lesson.id);

  $('result-score').textContent = `${correctCount} sur ${total}`;
  $('result-message').textContent = passed
    ? 'Leçon réussie, bravo !'
    : `Il faut au moins ${lesson.passScore} bonnes réponses. Tu peux réessayer, tu y es presque !`;
  $('result-time').textContent = lesson.timed ? `Temps : ${Math.round((Date.now() - startedAt) / 1000)} secondes` : '';

  const sameTrack = LESSONS.filter((l) => l.track === lesson.track);
  const following = sameTrack[sameTrack.indexOf(lesson) + 1];
  $('result-next').hidden = !(passed && following);
  $('result-next').onclick = () => openIntro(following);
  show('learn-result');
}

/* ---------- Événements ---------- */

$('intro-start').addEventListener('click', beginQuiz);
$('quiz-validate').addEventListener('click', validateBuild);
$('mic-skip').addEventListener('click', skipMic);
$('open-chart').addEventListener('click', openChart);
$('chart-back').addEventListener('click', () => show('learn-home'));
$('intro-back').addEventListener('click', openLearn);
$('quiz-listen').addEventListener('click', () => {
  const q = questions[index];
  if (q?.sound) playSequence(q.sound);
});
$('quiz-next').addEventListener('click', nextQuestion);
$('quiz-quit').addEventListener('click', openLearn);
$('result-retry').addEventListener('click', beginQuiz);
$('result-back').addEventListener('click', openLearn);
