import type { ComponentPage } from '../../contract'

export default {
  name: 'v-drag-source',
  entry: 'drag',
  kind: 'directive',
  summary: {
    en: 'Makes an element something you can take, and binds a value to it.',
    fr: 'Rend un élément saisissable et lui associe une valeur.',
  },
  importLine: "import { vDragSource } from 'mastok/drag'",
  demos: [
    { kind: 'live', id: 'payload', title: { en: 'Bound values', fr: 'Valeurs associées' } },
  ],
  related: ['v-drop-target', 'MDrag'],
  doc: 'drag.md#v-drag-source-and-v-drop-target',
} satisfies ComponentPage
