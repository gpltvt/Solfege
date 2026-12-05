# Solfège
Site local d'apprentissage du solfège et d'écriture de partitions.

## Histoire du site
Joueuse de piano en autodidacte depuis 2020, le solfège n'a jamais fait partie de mon parcours. Aujourd'hui, le développement de cet outil me permet d'apprendre le solfège pas à pas, pour le piano et **bientôt** pour l'ocarina.

## Ce qu'on peut y faire
### Apprendre
3 parcours, à suivre dans l'ordre, ou pas:
| Parcours | Pour quoi faire ? |
|---|---|
| **Principal** | Les notes en clé de sol et de fa, les durées, les silences, les armures… Chaque leçon réussie débloque la suivante. |
| **Oreille** | Est-ce que ça monte ou ça descend ? Quel intervalle ? On entraîne l'écoute. |
| **Technique** | Des exercices rapides pour retrouver les notes sur le clavier sans réfléchir. |

La progression est conservée, on reprend exactement là où on s'arrête.

### Écrire ses partitions
- Clique sur la portée pour poser une note, puis **tout se fait au clavier** : flèches pour monter ou descendre, `+` pour un dièse, `N` pour une noire…
- Un **guide des touches** reste à côté de la partition (touche `H`) : pas besoin de retenir quoi que ce soit.
- Un petit **piano flottant** (touche `K`) pour jouer les notes au lieu de les placer.
- **Écoute** ta partition avec `Espace`.
- Clés de sol et de fa, 15 armures, mesures 4/4, 3/4, 2/4 et 6/8, notes pointées.
- **Export en PDF** joliment mis en page, prêt à imprimer et poser sur le pupitre.

L'application de solfège peut s'installer comme une vraie application, sur ordinateur et téléphone, et fonctionne même hors ligne.

## Et les données?
Pas de compte ni de serveur, les partitions sont enregistrées dans le navigateur.
Pour passer les données sur un autre appareil ou pour les conserver directement sur l'ordinateur: Mes partitions -> Tout sauvegarder.

## Lancer le site

Les modules JavaScript ne fonctionnent pas en ouvrant `index.html` directement
(`file://`). Il faut le servir en local, depuis ce dossier :

    python -m http.server 8080

puis ouvrir http://localhost:8080 (garde toujours le même port : les données
du navigateur sont rattachées à l'adresse, port compris).

## Structure

- `index.html`, `css/style.css` : pages et style (variables de couleur en haut du CSS : `--green`, `--brown`, `--sand`…)
- `manifest.webmanifest`, `sw.js`, `icons/`, `fonts/` : application installable, mode hors ligne, icônes, polices (Literata et Figtree, licence OFL)
- `js/main.js` : navigation (#learn, #scores, #editor/<id>)
- `js/models.js` : format des partitions et de la progression
- `js/music.js` : théorie musicale (degrés, durées, fréquences)
- `js/audio.js` : aperçu sonore et lecture (Web Audio)
- `js/storage/` : IndexedDB, partitions, progression, export/import JSON
- `js/learn/` : parcours d'apprentissage : leçons (`lessons.js`), générateurs de questions (`exercises.js`), portée des exercices (`staff.js`), interface (`learn.js`)
- `js/editor/` : éditeur (`editor.js`), affichage VexFlow + clics (`render.js`), clavier de piano (`piano.js`), panneau flottant déplaçable (`floating.js`)
- `js/vendor/vexflow.js` : VexFlow 4.2.5 (licence MIT), copié ici pour fonctionner hors ligne

## Export PDF

Dans l'éditeur, « Exporter en PDF » ouvre la fenêtre d'impression du navigateur :
choisis « Enregistrer au format PDF » comme imprimante. Le titre de la partition devient le nom du fichier proposé.

## Armures

Le sélecteur « Armure » de l'éditeur propose les 15 tonalités (de 7 bémols à 7 dièses). Les notes concernées
sont alors altérées automatiquement : la note reste « sans signe » sur la partition, comme sur du papier, mais
elle sonne avec son dièse ou son bémol. Un signe écrit (♯, ♭, ♮) reste valable jusqu'à la barre de mesure, sur la
même hauteur. Les règles sont dans `js/music.js` (`resolveAccidentals`).

## Utiliser le site comme une application

L'installation demande une adresse en `http://localhost` ou en `https://` : elle marche avec `python -m http.server` ou une fois le site hébergé.

**Quand tu modifies un fichier**, change `CACHE_VERSION` dans `sw.js` (ex. `solfege-v2`) et ajoute tout nouveau fichier à la liste `ASSETS`,
sinon l'application peut continuer à afficher l'ancienne copie.

<p align="center"><sub>Fait avec le coeur par <a href="https://github.com/gpltvt">gpltvt</a></sub></p>