import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffEdges',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The glows on the edges of the screen: where a neighbour is, where the card goes, and what comes in from the other side.', fr: 'Les lueurs sur les bords de l’écran : où se trouve un voisin, où part la carte, et ce qui arrive de l’autre côté.' },
  importLine: "import { MHandoffEdges } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'both', title: { en: 'Outgoing and incoming', fr: 'Départ et arrivée' } },
  ],
  related: ['MHandoffSpatial', 'MHandoffCard', 'MHandoffRipple'],
  doc: 'handoff.md#dragging-to-a-screen-edge',
} satisfies ComponentPage
