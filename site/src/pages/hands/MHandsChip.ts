import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandsChip',
  entry: 'hands',
  kind: 'component',
  summary: {
    en: 'A status pill for hand tracking: off, starting, tracked or in error, with an optional choice of the main hand.',
    fr: 'Une pastille d’état du suivi des mains : éteint, en démarrage, actif ou en erreur, avec au choix la main principale.',
  },
  importLine: "import { MHandsChip } from 'mastok/hands'",
  demos: [
    { kind: 'live', id: 'states', title: { en: 'States', fr: 'Les états' }, note: { en: 'These demos use made-up data. No camera is opened.', fr: 'Ces démos utilisent des données fictives. Aucune caméra n’est ouverte.' } },
    { kind: 'live', id: 'manage', title: { en: 'Start and stop', fr: 'Démarrer et arrêter' } },
  ],
  related: ['MHandsPreview', 'MHandsHud'],
  doc: 'hands.md#mhandschip',
} satisfies ComponentPage
