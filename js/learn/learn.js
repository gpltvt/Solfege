// Espace « Apprendre » : liste des parcours, leçons, questions et résultats.

import { TRACKS, LESSONS } from './lessons.js';
import { makeQuestions, noteLabel } from './exercises.js';
import { renderStaff } from './staff.js';
import { createPiano } from '../editor/piano.js';
import { getProgress, markLessonCompleted, recordExerciseScore } from '../storage/progress.js';
import { playPitch, playSequence } from '../audio.js';
import { midiNumber } from '../music.js';

const $ = (id) => document.getElementById(id);
const PANELS = ['learn-home', 'learn-intro', 'learn-quiz', 'learn-result'];

let trackId = 'main';
let lesson = null;
let questions = [];
let index = 0;
let correctCount = 0;
let answered = false;
let startedAt = 0;
let nextTimer = null;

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
  await renderHome();
  show('learn-home');
}

export function leaveLearn() {
  clearTimeout(nextTimer);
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
  for (const answer of q.answers ?? []) {
    const el = button(answer.label, () => onAnswer(answer.id));
    el.dataset.id = answer.id;
    answers.append(el);
  }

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
$('intro-back').addEventListener('click', openLearn);
$('quiz-listen').addEventListener('click', () => {
  const q = questions[index];
  if (q?.sound) playSequence(q.sound);
});
$('quiz-next').addEventListener('click', nextQuestion);
$('quiz-quit').addEventListener('click', openLearn);
$('result-retry').addEventListener('click', beginQuiz);
$('result-back').addEventListener('click', openLearn);
