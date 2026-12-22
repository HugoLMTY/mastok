import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandsHud',
  entry: 'hands',
  kind: 'component',
  summary: {
    en: 'A layer that shows what the hands are doing: their place, holds, drags, presses and short messages.',
    fr: 'Une couche qui montre ce que font les mains : leur place, les maintiens, les glissements, les appuis et de courts messages.',
  },
  importLine: "import { MHandsHud } from 'mastok/hands'",
  demos: [
    { kind: 'live', id: 'gestures', title: { en: 'Gestures', fr: 'Les gestes' } },
  ],
  related: ['MHandsChip', 'MHandsAim'],
  doc: 'hands.md#mhandshud',
} satisfies ComponentPage
