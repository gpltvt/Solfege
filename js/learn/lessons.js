// Contenu pédagogique : parcours et leçons. Pour ajouter une leçon, ajoute un objet à LESSONS.
// exercise.type : noteName | durationName | restName | beatsCount | pianoKey | earDirection | earInterval | earContour | earDegree
//                 | keyCount | keyName | noteInKey | pianoKeyInKey (armures)

import { pitchToStep, stepToPitch } from '../music.js';

export const TRACKS = [
  {
    id: 'main', title: 'Parcours principal', linear: true,
    description: 'Une progression pas à pas : chaque leçon réussie débloque la suivante.',
  },
  {
    id: 'ear', title: 'Oreille', linear: false,
    description: 'Entraîne ton oreille relative : reconnaître la direction, les intervalles et les notes. Toutes les leçons sont libres.',
  },
  {
    id: 'tech', title: 'Technique', linear: false,
    description: 'Gagne en vitesse et en aisance : lecture rapide, recherche des touches du piano, comptage des temps. Toutes les leçons sont libres.',
  },
];

// Notes naturelles de from à to (ex. naturals('c/4', 'g/4') -> c/4 d/4 e/4 f/4 g/4).
const naturals = (from, to) => {
  const notes = [];
  for (let step = pitchToStep(from); step <= pitchToStep(to); step++) notes.push(stepToPitch(step));
  return notes;
};
// Les notes à travailler apparaissent deux fois plus souvent.
const mix = (base, focus) => [...base, ...focus, ...focus];

