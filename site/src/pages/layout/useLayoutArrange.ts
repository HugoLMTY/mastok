import type { ComponentPage } from '../../contract'

export default {
  name: 'useLayoutArrange',
  entry: 'layout',
  kind: 'function',
  summary: {
    en: 'Lets people arrange a layout whose zones your application draws itself: what `<MLayout arrange>` does, on your own elements.',
    fr: 'Permet à la personne d’arranger une disposition dont votre application dessine elle-même les zones : ce que fait `<MLayout arrange>`, sur vos propres éléments.',
  },
  importLine: "import { useLayoutArrange, arrangeOf } from 'mastok/layout'",
  functions: ['useLayoutArrange', 'arrangeOf'],
  types: ['LayoutArrangeOptions', 'LayoutMove', 'LayoutItemMove', 'LayoutMarkMove', 'LayoutArrange'],
  demos: [
    {
      kind: 'live',
      id: 'own',
      title: { en: 'Zones drawn by the application', fr: 'Des zones dessinées par l’application' },
      note: {
        en: 'Drag a command into the toolbar, move it, or drop it outside to remove it. Delete is refused by the application’s own rule.',
        fr: 'Glissez une commande dans la barre d’outils, déplacez-la, ou lâchez-la dehors pour la retirer. La règle de l’application refuse Supprimer.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutPin', 'MLayoutMark', 'MLayoutArrangements'],
  doc: 'arrange.md#zones-you-draw-yourself',
} satisfies ComponentPage
