import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffPairing',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'Asks whether to place two screens side by side, after a view was dragged from one into the other.', fr: 'Demande s’il faut placer deux écrans côte à côte, après qu’une vue a été tirée de l’un vers l’autre.' },
  importLine: "import { MHandoffPairing } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'propose', title: { en: 'A placement proposal', fr: 'Une proposition de placement' } },
  ],
  related: ['MHandoffSpatial', 'MHandoffPlacement'],
  doc: 'handoff.md#pairing-by-dragging-across',
} satisfies ComponentPage
