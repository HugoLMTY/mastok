import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffBar',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The button, the screens and the modes in one bar that opens from the button, to dock in a header or a corner.', fr: 'Le bouton, les écrans et les modes dans une seule barre qui s’ouvre depuis le bouton, à placer dans un en-tête ou un coin.' },
  importLine: "import { MHandoffBar } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'A bar in a header', fr: 'Une barre dans un en-tête' } },
  ],
  related: ['MHandoff', 'MHandoffHandle', 'MHandoffTargets', 'MHandoffActions'],
  doc: 'handoff.md',
} satisfies ComponentPage
