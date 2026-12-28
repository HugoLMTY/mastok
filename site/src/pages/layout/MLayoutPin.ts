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
    { kind: 'live', id: 'keyboard', title: { en: 'Pin from the keyboard', fr: 'Épingler au clavier' }, note: { en: 'Press Enter on Edit (reach it with Tab), pick a row with the arrows, then press Shift+Enter to pin it to the bar or to take it off.', fr: 'Appuyez sur Entrée sur Édition (atteint avec Tab), choisissez une ligne avec les flèches, puis Maj+Entrée pour l’épingler dans la barre ou l’en retirer.' } },
  ],
  related: ['MContextMenu', 'MLayoutArrangements'],
  doc: 'arrange.md#the-pin-of-a-menu-row',
} satisfies ComponentPage
