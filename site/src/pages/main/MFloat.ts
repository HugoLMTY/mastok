import type { ComponentPage } from '../../contract'

export default {
  name: 'MFloat',
  entry: 'main',
  kind: 'component',
  summary: {
    en: 'A floating window over a map or a 3D view. It can be dragged by its title bar, collapsed, resized, locked, faded and closed.',
    fr: 'Une fenêtre flottante au-dessus d’une carte ou d’une vue 3D. On la déplace par sa barre de titre, on la replie, la redimensionne, la verrouille, l’estompe et la ferme.',
  },
  importLine: "import { MFloat } from 'mastok'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'Windows over a map', fr: 'Des fenêtres sur une carte' }, note: { en: 'The layer switches change the map. A closed window reopens from the bottom bar.', fr: 'Les interrupteurs de calques changent la carte. Une fenêtre fermée se rouvre depuis la barre du bas.' } },
    { kind: 'live', id: 'basic', title: { en: 'Basic window', fr: 'Fenêtre simple' }, note: { en: 'The app provides the panels controller; MFloat draws one panel of it.', fr: 'L’application fournit le contrôleur de panneaux ; MFloat en dessine un.' } },
    { kind: 'live', id: 'sizes', title: { en: 'Sizes and tints', fr: 'Tailles et teintes' } },
    { kind: 'live', id: 'scroll', title: { en: 'Scroll, resize, height as a ceiling', fr: 'Défilement, taille, hauteur maximale' } },
    { kind: 'live', id: 'controls', title: { en: 'Open state and header buttons', fr: 'État ouvert et boutons de la barre' }, note: { en: 'The window also has an opacity button, a lock and a reset.', fr: 'La fenêtre a aussi un bouton d’opacité, un verrou et une remise en place.' } },
  ],
  related: ['MResizeHandle', 'v-float-obstacle', 'v-float-opener', 'MLayoutPanels'],
  doc: 'float.md#mfloat',
} satisfies ComponentPage
