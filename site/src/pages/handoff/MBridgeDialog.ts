import type { ComponentPage } from '../../contract'

export default {
  name: 'MBridgeDialog',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The bridge panel in a modal window. It closes by itself once the two screens are connected.', fr: 'Le panneau de liaison dans une fenêtre modale. Elle se ferme d’elle-même dès que les deux écrans sont reliés.' },
  importLine: "import { MBridgeDialog } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'open', title: { en: 'Open the dialog', fr: 'Ouvrir la fenêtre' } },
  ],
  related: ['MBridgePanel', 'MBridgeRequests'],
  doc: 'bridges.md#bridges',
} satisfies ComponentPage
