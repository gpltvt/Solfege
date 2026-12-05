// Progression de l'utilisateur dans le parcours d'apprentissage.
// Un seul enregistrement (clé "main") contient tout.

import { STORES, get, put, clear } from './db.js';
import { createDefaultProgress } from '../models.js';

export async function getProgress() {
  return (await get(STORES.PROGRESS, 'main')) ?? createDefaultProgress();
}

async function save(progress) {
  progress.updatedAt = new Date().toISOString();
  await put(STORES.PROGRESS, progress);
  return progress;
}

export async function markLessonCompleted(lessonId) {
  const progress = await getProgress();
  if (!progress.completedLessons.includes(lessonId)) {
    progress.completedLessons.push(lessonId);
  }
  // Le niveau monte avec chaque leçon du parcours principal (identifiants « main-… »).
  progress.level = 1 + progress.completedLessons.filter((id) => id.startsWith('main-')).length;
  return save(progress);
}

// Enregistre un résultat d'exercice (score sur total) et garde le meilleur.
export async function recordExerciseScore(exerciseId, score, total) {
  const progress = await getProgress();
  const previous = progress.exerciseScores[exerciseId];
  progress.exerciseScores[exerciseId] = {
    best: Math.max(score, previous?.best ?? 0),
    total,
    attempts: (previous?.attempts ?? 0) + 1,
    lastPlayed: new Date().toISOString(),
  };
  return save(progress);
}

export async function resetProgress() {
  await clear(STORES.PROGRESS);
}
