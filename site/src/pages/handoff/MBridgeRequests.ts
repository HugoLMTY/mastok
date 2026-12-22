import type { ComponentPage } from '../../contract'

export default {
  name: 'MBridgeRequests',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'A card for each screen that asks to connect, with Accept and Decline. Nothing is connected before the answer.', fr: 'Une carte par écran qui demande à se relier, avec Accepter et Refuser. Rien n’est relié avant la réponse.' },
  importLine: "import { MBridgeRequests } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'cards', title: { en: 'Answer a request', fr: 'Répondre à une demande' } },
  ],
  related: ['MBridgePanel', 'MBridgeMark'],
  doc: 'bridges.md#bridges',
} satisfies ComponentPage
