import type { ComponentPage } from '../../contract'

export default {
  name: 'MMoveSheet',
  entry: 'drag',
  kind: 'component',
  summary: {
    en: 'A list of destinations to move something without dragging it, usable with the keyboard and a screen reader.',
    fr: 'Une liste de destinations pour déplacer un élément sans le tirer, utilisable au clavier et avec un lecteur d’écran.',
  },
  importLine: "import { MMoveSheet } from 'mastok/drag'",
  demos: [
    { kind: 'live', id: 'move', title: { en: 'Move to', fr: 'Déplacer vers' } },
  ],
  related: ['MDrag'],
  doc: 'drag.md#mmovesheet-the-way-without-dragging',
} satisfies ComponentPage
