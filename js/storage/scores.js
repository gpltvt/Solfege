// Bibliothèque de partitions : créer, lire, modifier, supprimer, dupliquer.

import { STORES, getAll, get, put, remove } from './db.js';
import { createScore } from '../models.js';

export async function listScores() {
  const scores = await getAll(STORES.SCORES);
  return scores.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getScore(id) {
  return get(STORES.SCORES, id);
}

// Crée une nouvelle partition et l'enregistre.
export async function createAndSaveScore(options) {
  const score = createScore(options);
  await put(STORES.SCORES, score);
  return score;
}

// Enregistre une partition existante (met à jour la date de modification).
export async function saveScore(score) {
  score.updatedAt = new Date().toISOString();
  await put(STORES.SCORES, score);
  return score;
}

export function deleteScore(id) {
  return remove(STORES.SCORES, id);
}

export async function duplicateScore(id) {
  const original = await getScore(id);
  if (!original) return null;
  const now = new Date().toISOString();
  const copy = {
    ...structuredClone(original),
    id: crypto.randomUUID(),
    title: `${original.title} (copie)`,
    createdAt: now,
    updatedAt: now,
  };
  await put(STORES.SCORES, copy);
  return copy;
}
