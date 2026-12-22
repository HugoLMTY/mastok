import type { ComponentPage } from '../../contract'

export default {
  name: 'v-drop-target',
  entry: 'drag',
  kind: 'directive',
  summary: {
    en: 'Makes an element a place to drop on, and binds a value to it.',
    fr: 'Fait d’un élément un endroit où déposer et lui associe une valeur.',
  },
  importLine: "import { vDropTarget } from 'mastok/drag'",
  demos: [
    { kind: 'live', id: 'states', title: { en: 'Accepted and refused', fr: 'Accepté et refusé' } },
  ],
  related: ['v-drag-source', 'MDrag'],
  doc: 'drag.md#v-drag-source-and-v-drop-target',
} satisfies ComponentPage
