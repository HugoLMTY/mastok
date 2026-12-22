import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutSheet',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A bottom sheet for one panel, for narrow screens. It is pulled by its grab bar between stops.',
    fr: 'Une feuille en bas de l’écran pour un panneau, sur écran étroit. On la tire par sa poignée d’un cran à l’autre.',
  },
  importLine: "import { MLayoutSheet } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'detents', title: { en: 'Three stops', fr: 'Trois crans' } },
  ],
  related: ['MLayout', 'MLayoutPanels'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
