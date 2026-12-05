import type { Localized, Story } from "@/lib/lesson/story";

/**
 * "King of the Hill": the heapsort story video. Six players stand in a line;
 * the same line, drawn as a hill (a binary tree), plays King of the Hill:
 * every player must be bigger than the two below. Every array shown here is
 * checked against heapsortTrace() in tests, so the animation follows real
 * heapsort step for step. Spanish and French are drafts for native review.
 */
export type HeapVisual =
  | { kind: "title"; end?: boolean }
  | { kind: "line"; array: number[] }
  | {
      kind: "heap";
      array: number[];
      /** Positions 0..heapSize-1 are the hill; the rest are retired (sorted). */
      heapSize: number;
      /** Positions to spotlight. */
      focus?: number[];
      /** Positions that just swapped. */
      swapped?: [number, number];
      showIndex?: boolean;
      crown?: boolean;
    }
  | { kind: "index-map" }
  | { kind: "recap" };

const L = (en: string, es: string, fr: string): Localized => ({ en, es, fr });

export const HEAP_START = [4, 10, 3, 5, 1, 8];

export const HEAPSORT_STORY: Story<HeapVisual> = {
  id: "heapsort",
  title: L("King of the Hill", "El rey de la colina", "Le roi de la colline"),
  tagline: L(
    "How a game of King of the Hill sorts a line, one king at a time.",
    "Cómo un juego del rey de la colina ordena una fila, un rey a la vez.",
    "Comment une partie de roi de la colline trie une file, un roi à la fois.",
  ),
  chapters: [
    {
      id: "intro",
      title: L("A messy line", "Una fila desordenada", "Une file en désordre"),
      skillIds: [],
      shots: [
        {
          visual: { kind: "title" },
          say: L(
            "Six players want to stand in a line from smallest to biggest. Their numbers are 4, 10, 3, 5, 1 and 8.",
            "Seis jugadores quieren formar una fila del más pequeño al más grande. Sus números son 4, 10, 3, 5, 1 y 8.",
            "Six joueurs veulent se ranger du plus petit au plus grand. Leurs numéros sont 4, 10, 3, 5, 1 et 8.",
          ),
        },
        {
          visual: { kind: "line", array: HEAP_START },
          say: L(
            "Swapping them at random would get messy. Heapsort plays a game instead: King of the Hill.",
            "Cambiarlos al azar sería un lío. Heapsort juega a otra cosa: al rey de la colina.",
            "Les échanger au hasard serait le bazar. Le tri par tas joue plutôt à un jeu : le roi de la colline.",
          ),
        },
      ],
    },
    {
      id: "hill",
      title: L("The line is secretly a hill", "La fila es una colina secreta", "La file est une colline cachée"),
      skillIds: ["heap-indexing"],
      shots: [
        {
          visual: { kind: "heap", array: HEAP_START, heapSize: 6, showIndex: true },
          say: L(
            "Here's the trick: the same line can be drawn as a hill. Position 0 is the top of the hill.",
            "El truco: la misma fila se puede dibujar como una colina. La posición 0 es la cima.",
            "L'astuce : la même file peut se dessiner comme une colline. La position 0 est le sommet.",
          ),
        },
        {
          visual: { kind: "index-map" },
          say: L(
            "Each player stands on two others. The player at position i stands on positions 2 i plus 1 and 2 i plus 2.",
            "Cada jugador está de pie sobre otros dos. El de la posición i está sobre las posiciones 2 i más 1 y 2 i más 2.",
            "Chaque joueur est debout sur deux autres. Celui à la position i est sur les positions 2 i plus 1 et 2 i plus 2.",
          ),
        },
      ],
    },
    {
      id: "rule",
      title: L("The one rule", "La única regla", "La seule règle"),
      skillIds: ["sift-down"],
      shots: [
        {
          visual: { kind: "heap", array: [10, 5, 8, 4, 1, 3], heapSize: 6, focus: [0, 1, 2], crown: true },
          say: L(
            "The game has one rule: every player must be bigger than the two below. Then the biggest is always on top. That's the king.",
            "El juego tiene una regla: cada jugador debe ser más grande que los dos de abajo. Así, el más grande siempre está arriba. Ese es el rey.",
            "Le jeu a une seule règle : chaque joueur doit être plus grand que les deux en dessous. Alors le plus grand est toujours en haut. C'est le roi.",
          ),
        },
        {
          visual: { kind: "heap", array: HEAP_START, heapSize: 6, focus: [2, 5] },
          say: L(
            "But our hill breaks the rule. So we fix it from the bottom up, starting with the last player who has someone below.",
            "Pero nuestra colina rompe la regla. La arreglamos de abajo hacia arriba, empezando por el último jugador que tiene a alguien debajo.",
            "Mais notre colline enfreint la règle. On la répare de bas en haut, en commençant par le dernier joueur qui a quelqu'un en dessous.",
          ),
        },
      ],
    },
    {
      id: "build",
      title: L("Build the hill", "Construye la colina", "Construis la colline"),
      skillIds: ["build-heap", "sift-down"],
      shots: [
        {
          visual: { kind: "heap", array: [4, 10, 8, 5, 1, 3], heapSize: 6, swapped: [2, 5] },
          say: L(
            "3 has 8 below it. 8 is bigger, so they swap.",
            "El 3 tiene al 8 debajo. El 8 es más grande, así que se intercambian.",
            "Le 3 a le 8 en dessous. Le 8 est plus grand, alors ils échangent.",
          ),
        },
        {
          visual: { kind: "heap", array: [4, 10, 8, 5, 1, 3], heapSize: 6, focus: [1, 3, 4] },
          say: L(
            "10 is already bigger than 5 and 1. Nothing to do.",
            "El 10 ya es más grande que el 5 y el 1. No hay nada que hacer.",
            "Le 10 est déjà plus grand que le 5 et le 1. Rien à faire.",
          ),
        },
        {
          visual: { kind: "heap", array: [10, 4, 8, 5, 1, 3], heapSize: 6, swapped: [0, 1] },
          say: L(
            "Now the top. 4 has 10 and 8 below. The bigger one, 10, climbs up, and 4 slides down.",
            "Ahora la cima. El 4 tiene al 10 y al 8 debajo. El más grande, el 10, sube, y el 4 baja.",
            "Maintenant le sommet. Le 4 a le 10 et le 8 en dessous. Le plus grand, le 10, monte, et le 4 descend.",
          ),
        },
        {
          visual: { kind: "heap", array: [10, 5, 8, 4, 1, 3], heapSize: 6, swapped: [1, 3], crown: true },
          say: L(
            "4 keeps sinking: 5 is bigger, so they swap. Now the rule holds everywhere, and 10 is king!",
            "El 4 sigue bajando: el 5 es más grande, así que se intercambian. Ahora la regla se cumple en todas partes, ¡y el 10 es el rey!",
            "Le 4 continue de descendre : le 5 est plus grand, alors ils échangent. Maintenant la règle est respectée partout, et le 10 est roi !",
          ),
        },
      ],
    },
    {
      id: "sort",
      title: L("Crown, retire, repeat", "Corona, retira, repite", "Couronne, retire, recommence"),
      skillIds: ["extract-loop", "sift-down"],
      shots: [
        {
          visual: { kind: "heap", array: [3, 5, 8, 4, 1, 10], heapSize: 5, swapped: [0, 5] },
          say: L(
            "Now the sorting. The king, 10, is the biggest, so it retires to the end of the line, where it belongs. The last player, 3, jumps to the top.",
            "Ahora, a ordenar. El rey, el 10, es el más grande, así que se retira al final de la fila, donde le corresponde. El último jugador, el 3, salta a la cima.",
            "Place au tri. Le roi, le 10, est le plus grand, alors il se retire au bout de la file, à sa place. Le dernier joueur, le 3, saute au sommet.",
          ),
        },
        {
          visual: { kind: "heap", array: [8, 5, 3, 4, 1, 10], heapSize: 5, swapped: [0, 2], crown: true },
          say: L(
            "3 is too small for the top, so it sinks, swapping with the bigger player below: 8. Now 8 is king.",
            "El 3 es muy pequeño para la cima, así que baja y se intercambia con el más grande de abajo: el 8. Ahora el 8 es el rey.",
            "Le 3 est trop petit pour le sommet, alors il descend en échangeant avec le plus grand en dessous : le 8. Maintenant, le 8 est roi.",
          ),
        },
        {
          visual: { kind: "heap", array: [1, 5, 3, 4, 8, 10], heapSize: 4, swapped: [0, 4] },
          say: L(
            "8 retires, right next to 10. Then 1 jumps to the top.",
            "El 8 se retira, justo al lado del 10. Luego el 1 salta a la cima.",
            "Le 8 se retire, juste à côté du 10. Puis le 1 saute au sommet.",
          ),
        },
        {
          visual: { kind: "heap", array: [5, 1, 3, 4, 8, 10], heapSize: 4, swapped: [0, 1] },
          say: L("1 sinks below 5…", "El 1 baja debajo del 5…", "Le 1 descend sous le 5…"),
        },
        {
          visual: { kind: "heap", array: [5, 4, 3, 1, 8, 10], heapSize: 4, swapped: [1, 3], crown: true },
          say: L(
            "…and below 4. Now 5 is king.",
            "…y debajo del 4. Ahora el 5 es el rey.",
            "…puis sous le 4. Maintenant, le 5 est roi.",
          ),
        },
        {
          visual: { kind: "heap", array: [1, 4, 3, 5, 8, 10], heapSize: 3, swapped: [0, 3] },
          say: L(
            "5 retires. See how the finished part at the end keeps growing?",
            "El 5 se retira. ¿Ves cómo crece la parte terminada al final?",
            "Le 5 se retire. Tu vois la partie finie, au bout, qui grandit ?",
          ),
        },
        {
          visual: { kind: "heap", array: [4, 1, 3, 5, 8, 10], heapSize: 3, swapped: [0, 1], crown: true },
          say: L("1 sinks below 4, and 4 is king.", "El 1 baja debajo del 4, y el 4 es el rey.", "Le 1 descend sous le 4, et le 4 est roi."),
        },
        {
          visual: { kind: "heap", array: [3, 1, 4, 5, 8, 10], heapSize: 2, swapped: [0, 2] },
          say: L(
            "4 retires. 3 is already bigger than 1, so it stays on top.",
            "El 4 se retira. El 3 ya es más grande que el 1, así que se queda arriba.",
            "Le 4 se retire. Le 3 est déjà plus grand que le 1, alors il reste en haut.",
          ),
        },
        {
          visual: { kind: "heap", array: [1, 3, 4, 5, 8, 10], heapSize: 1, swapped: [0, 1] },
          say: L(
            "3 retires, and 1 is the last one left. The whole line is sorted!",
            "El 3 se retira y el 1 es el último que queda. ¡Toda la fila está ordenada!",
            "Le 3 se retire, et le 1 est le dernier. Toute la file est triée !",
          ),
        },
      ],
    },
    {
      id: "recap",
      title: L("Why it's fast", "Por qué es rápido", "Pourquoi c'est rapide"),
      skillIds: ["complexity"],
      shots: [
        {
          visual: { kind: "recap" },
          say: L(
            "Heapsort in two moves: build the hill so the biggest is on top. Then retire the king to the end, and let the new top sink, again and again.",
            "Heapsort en dos pasos: construye la colina para que el más grande quede arriba. Luego retira al rey al final y deja que la nueva cima baje, una y otra vez.",
            "Le tri par tas en deux gestes : construis la colline pour que le plus grand soit en haut. Puis retire le roi au bout et laisse le nouveau sommet descendre, encore et encore.",
          ),
        },
        {
          visual: { kind: "title", end: true },
          say: L(
            "A hill of n players is only about log n levels tall, so each sink is short. That's why heapsort takes about n log n steps, even in the worst case.",
            "Una colina de n jugadores solo tiene unos log n niveles, así que cada bajada es corta. Por eso heapsort tarda unos n log n pasos, incluso en el peor caso.",
            "Une colline de n joueurs n'a qu'environ log n étages, donc chaque descente est courte. C'est pour ça que le tri par tas prend environ n log n étapes, même dans le pire cas.",
          ),
        },
      ],
    },
  ],
  summary: {
    heading: L("Lesson summary: heapsort", "Resumen de la lección: heapsort", "Résumé de la leçon : le tri par tas"),
    intro: L(
      "Heapsort sorts an array in place by treating it as a max-heap: a tree where every parent is at least as big as its children, so the biggest value is always at the top.",
      "Heapsort ordena un arreglo en el mismo lugar tratándolo como un montículo máximo: un árbol donde cada padre es al menos tan grande como sus hijos, así que el valor más grande siempre está arriba.",
      "Le tri par tas trie un tableau sur place en le traitant comme un tas max : un arbre où chaque parent est au moins aussi grand que ses enfants, donc la plus grande valeur est toujours en haut.",
    ),
    steps: [
      {
        title: L("Read the array as a tree", "Lee el arreglo como un árbol", "Lis le tableau comme un arbre"),
        body: L(
          "The children of position i are at 2i + 1 and 2i + 2. No extra tree is built: the array is the tree.",
          "Los hijos de la posición i están en 2i + 1 y 2i + 2. No se construye otro árbol: el arreglo es el árbol.",
          "Les enfants de la position i sont en 2i + 1 et 2i + 2. On ne construit pas d'autre arbre : le tableau est l'arbre.",
        ),
      },
      {
        title: L("Sift down", "Hundir (sift down)", "Faire descendre (sift down)"),
        body: L(
          "While a value is smaller than one of its children, swap it with the bigger child.",
          "Mientras un valor sea menor que uno de sus hijos, intercámbialo con el hijo más grande.",
          "Tant qu'une valeur est plus petite qu'un de ses enfants, échange-la avec le plus grand enfant.",
        ),
      },
      {
        title: L("Build the heap", "Construye el montículo", "Construis le tas"),
        body: L(
          "Sift down every parent, from the last parent (position n/2 − 1) back to position 0.",
          "Hunde cada padre, desde el último padre (posición n/2 − 1) hasta la posición 0.",
          "Fais descendre chaque parent, du dernier parent (position n/2 − 1) jusqu'à la position 0.",
        ),
      },
      {
        title: L("Swap the max out, shrink, repeat", "Saca el máximo, reduce, repite", "Sors le max, réduis, recommence"),
        body: L(
          "Swap the top with the last value of the heap, shrink the heap by one, and sift the new top down. The sorted part grows from the end.",
          "Intercambia la cima con el último valor del montículo, reduce el montículo en uno y hunde la nueva cima. La parte ordenada crece desde el final.",
          "Échange le sommet avec la dernière valeur du tas, réduis le tas d'une case et fais descendre le nouveau sommet. La partie triée grandit depuis la fin.",
        ),
      },
    ],
    keyLatex: "O(n \\log n)",
    keyLabel: L("Running time, even in the worst case", "Tiempo, incluso en el peor caso", "Temps, même dans le pire cas"),
    mistake: L(
      "Most common mistake: sifting past the end of the heap. Once a value retires to the sorted part, it's no longer a child of anyone.",
      "Error más común: hundir más allá del final del montículo. Cuando un valor pasa a la parte ordenada, ya no es hijo de nadie.",
      "Erreur la plus fréquente : faire descendre au-delà de la fin du tas. Une fois qu'une valeur est dans la partie triée, elle n'est plus l'enfant de personne.",
    ),
    tryIt: L(
      "Try it yourself: build a max-heap from [2, 9, 7, 6, 5]. (Answer: [9, 6, 7, 2, 5].)",
      "Pruébalo tú: construye un montículo máximo con [2, 9, 7, 6, 5]. (Respuesta: [9, 6, 7, 2, 5].)",
      "À toi : construis un tas max à partir de [2, 9, 7, 6, 5]. (Réponse : [9, 6, 7, 2, 5].)",
    ),
  },
};
