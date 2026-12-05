// Modèles de données de l'application.
// Les hauteurs et durées suivent le format de VexFlow pour pouvoir
// afficher directement les partitions : pitch "c/4", durée "w" | "h" | "q" | "8" | "16".

export const SCHEMA_VERSION = 1;

export function createNote({ pitch = 'c/4', duration = 'q', accidental = null, rest = false, dotted = false } = {}) {
  return { pitch, duration, accidental, rest, dotted };
}

export function createMeasure() {
  return { notes: [] };
}

export function createScore({
  title = 'Sans titre',
  clef = 'treble',
  keySignature = 'C',
  timeSignature = { beats: 4, beatType: 4 },
  tempo = 90,
} = {}) {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    schemaVersion: SCHEMA_VERSION,
    title,
    clef,
    keySignature,
    timeSignature,
    tempo,
    measures: [createMeasure()],
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultProgress() {
  return {
    key: 'main',
    level: 1,
    completedLessons: [],
    exerciseScores: {}, // { exerciseId: { best, total, attempts, lastPlayed } }
    updatedAt: new Date().toISOString(),
  };
}
