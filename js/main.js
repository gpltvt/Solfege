// Point d'entrée : navigation entre les espaces (Apprendre, Mes partitions, Éditeur).

import { listScores, createAndSaveScore, deleteScore, duplicateScore } from './storage/scores.js';
import { downloadBackup, downloadScore, importBackup } from './storage/backup.js';
import { openEditor, closeEditor } from './editor/editor.js';
import { openLearn, leaveLearn } from './learn/learn.js';

const views = {
  learn: document.getElementById('view-learn'),
  scores: document.getElementById('view-scores'),
  editor: document.getElementById('view-editor'),
};
const navLinks = document.querySelectorAll('[data-view]');

// L'adresse est de la forme #learn, #scores ou #editor/<id de la partition>.
function parseHash() {
  const [name = '', param = ''] = location.hash.slice(1).split('/');
  return { name, param };
}

async function showView() {
  const { name, param } = parseHash();
  const target = views[name] ? name : 'learn';
  for (const [key, el] of Object.entries(views)) el.hidden = key !== target;

  const highlighted = target === 'editor' ? 'scores' : target;
  navLinks.forEach((link) => link.setAttribute('aria-current', String(link.dataset.view === highlighted)));

  if (target !== 'editor') await closeEditor();
  if (target !== 'learn') leaveLearn();
  if (target === 'scores') renderScores();
  if (target === 'learn') openLearn();
  if (target === 'editor' && !(await openEditor(param))) location.hash = '#scores';
}

async function renderScores() {
  const list = document.getElementById('score-list');
  const scores = await listScores();
  list.replaceChildren();
  if (scores.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = "Aucune partition pour l'instant. Crée-en une pour commencer.";
    list.append(empty);
    return;
  }
  for (const score of scores) {
    const item = document.createElement('li');
    item.className = 'score-row';

    const info = document.createElement('div');
    info.className = 'score-info';
    const title = document.createElement('strong');
    title.textContent = score.title;
    const count = score.measures.reduce((total, measure) => total + measure.notes.length, 0);
    const meta = document.createElement('span');
    meta.textContent = `${count} note${count > 1 ? 's' : ''} · modifiée le ${new Date(score.updatedAt).toLocaleDateString('fr-FR')}`;
    info.append(title, meta);

    const menu = document.createElement('details');
    menu.className = 'menu';
    const summary = document.createElement('summary');
    summary.setAttribute('aria-label', `Autres actions pour « ${score.title} »`);
    summary.textContent = '⋯';
    const choices = document.createElement('div');
    choices.className = 'menu-list';
    choices.append(
      actionButton('Dupliquer', async () => { await duplicateScore(score.id); renderScores(); }),
      actionButton('Exporter', () => { menu.open = false; downloadScore(score); }),
      actionButton('Supprimer', async () => {
        menu.open = false;
        if (confirm(`Supprimer « ${score.title} » ?`)) { await deleteScore(score.id); renderScores(); }
      }, 'danger')
    );
    menu.append(summary, choices);

    item.append(
      info,
      actionButton('Ouvrir', () => { location.hash = `#editor/${score.id}`; }, 'primary'),
      menu
    );
    list.append(item);
  }
}

function actionButton(label, onClick, className = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (className) button.className = className;
  button.addEventListener('click', onClick);
  return button;
}

// Un menu « ⋯ » ouvert se referme quand on clique ailleurs.
document.addEventListener('click', (event) => {
  document.querySelectorAll('details.menu[open]').forEach((menu) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});

// « Nouvelle partition » crée la partition puis ouvre directement l'éditeur.
document.getElementById('new-score').addEventListener('click', async () => {
  const count = (await listScores()).length + 1;
  const score = await createAndSaveScore({ title: `Partition ${count}` });
  location.hash = `#editor/${score.id}`;
});

document.getElementById('export-all').addEventListener('click', downloadBackup);

document.getElementById('import-file').addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  const message = document.getElementById('import-message');
  try {
    const result = await importBackup(file);
    message.textContent = `Import réussi : ${result.scores} partition(s).`;
    renderScores();
  } catch (error) {
    message.textContent = error.message;
  }
  event.target.value = '';
});

window.addEventListener('hashchange', showView);
showView();

/* ---------- Application installable (PWA) ---------- */

let installPrompt = null;
const installButton = document.getElementById('install-app');
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});
window.addEventListener('appinstalled', () => { installButton.hidden = true; });

// Le service worker garde les fichiers en cache : le site s'ouvre aussi sans connexion.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => { /* ignoré : le site marche sans */ });
}
