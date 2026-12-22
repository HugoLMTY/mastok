import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffCard',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The card under the pointer while a view is dragged to the edge of the screen. It leaves through the edge, or springs back.', fr: 'La carte sous le pointeur pendant qu’une vue est tirée vers le bord de l’écran. Elle traverse le bord, ou revient à sa place.' },
  importLine: "import { MHandoffCard } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'drag', title: { en: 'Drag the card', fr: 'Tirer la carte' }, note: { en: 'One fake screen behind the right edge.', fr: 'Un écran fictif derrière le bord droit.' } },
  ],
  related: ['MHandoffSpatial', 'MHandoffEdges'],
  doc: 'handoff.md#dragging-to-a-screen-edge',
} satisfies ComponentPage
