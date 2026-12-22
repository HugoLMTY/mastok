import type { ComponentPage } from '../../contract'

export default {
  name: 'MPresencePings',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'A point marked for a few seconds on every screen. A click on the mark lets the app centre its view on it.',
    fr: 'Un point marqué quelques secondes sur tous les écrans. Un clic sur le repère permet à l’application de centrer sa vue dessus.',
  },
  importLine: "import { MPresencePings } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Marks on the view and off it', fr: 'Repères dans la vue et hors de la vue' } },
  ],
  related: ['MPresence', 'MPresenceCursors'],
  doc: 'presence.md#pings',
} satisfies ComponentPage
