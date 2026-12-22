import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandsAim',
  entry: 'hands',
  kind: 'component',
  summary: {
    en: 'A ring that shows where the hand points, with the name of what is aimed at.',
    fr: 'Un anneau qui montre où la main vise, avec le nom de ce qui est visé.',
  },
  importLine: "import { MHandsAim } from 'mastok/hands'",
  demos: [
    { kind: 'live', id: 'viewfinder', title: { en: 'Viewfinder', fr: 'Viseur' }, note: { en: 'The mouse stands for the hand.', fr: 'La souris joue le rôle de la main.' } },
  ],
  related: ['MHandsHud'],
  doc: 'hands.md#mhandsaim',
} satisfies ComponentPage
