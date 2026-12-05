// Son : aperçu d'une note et lecture de la partition (Web Audio, sans fichier audio).

import { frequency, noteBeats, resolveAccidentals } from './music.js';

let ctx = null;
let current = { oscillators: [], timer: null };
let sequence = [];

function audioContext() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, duration) {
  const ac = audioContext();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.25, start + 0.02);
  gain.gain.setValueAtTime(0.25, Math.max(start + 0.02, start + duration - 0.08));
  gain.gain.linearRampToValueAtTime(0, start + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
  return osc;
}

export function playPitch(pitch, accidental, seconds = 0.5) {
  tone(frequency(pitch, accidental), audioContext().currentTime, seconds);
}

export function isPlaying() {
  return current.timer !== null;
}

export function stopPlayback() {
  current.oscillators.forEach((osc) => { try { osc.stop(); } catch { /* déjà arrêté */ } });
  clearTimeout(current.timer);
  current = { oscillators: [], timer: null };
}

export function playScore(score, onEnd) {
  stopPlayback();
  const ac = audioContext();
  const secondsPerBeat = 60 / score.tempo;
  const accidentals = resolveAccidentals(score);
  let time = ac.currentTime + 0.1;
  for (const measure of score.measures) {
    for (const note of measure.notes) {
      const length = noteBeats(note) * secondsPerBeat;
      if (!note.rest) current.oscillators.push(tone(frequency(note.pitch, accidentals.get(note)), time, length * 0.95));
      time += length;
    }
  }
  current.timer = setTimeout(() => {
    current = { oscillators: [], timer: null };
    onEnd?.();
  }, (time - ac.currentTime) * 1000 + 100);
}

// Joue des notes les unes après les autres : [{ pitch, accidental }]. Un nouvel appel coupe le précédent.
export function playSequence(notes, seconds = 0.7) {
  sequence.forEach((osc) => { try { osc.stop(); } catch { /* déjà arrêté */ } });
  sequence = [];
  const ac = audioContext();
  let time = ac.currentTime + 0.05;
  for (const note of notes) {
    sequence.push(tone(frequency(note.pitch, note.accidental ?? null), time, seconds * 0.95));
    time += seconds;
  }
}
