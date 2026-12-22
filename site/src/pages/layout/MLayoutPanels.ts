import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutPanels',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'One floating window per panel item, opened and closed from the buttons of the layout.',
    fr: 'Une fenêtre flottante par élément panneau, ouverte et fermée par les boutons de la disposition.',
  },
  importLine: "import { MLayoutPanels } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'windows', title: { en: 'Buttons and windows', fr: 'Boutons et fenêtres' } },
  ],
  related: ['MLayout', 'MFloat', 'MLayoutSheet'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
