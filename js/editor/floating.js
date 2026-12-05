// Rend un panneau flottant déplaçable (souris, doigt ou flèches du clavier) et retient sa position.

export function makeDraggable(panel, handle, resetButton, storageKey) {
  const read = () => { try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; } };
  const write = (value) => {
    try {
      if (value) localStorage.setItem(storageKey, JSON.stringify(value));
      else localStorage.removeItem(storageKey);
    } catch { /* stockage indisponible : la position ne sera simplement pas retenue */ }
  };
  let custom = read(); // { left, top } si l'utilisatrice l'a déplacé, sinon null (position d'origine)

  // Place le panneau en le gardant entièrement dans la fenêtre.
  function place(left, top) {
    const { width, height } = panel.getBoundingClientRect();
    custom = {
      left: Math.round(Math.min(Math.max(0, left), Math.max(0, window.innerWidth - width))),
      top: Math.round(Math.min(Math.max(0, top), Math.max(0, window.innerHeight - height))),
    };
    Object.assign(panel.style, { left: `${custom.left}px`, top: `${custom.top}px`, right: 'auto', bottom: 'auto' });
  }

  function reset() {
    custom = null;
    write(null);
    Object.assign(panel.style, { left: '', top: '', right: '', bottom: '' });
  }

  // À appeler quand le panneau devient visible ou que la fenêtre change de taille.
  function apply() {
    if (custom) place(custom.left, custom.top);
  }

  handle.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    event.preventDefault();
    const rect = panel.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    const move = (e) => place(e.clientX - offsetX, e.clientY - offsetY);
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      write(custom);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  });

  // Au clavier : flèches = 20 px (Maj = 80 px). On arrête l'événement pour ne pas déplacer les notes de la partition.
  handle.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 80 : 20;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panel.getBoundingClientRect();
    place(rect.left + move[0], rect.top + move[1]);
    write(custom);
  });

  resetButton.addEventListener('click', reset);
  window.addEventListener('resize', () => { if (!panel.hidden) apply(); });

  return { apply };
}
