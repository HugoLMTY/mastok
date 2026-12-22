import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandsPreview',
  entry: 'hands',
  kind: 'component',
  summary: {
    en: 'The camera picture, mirrored, with the points of each hand drawn on it. The picture stays in the page.',
    fr: 'L’image de la caméra, en miroir, avec les points de chaque main dessinés dessus. L’image reste dans la page.',
  },
  importLine: "import { MHandsPreview } from 'mastok/hands'",
  demos: [
    { kind: 'live', id: 'skeleton', title: { en: 'Two made-up hands', fr: 'Deux mains fictives' } },
  ],
  related: ['MHandsChip'],
  doc: 'hands.md#mhandspreview',
} satisfies ComponentPage
