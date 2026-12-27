import type { ComponentPage } from '../../contract'

export default {
  name: 'MDrag',
  entry: 'drag',
  kind: 'component',
  summary: {
    en: 'Drag and drop between the elements it wraps. It draws the states and tells your code what was dropped where. With `multiple`, a finger that holds one item adds others by tapping them, and `hold-progress` follows the wait before an item lifts.',
    fr: 'Le glisser-déposer entre les éléments qu’il entoure. Il dessine les états et dit à votre code ce qui a été déposé et où. Avec `multiple`, un doigt qui tient un élément en ajoute d’autres en les touchant, et `hold-progress` suit l’attente avant qu’un élément se soulève.',
  },
  importLine: "import { MDrag, vDragSource, vDropTarget } from 'mastok/drag'",
  demos: [
    { kind: 'live', id: 'board', title: { en: 'A small board', fr: 'Un petit tableau' }, note: { en: 'Done only takes checked cards.', fr: 'Fait n’accepte que les cartes vérifiées.' } },
  ],
  related: ['v-drag-source', 'v-drop-target', 'MFlipGroup', 'MMoveSheet'],
  doc: 'drag.md#mdrag',
} satisfies ComponentPage
