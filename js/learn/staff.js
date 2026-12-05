// Petite portée pour les exercices : affiche une ou plusieurs notes (ou silences) avec VexFlow.

import { CLEF_INFO, keyInfo } from '../music.js';

// items : [{ pitch, duration, accidental, rest }]
// keySignature : armure à afficher après la clé (ex. 'G'). items peut être vide (armure seule).
export function renderStaff(container, { clef = 'treble', items, width = 200, keySignature = 'C' }) {
  const VF = window.Vex.Flow;
  container.replaceChildren();

  // Chaque altération à la clé prend de la place : on élargit la portée en conséquence.
  const total = width + keyInfo(keySignature).count * 14;
  const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG);
  renderer.resize(total + 20, 130);
  const ctx = renderer.getContext();
  const stave = new VF.Stave(10, 0, total);
  stave.addClef(clef);
  if (keySignature !== 'C') stave.addKeySignature(keySignature);
  stave.setContext(ctx).draw();
  if (items.length === 0) {
    container.querySelector('svg')?.setAttribute('role', 'img');
    container.querySelector('svg')?.setAttribute('aria-label', 'Portée musicale avec une armure');
    return;
  }

  const notes = items.map((item) => {
    const note = new VF.StaveNote({
      clef,
      keys: [item.rest ? CLEF_INFO[clef].restPitch : item.pitch],
      duration: item.rest ? `${item.duration}r` : item.duration,
      auto_stem: true,
    });
    if (!item.rest && item.accidental) note.addModifier(new VF.Accidental(item.accidental), 0);
    return note;
  });

  const voice = new VF.Voice({ num_beats: Math.max(1, items.length), beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
  voice.addTickables(notes);
  const beams = VF.Beam.generateBeams(notes);
  new VF.Formatter().joinVoices([voice]).format([voice], Math.max(40, stave.getNoteEndX() - stave.getNoteStartX() - 20));
  voice.draw(ctx, stave);
  beams.forEach((beam) => beam.setContext(ctx).draw());

  const svg = container.querySelector('svg');
  svg?.setAttribute('role', 'img');
  svg?.setAttribute('aria-label', 'Portée musicale');
}
