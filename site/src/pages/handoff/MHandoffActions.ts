import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffActions',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'Two chips, Copy and Send, that choose how the next send is made. They never send by themselves.', fr: 'Deux pastilles, Copier et Envoyer, qui choisissent le mode du prochain envoi. Elles n’envoient rien d’elles-mêmes.' },
  importLine: "import { MHandoffActions, useHandoffDrag } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'modes', title: { en: 'Mode chips at the bottom', fr: 'Pastilles de mode en bas' } },
  ],
  related: ['MHandoff', 'MHandoffTargets', 'MHandoffBar'],
  doc: 'handoff.md',
} satisfies ComponentPage
