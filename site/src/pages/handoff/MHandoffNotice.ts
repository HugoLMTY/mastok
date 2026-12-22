import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffNotice',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'A short line that says what happened: sent, copied, received, or why it failed.', fr: 'Une courte ligne qui dit ce qui s’est passé : envoyé, copié, reçu, ou pourquoi l’envoi a échoué.' },
  importLine: "import { MHandoffNotice } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'events', title: { en: 'One line per event', fr: 'Une ligne par événement' } },
  ],
  related: ['MHandoff', 'MHandoffArrive'],
  doc: 'handoff.md#saying-why-a-send-failed',
} satisfies ComponentPage