export const LESSONS = [
  /* ----- Parcours principal ----- */
  {
    id: 'main-1', track: 'main', title: 'Les notes de Do à Sol (clé de sol)',
    intro: [
      'La portée a cinq lignes, comptées du bas vers le haut. La clé de sol s’enroule autour de la 2e ligne : c’est là que se trouve le Sol.',
      'Le Do central est juste sous la portée, sur une petite ligne supplémentaire. Ensuite : le Ré est juste sous la 1re ligne, le Mi est sur la 1re ligne, le Fa dans le 1er interligne et le Sol sur la 2e ligne.',
    ],
    exercise: { type: 'noteName', clef: 'treble', pool: naturals('c/4', 'g/4') }, count: 10, passScore: 8,
  },
  {
    id: 'main-2', track: 'main', title: 'La, Si et Do aigu',
    intro: [
      'On continue vers le haut : le La est dans le 2e interligne, le Si sur la 3e ligne (la ligne du milieu) et le Do aigu dans le 3e interligne.',
      'Les notes de la leçon précédente reviennent aussi pour réviser.',
    ],
    exercise: { type: 'noteName', clef: 'treble', pool: mix(naturals('c/4', 'g/4'), ['a/4', 'b/4', 'c/5']) }, count: 10, passScore: 8,
  },
  {
    id: 'main-3', track: 'main', title: 'Les notes aiguës : Ré à La',
    intro: [
      'Le Ré aigu est sur la 4e ligne, le Mi dans le 4e interligne et le Fa sur la 5e ligne (celle du haut).',
      'Le Sol est juste au-dessus de la portée, et le La sur une petite ligne supplémentaire au-dessus.',
    ],
    exercise: { type: 'noteName', clef: 'treble', pool: mix(naturals('e/4', 'c/5'), naturals('d/5', 'a/5')) }, count: 10, passScore: 8,
  },
  {
    id: 'main-4', track: 'main', title: 'Toute la clé de sol',
    intro: ['Révision générale : toutes les notes que tu as vues, du Do central au La aigu, mélangées.'],
    exercise: { type: 'noteName', clef: 'treble', pool: naturals('c/4', 'a/5') }, count: 12, passScore: 10,
  },
  {
    id: 'main-5', track: 'main', title: 'La durée des notes',
    intro: [
      'La forme d’une note indique sa durée. La ronde est une tête vide sans queue : elle dure 4 temps. La blanche est une tête vide avec une queue : 2 temps.',
      'La noire est une tête pleine avec une queue : 1 temps. La croche a en plus un crochet : elle dure un demi-temps.',
    ],
    exercise: { type: 'durationName', pool: ['w', 'h', 'q', '8'] }, count: 10, passScore: 8,
  },
  {
    id: 'main-6', track: 'main', title: 'Les silences',
    intro: [
      'Chaque durée de note a son silence. La pause (4 temps) est un petit rectangle qui pend sous une ligne. La demi-pause (2 temps) est un rectangle posé sur une ligne.',
      'Le soupir (1 temps) ressemble à un éclair. Le demi-soupir (un demi-temps) ressemble à un 7 avec un point.',
    ],
    exercise: { type: 'restName', pool: ['w', 'h', 'q', '8'] }, count: 10, passScore: 8,
  },
  {
    id: 'main-7', track: 'main', title: 'La clé de fa : Sol grave à Sol',
    intro: [
      'La clé de fa sert pour les notes graves. Les deux points entourent la 4e ligne, qui est un Fa.',
      'Les lignes, du bas vers le haut : Sol, Si, Ré, Fa, La. Les interlignes : La, Do, Mi, Sol.',
    ],
    exercise: { type: 'noteName', clef: 'bass', pool: naturals('g/2', 'g/3') }, count: 10, passScore: 8,
  },
  {
    id: 'main-8', track: 'main', title: 'Toute la clé de fa',
    intro: ['Révision en clé de fa, jusqu’au Do central qui se trouve sur une petite ligne au-dessus de la portée.'],
    exercise: { type: 'noteName', clef: 'bass', pool: naturals('g/2', 'c/4') }, count: 12, passScore: 10,
  },

  {
    id: 'main-9', track: 'main', title: 'L’armure : compter les altérations',
    intro: [
      'Au début de chaque ligne, juste après la clé, on peut trouver des dièses (♯) ou des bémols (♭) : c’est l’armure. Ils indiquent que certaines notes sont altérées pendant tout le morceau, dans toutes les octaves.',
      'Les dièses arrivent toujours dans cet ordre : Fa, Do, Sol, Ré, La, Mi, Si. Les bémols arrivent dans l’ordre inverse : Si, Mi, La, Ré, Sol, Do, Fa. Il suffit donc de les compter pour savoir lesquelles sont altérées.',
    ],
    exercise: { type: 'keyCount', keys: ['C', 'G', 'D', 'A', 'F', 'Bb', 'Eb'] }, count: 10, passScore: 8,
  },
  {
    id: 'main-10', track: 'main', title: 'Les tonalités à dièses',
    intro: [
      'L’armure te donne la tonalité du morceau : la note « maison » qui sert de repère, la tonique. Pour une armure à dièses, la tonique est la note juste au-dessus du dernier dièse.',
      'Exemple : avec un seul dièse (Fa♯), la tonique est Sol : c’est Sol majeur. Avec deux dièses (Fa♯, Do♯), le dernier est Do♯, donc la tonique est Ré : Ré majeur. Sans altération, c’est Do majeur.',
    ],
    exercise: { type: 'keyName', keys: ['C', 'G', 'D', 'A', 'E'] }, count: 10, passScore: 8,
  },
  {
    id: 'main-11', track: 'main', title: 'Les tonalités à bémols',
    intro: [
      'Avec des bémols, l’astuce change : la tonique est l’avant-dernier bémol. Exemple : Si♭ et Mi♭ à la clé, l’avant-dernier est Si♭, donc c’est Si♭ majeur.',
      'Seule exception : un seul bémol (Si♭) donne Fa majeur, qu’il faut retenir par cœur.',
    ],
    exercise: { type: 'keyName', keys: ['F', 'Bb', 'Eb', 'Ab', 'Db'] }, count: 10, passScore: 8,
  },
  {
    id: 'main-12', track: 'main', title: 'Lire une note avec une armure',
    intro: [
      'Une note qui n’a aucun signe devant elle peut quand même être altérée : c’est l’armure qui le décide. Dans une armure avec un Fa♯, tous les Fa du morceau sont des Fa♯, même sans signe devant la note.',
      'Un dièse ou un bémol écrit devant une note reste valable jusqu’à la fin de la mesure. Le bécarre (♮) annule une altération, celle de l’armure comme celle de la mesure.',
    ],
    exercise: { type: 'noteInKey', keys: ['G', 'D', 'F', 'Bb'], pool: naturals('c/4', 'g/5') }, count: 10, passScore: 8,
  },
  {
    id: 'main-13', track: 'main', title: 'Toutes les tonalités',
    intro: ['Révision : reconnais la tonalité majeure à partir de l’armure, avec jusqu’à cinq dièses ou bémols. Compte les altérations, puis applique l’astuce de la tonique.'],
    exercise: { type: 'keyName', keys: ['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab', 'Db'] }, count: 12, passScore: 10,
  },

  /* ----- Oreille ----- */
  {
    id: 'ear-1', track: 'ear', title: 'Plus aigu ou plus grave ? (grands écarts)',
    intro: ['Tu vas entendre deux notes. Dis si la deuxième est plus aiguë ou plus grave que la première. Les écarts sont grands : c’est l’échauffement.'],
    exercise: { type: 'earDirection', minGap: 4, maxGap: 7 }, count: 10, passScore: 8,
  },
  {
    id: 'ear-2', track: 'ear', title: 'Plus aigu ou plus grave ? (notes proches)',
    intro: ['Même exercice, mais les notes sont voisines : il faut écouter plus finement. Tu peux réécouter autant que tu veux.'],
    exercise: { type: 'earDirection', minGap: 1, maxGap: 2 }, count: 10, passScore: 8,
  },
  {
    id: 'ear-3', track: 'ear', title: 'Les intervalles : seconde, tierce, quinte',
    intro: [
      'Un intervalle est la distance entre deux notes. Une seconde est la plus petite distance (comme Do–Ré), une tierce est un peu plus large (Do–Mi), une quinte est large (Do–Sol).',
      'Astuce : chante les deux notes dans ta tête et compte les notes de la gamme entre elles.',
    ],
    exercise: { type: 'earInterval', steps: [1, 2, 4], directions: ['up'] }, count: 10, passScore: 7,
  },
  {
    id: 'ear-4', track: 'ear', title: 'Tous les intervalles',
    intro: ['De la seconde à l’octave, en montant ou en descendant. Le nom de l’intervalle dépend du nombre de notes comprises, la première incluse : Do–Fa est une quarte (Do, Ré, Mi, Fa).'],
    exercise: { type: 'earInterval', steps: [1, 2, 3, 4, 5, 6, 7], directions: ['up', 'down'] }, count: 10, passScore: 6,
  },
  {
    id: 'ear-5', track: 'ear', title: 'Suivre une mélodie de trois notes',
    intro: ['Trois notes se suivent. Retrouve si la mélodie monte ou descend à chaque fois : cela entraîne la mémoire musicale.'],
    exercise: { type: 'earContour' }, count: 10, passScore: 7,
  },
  {
    id: 'ear-6', track: 'ear', title: 'Retrouver la note après un Do',
    intro: ['Tu entends d’abord un Do, qui sert de repère, puis une autre note de la gamme. Retrouve son nom : c’est le cœur de l’oreille relative.'],
    exercise: { type: 'earDegree', pool: naturals('c/4', 'c/5') }, count: 10, passScore: 6,
  },

  /* ----- Technique ----- */
  {
    id: 'tech-1', track: 'tech', title: 'Lecture rapide : Do à Sol', timed: true,
    intro: ['20 notes, le plus vite possible. Les réponses s’enchaînent toutes seules. Ton temps est affiché à la fin.'],
    exercise: { type: 'noteName', clef: 'treble', pool: naturals('c/4', 'g/4') }, count: 20, passScore: 18,
  },
  {
    id: 'tech-2', track: 'tech', title: 'Lecture rapide : toute la clé de sol', timed: true,
    intro: ['20 notes de la clé de sol, du Do central au La aigu. Vise la précision d’abord, puis la vitesse.'],
    exercise: { type: 'noteName', clef: 'treble', pool: naturals('c/4', 'a/5') }, count: 20, passScore: 16,
  },
  {
    id: 'tech-3', track: 'tech', title: 'Lecture rapide : clé de fa', timed: true,
    intro: ['20 notes en clé de fa, du Sol grave au Do central.'],
    exercise: { type: 'noteName', clef: 'bass', pool: naturals('g/2', 'c/4') }, count: 20, passScore: 16,
  },
  {
    id: 'tech-4', track: 'tech', title: 'Trouve la touche (clé de sol)',
    intro: ['Une note s’affiche : clique sur la bonne touche du clavier. Le clavier commence au Do central. Chaque touche joue sa note.'],
    exercise: { type: 'pianoKey', clef: 'treble', octave: 4, pool: naturals('c/4', 'g/5') }, count: 10, passScore: 8,
  },
  {
    id: 'tech-5', track: 'tech', title: 'Trouve la touche (avec dièses)',
    intro: ['Un dièse (♯) monte la note d’un demi-ton : on joue la touche noire à sa droite. Cherche la bonne touche noire !'],
    exercise: {
      type: 'pianoKey', clef: 'treble', octave: 4,
      pool: [...naturals('c/4', 'b/4'), 'c/4#', 'd/4#', 'f/4#', 'g/4#', 'a/4#', 'c/5#', 'd/5#', 'f/5#', 'g/5#'],
    }, count: 10, passScore: 8,
  },
  {
    id: 'tech-6', track: 'tech', title: 'Trouve la touche (clé de fa)',
    intro: ['Même exercice avec des notes graves. Le clavier affiché commence au Do deux octaves sous le Do central.'],
    exercise: { type: 'pianoKey', clef: 'bass', octave: 2, pool: naturals('g/2', 'b/3') }, count: 10, passScore: 8,
  },
  {
    id: 'tech-7', track: 'tech', title: 'Compter les temps',
    intro: ['Une noire vaut 1 temps. Additionne les durées des notes (blanche = 2, croche = ½) et trouve le total.'],
    exercise: { type: 'beatsCount', durations: ['h', 'q', '8'] }, count: 10, passScore: 8,
  },
  {
    id: 'tech-8', track: 'tech', title: 'Compter les temps avec des silences',
    intro: ['Les silences comptent aussi ! Un soupir vaut 1 temps, une demi-pause 2 temps, un demi-soupir ½ temps.'],
    exercise: { type: 'beatsCount', durations: ['h', 'q', '8'], allowRests: true }, count: 10, passScore: 8,
  },
  {
    id: 'tech-9', track: 'tech', title: 'Trouve la touche (avec une armure)',
    intro: ['Une note s’affiche avec son armure. Pense aux altérations avant de cliquer : si la note est un Fa et que l’armure contient un Fa♯, il faut jouer la touche noire.'],
    exercise: { type: 'pianoKeyInKey', keys: ['G', 'D', 'F', 'Bb'], octave: 4, pool: naturals('c/4', 'b/5') }, count: 10, passScore: 8,
  },
];
