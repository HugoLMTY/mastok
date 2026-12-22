import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutLauncher',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A stack of labelled buttons in a corner that folds behind a toggle.',
    fr: 'Une pile de boutons nommés dans un coin, qui se replie derrière un bouton.',
  },
  importLine: "import { MLayoutLauncher } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'stack', title: { en: 'Rows and compact buttons', fr: 'Lignes et petits boutons' } },
  ],
  related: ['MLayout', 'MLayoutItem'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
