import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutMark',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The button that adds a separator or a spacer: drag it into a zone that accepts items, or press it.',
    fr: 'Le bouton qui ajoute un séparateur ou un espaceur : glissez-le dans une zone qui accepte des éléments, ou appuyez dessus.',
  },
  importLine: "import { MLayoutMark } from 'mastok/layout'",
  demos: [
    {
      kind: 'live',
      id: 'capsules',
      title: { en: 'Cut a rail into capsules', fr: 'Découper une colonne en capsules' },
      note: {
        en: 'Drag Separator or Space onto the rail or the dock. You can drag a separator or a spacer along its zone, or out of the zone to remove it. The Delete key removes the focused one.',
        fr: 'Glissez Séparateur ou Espace sur la colonne ou la barre. Vous pouvez déplacer un séparateur ou un espaceur le long de sa zone, ou le sortir de la zone pour le retirer. La touche Suppr retire celui qui a le focus.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutRail', 'MLayoutDock', 'MLayoutArrangements', 'useLayoutArrange'],
  doc: 'arrange.md#separators-and-spacers',
} satisfies ComponentPage
