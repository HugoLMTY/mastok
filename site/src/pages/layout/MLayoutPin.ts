import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutPin',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The pin at the end of a menu row: puts its item in a zone, or takes it out.',
    fr: 'L’épingle au bout d’une ligne de menu : met son élément dans une zone, ou l’en retire.',
  },
  importLine: "import { MLayoutPin } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'menu', title: { en: 'Pin from a menu', fr: 'Épingler depuis un menu' } },
  ],
  related: ['MContextMenu', 'MLayoutArrangements'],
  doc: 'layout.md#the-pin-of-a-menu-row',
} satisfies ComponentPage
