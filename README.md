# Solfège

Site local d'apprentissage du solfège et d'écriture de partitions.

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

## Éditeur au clavier

Le « Guide des touches » à droite de la partition liste tous les raccourcis (touche `H` pour l'afficher ou le masquer ;
ton choix est retenu). En résumé : `R B N C D` choisissent la durée de la prochaine note, `P` la pointe, `S` place un
silence, les flèches déplacent la sélection ou la note, `+` `-` `=` posent dièse, bémol, bécarre, `Maj` + lettre
modifie la note sélectionnée, `M` ajoute une mesure, `Espace` lance l'écoute, `K` affiche le clavier de piano.
Les raccourcis sont dans `js/editor/editor.js` (gestionnaire `keydown`) ; si tu en ajoutes, pense au guide dans `index.html`.

## Utiliser le site comme une application

Le site est une application web installable (PWA) : après la première visite, il fonctionne aussi sans connexion.

- **Chrome / Edge (ordinateur)** : bouton « Installer l'application » dans l'en-tête du site, ou icône d'installation dans la barre d'adresse.
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».
- **iPhone / iPad (Safari)** : bouton Partager → « Sur l'écran d'accueil ».

L'installation demande une adresse en `http://localhost` ou en `https://` : elle marche avec `python -m http.server` ou une fois le site hébergé.

**Quand tu modifies un fichier**, change `CACHE_VERSION` dans `sw.js` (ex. `solfege-v2`) et ajoute tout nouveau fichier à la liste `ASSETS`,
sinon l'application peut continuer à afficher l'ancienne copie.

## Mettre le site en ligne

Le site est 100 % statique (aucun serveur à gérer).

### GitHub Pages (gratuit)

1. Crée un dépôt sur GitHub (ex. `solfege`), puis, dans ce dossier :

        git init
        git add .
        git commit -m "Solfège"
        git branch -M main
        git remote add origin https://github.com/<ton-compte>/solfege.git
        git push -u origin main

2. Sur GitHub : **Settings → Pages → Build and deployment → Source : Deploy from a branch → `main` / `(root)`** → Save.
3. Après une minute, le site est sur `https://<ton-compte>.github.io/solfege/`.

### Vercel (gratuit)

1. Pousse le dossier sur GitHub comme ci-dessus.
2. Sur vercel.com : **Add New → Project**, importe le dépôt. Framework : « Other », aucune commande de build, dossier de sortie : racine. Deploy.

### À savoir

- Les partitions et la progression sont gardées **dans le navigateur, par adresse** : la version `localhost:8080`, la version en ligne et chaque appareil ont chacun leurs propres données.
  Pour les transférer : « Tout sauvegarder » (page *Mes partitions*), puis « Importer une sauvegarde » sur l'autre adresse.
- Un dépôt public rend le code visible, mais pas tes données (elles restent chez toi).

## Ocarina

Le parcours « Ocarina » est fait pour un ocarina 12 trous en Do (alto C, doigté de la notice Deekec).
Les notes sont écrites comme dans la notice (le Do grave sur la petite ligne sous la portée) ; l'ocarina sonne une octave plus haut.

- `js/ocarina/fingerings.js` : la table des doigtés. Pour corriger un doigté, modifie la liste de trous de la note.
- `js/ocarina/diagram.js` : le dessin de l'ocarina (SVG), cliquable dans l'exercice « forme le doigté ».
- `js/ocarina/pitch.js` : reconnaissance de la note jouée au micro (algorithme YIN). Le son est analysé dans le navigateur, rien n'est enregistré ni envoyé.
  Le micro ne marche qu'en `http://localhost` ou en `https://`. Sans micro, les questions « joue la note » deviennent « forme le doigté ».
- Dans l'éditeur, la case « Doigtés d'ocarina » (touche `O`) affiche le doigté sous chaque note, aussi dans le PDF.
