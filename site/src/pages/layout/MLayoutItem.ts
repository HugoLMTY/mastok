import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutItem',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The button every zone uses. It shows the active, armed, badge, modified and disabled states of an item.',
    fr: 'Le bouton de toutes les zones. Il montre les états actif, armé, pastille, modifié et grisé d’un élément.',
  },
  importLine: "import { MLayoutItem } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'states', title: { en: 'Item states', fr: 'Les états d’un élément' }, note: { en: 'Delete asks for a second tap.', fr: 'Supprimer demande un second appui.' } },
  ],
  related: ['MLayout', 'MLayoutDock', 'MLayoutRail'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
