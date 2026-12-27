import type { ComponentPage } from '../../contract'

export default {
  name: 'MResizeHandle',
  entry: 'main',
  kind: 'component',
  summary: {
    en: 'The grip in the corner of a window: an arc that follows the rounded corner. It draws the handle; the resizing is done by its parent.',
    fr: 'La poignée au coin d’une fenêtre : un arc qui suit l’arrondi. Elle dessine la poignée ; le redimensionnement revient à son parent.',
  },
  importLine: "import { MResizeHandle } from 'mastok'",
  demos: [
    { kind: 'live', id: 'box', title: { en: 'Resize a box', fr: 'Redimensionner une boîte' }, note: { en: 'Drag the corner, or focus it and use the arrow keys.', fr: 'Tirez le coin, ou donnez-lui le focus et utilisez les flèches.' } },
    { kind: 'live', id: 'variants', title: { en: 'Corners and edge', fr: 'Coins et bord' } },
  ],
  related: ['MFloat', 'MSpacePage'],
  doc: 'float.md#mresizehandle',
} satisfies ComponentPage
