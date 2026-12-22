import type { ComponentPage } from '../../contract'

export default {
  name: 'MFlipGroup',
  entry: 'drag',
  kind: 'component',
  summary: {
    en: 'A list or a grid whose items glide to their new place when one is added, removed or moved.',
    fr: 'Une liste ou une grille dont les éléments glissent à leur nouvelle place quand l’un arrive, part ou bouge.',
  },
  importLine: "import { MFlipGroup } from 'mastok/drag'",
  demos: [
    { kind: 'live', id: 'grid', title: { en: 'Grid', fr: 'Grille' } },
    { kind: 'live', id: 'list', title: { en: 'List', fr: 'Liste' } },
  ],
  related: ['MDrag'],
  doc: 'drag.md#mflipgroup',
} satisfies ComponentPage
