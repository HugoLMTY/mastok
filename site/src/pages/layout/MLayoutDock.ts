import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutDock',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A glass bar at the top or the bottom, with icons over labels.',
    fr: 'Une barre de verre en haut ou en bas, avec les icônes au-dessus des libellés.',
  },
  importLine: "import { MLayoutDock } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'sides', title: { en: 'Top and bottom', fr: 'En haut et en bas' } },
  ],
  related: ['MLayout', 'MLayoutItem', 'MLayoutStrip'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
