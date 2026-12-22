import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutRail',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A column of tiles at the left or right edge.',
    fr: 'Une colonne de tuiles au bord gauche ou droit.',
  },
  importLine: "import { MLayoutRail } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'groups', title: { en: 'Groups, badge, disabled', fr: 'Groupes, pastille, grisé' } },
  ],
  related: ['MLayout', 'MLayoutItem'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
