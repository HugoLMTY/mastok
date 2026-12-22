import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffHandle',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The round button a person drags onto a screen, or clicks to choose one. It shows only when there is a screen to send to.', fr: 'Le bouton rond que l’on fait glisser sur un écran, ou sur lequel on clique pour en choisir un. Il n’apparaît que s’il existe un écran destinataire.' },
  importLine: "import { MHandoffHandle } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'pill', title: { en: 'Default, wider, with another icon', fr: 'Par défaut, plus large, avec une autre icône' } },
  ],
  related: ['MHandoff', 'MHandoffBar', 'MHandoffTargets'],
  doc: 'handoff.md',
} satisfies ComponentPage
