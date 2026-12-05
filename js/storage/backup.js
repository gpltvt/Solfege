// Export / import : sauvegarde complète (progression + partitions)
// et export d'une seule partition, au format JSON.

import { STORES, getAll, put, clear } from './db.js';
import { getProgress } from './progress.js';
import { SCHEMA_VERSION } from '../models.js';

const APP_ID = 'solfege-app';

function download(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const slug = (text) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'partition';

export async function downloadBackup() {
  const backup = {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    scores: await getAll(STORES.SCORES),
    progress: await getProgress(),
  };
  download(`solfege-sauvegarde-${backup.exportedAt.slice(0, 10)}.json`, backup);
}

export function downloadScore(score) {
  download(`${slug(score.title)}.json`, { app: APP_ID, schemaVersion: SCHEMA_VERSION, scores: [score] });
}

// mode "merge" : ajoute/remplace par identifiant ; "replace" : efface tout avant.
export async function importBackup(file, { mode = 'merge' } = {}) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("Ce fichier n'est pas un JSON valide.");
  }
  if (data.app !== APP_ID || !Array.isArray(data.scores)) {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
  }

  if (mode === 'replace') {
    await clear(STORES.SCORES);
  }
  for (const score of data.scores) {
    await put(STORES.SCORES, score);
  }
  if (data.progress) {
    await put(STORES.PROGRESS, data.progress);
  }
  return { scores: data.scores.length, progress: Boolean(data.progress) };
}
