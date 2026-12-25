// Affichage de la partition avec VexFlow + détection des clics.
// VexFlow est chargé par une balise <script> (js/vendor/vexflow.js) : variable globale Vex.

import { CLEF_INFO, measureBeats, measureCapacity, stepFromY } from '../music.js';
import { fingeringSpec, holeStates } from '../ocarina/fingerings.js';
import { ocarinaGroup } from '../ocarina/diagram.js';

export const LAYOUT = { margin: 10, rowHeight: 150, minMeasureWidth: 280 };
const SELECT_COLOR = '#B3402A';
const FINGERING_SPACE = 58; // hauteur ajoutée à chaque ligne quand les doigtés d'ocarina sont affichés
const FINGERING_WIDTH = 50;

// options.pageRows : si présent, la partition est découpée en « pages » de ce nombre de lignes (impression PDF).
// options.fingerings : Map note -> altération réelle ; si présent, le doigté d'ocarina est dessiné sous chaque note.
export function renderScore(container, score, selection, options = {}) {
  const VF = window.Vex.Flow;
  container.replaceChildren();
  const rowHeight = LAYOUT.rowHeight + (options.fingerings ? FINGERING_SPACE : 0);

  const width = Math.max(320, container.clientWidth);
  const usable = width - 2 * LAYOUT.margin;
  const perRow = Math.max(1, Math.floor(usable / LAYOUT.minMeasureWidth));
  const measureWidth = usable / perRow;
  const rows = Math.ceil(score.measures.length / perRow);
  const ts = score.timeSignature;
  const capacity = measureCapacity(ts);

  const pageSize = options.pageRows ?? rows;
  const pageContexts = [];
  const contextForPage = (page) => {
    if (!pageContexts[page]) {
      const host = pageSize === rows ? container : container.appendChild(Object.assign(document.createElement('div'), { className: 'print-page' }));
      const renderer = new VF.Renderer(host, VF.Renderer.Backends.SVG);
      renderer.resize(width, Math.min(pageSize, rows - page * pageSize) * rowHeight + 10);
      pageContexts[page] = renderer.getContext();
    }
    return pageContexts[page];
  };
  const layout = { svg: null, clef: score.clef, measures: [] };

  score.measures.forEach((measure, m) => {
    const col = m % perRow;
    const row = Math.floor(m / perRow);
    const ctx = contextForPage(Math.floor(row / pageSize));
    const stave = new VF.Stave(LAYOUT.margin + col * measureWidth, (row % pageSize) * rowHeight, measureWidth);
    if (col === 0) {
      stave.addClef(score.clef);
      if (score.keySignature && score.keySignature !== 'C') stave.addKeySignature(score.keySignature);
    }
    if (m === 0) stave.addTimeSignature(`${ts.beats}/${ts.beatType}`);
    if (m === score.measures.length - 1) stave.setEndBarType(VF.Barline.type.END);
    stave.setContext(ctx).draw();

    const spacing = stave.getSpacingBetweenLines();
    const topLineY = stave.getYForLine(0);
    const info = {
      m, spacing, topLineY,
      x: stave.getX(), width: stave.getWidth(),
      top: Math.max(0, topLineY - 5 * spacing),
      bottom: topLineY + 9 * spacing,
      notes: [],
    };
    layout.measures.push(info);
    if (measure.notes.length === 0) return;

    const vfNotes = measure.notes.map((n, i) => {
      const note = new VF.StaveNote({
        clef: score.clef,
        keys: [n.rest ? CLEF_INFO[score.clef].restPitch : n.pitch],
        duration: `${n.duration}${n.dotted ? 'd' : ''}${n.rest ? 'r' : ''}`,
        auto_stem: true,
      });
      if (!n.rest && n.accidental) note.addModifier(new VF.Accidental(n.accidental), 0);
      if (n.dotted) VF.Dot.buildAndAttach([note], { all: true });
      if (selection && selection.m === m && selection.n === i) {
        note.setStyle({ fillStyle: SELECT_COLOR, strokeStyle: SELECT_COLOR });
        note.getModifiers().forEach((mod) => mod.setStyle({ fillStyle: SELECT_COLOR, strokeStyle: SELECT_COLOR }));
      }
      return note;
    });

    const voice = new VF.Voice({ num_beats: ts.beats, beat_value: ts.beatType }).setMode(VF.Voice.Mode.SOFT);
    voice.addTickables(vfNotes);
    const beams = VF.Beam.generateBeams(vfNotes);

    // La largeur utilisée est proportionnelle au remplissage : il reste de la place à droite pour ajouter des notes.
    const available = stave.getNoteEndX() - stave.getNoteStartX() - 16;
    const filled = measureBeats(measure) / capacity;
    const formatter = new VF.Formatter().joinVoices([voice]);
    const wanted = Math.max(formatter.preCalculateMinTotalWidth([voice]) + 10, available * Math.max(0.3, filled));
    formatter.format([voice], Math.min(available, wanted));

    voice.draw(ctx, stave);
    beams.forEach((beam) => beam.setContext(ctx).draw());

    vfNotes.forEach((note, i) => {
      const x = note.getAbsoluteX();
      info.notes.push({ cx: x + 6, y: note.getYs()[0] });
      const n = measure.notes[i];
      if (options.fingerings && !n.rest) drawFingering(ctx.svg, n, options.fingerings.get(n), x + 6, topLineY + 8.2 * spacing);
    });
  });

  layout.svg = container.querySelector('svg');
  return layout;
}

// Petit schéma d'ocarina sous une note ; une note que l'ocarina ne peut pas jouer est marquée d'une croix.
function drawFingering(svg, note, accidental, x, y) {
  const spec = fingeringSpec(note.pitch, accidental ?? null);
  if (spec) {
    svg.append(ocarinaGroup(holeStates(spec), x, y, FINGERING_WIDTH));
    return;
  }
  const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  Object.entries({ x, y: y + 16, 'text-anchor': 'middle', 'font-size': 16, fill: SELECT_COLOR, 'font-family': 'sans-serif' })
    .forEach(([k, v]) => text.setAttribute(k, v));
  text.textContent = '×';
  const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
  title.textContent = 'Note trop grave ou trop aiguë pour l’ocarina';
  text.append(title);
  svg.append(text);
}

// Retrouve ce qui se trouve sous le clic (coordonnées relatives au SVG).
// -> { type: 'note', m, n }  : clic sur une note existante
// -> { type: 'empty', m, index, step } : clic sur une zone libre (index = position d'insertion)
export function hitTest(layout, px, py) {
  for (const meas of layout.measures) {
    if (px < meas.x || px > meas.x + meas.width || py < meas.top || py > meas.bottom) continue;

    let best = null;
    let bestDistance = Infinity;
    meas.notes.forEach((note, i) => {
      const dx = Math.abs(px - note.cx);
      const dy = Math.abs(py - note.y);
      if (dx <= 14 && dy <= meas.spacing * 1.2 && dx < bestDistance) {
        best = i;
        bestDistance = dx;
      }
    });
    if (best !== null) return { type: 'note', m: meas.m, n: best };

    return {
      type: 'empty',
      m: meas.m,
      index: meas.notes.filter((note) => note.cx < px).length,
      step: stepFromY(py, layout.clef, meas.topLineY, meas.spacing),
    };
  }
  return null;
}

