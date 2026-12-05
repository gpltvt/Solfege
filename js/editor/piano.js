// Clavier de piano à l'écran (2 octaves). Optionnel : affiché ou masqué depuis l'éditeur.

const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const NAMES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const HAS_SHARP = new Set(['c', 'd', 'f', 'g', 'a']); // touche noire à droite de ces notes

export function createPiano(root, onKey) {
  function build(firstOctave) {
    root.replaceChildren();
    const octaves = [firstOctave, firstOctave + 1];
    const totalWhite = octaves.length * 7;
    let whiteIndex = 0;

    for (const octave of octaves) {
      LETTERS.forEach((letter, i) => {
        const white = document.createElement('button');
        white.type = 'button';
        white.className = 'white';
        white.setAttribute('aria-label', `${NAMES[i]} ${octave}`);
        white.textContent = i === 0 ? `${NAMES[i]} ${octave}` : NAMES[i];
        white.addEventListener('click', () => onKey(`${letter}/${octave}`, null));
        root.append(white);
        whiteIndex++;

        if (HAS_SHARP.has(letter)) {
          const black = document.createElement('button');
          black.type = 'button';
          black.className = 'black';
          black.style.left = `${(whiteIndex / totalWhite) * 100}%`;
          black.setAttribute('aria-label', `${NAMES[i]} dièse ${octave}`);
          black.addEventListener('click', () => onKey(`${letter}/${octave}`, '#'));
          root.append(black);
        }
      });
    }
  }

  return { setOctave: build };
}
