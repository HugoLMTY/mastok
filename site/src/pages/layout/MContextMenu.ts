import type { ComponentPage } from '../../contract'

export default {
  name: 'MContextMenu',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The menus of a layout: opened by right click, long press or a menu button, with shortcuts, colours and confirmations.',
    fr: 'Les menus d’une disposition : ouverts au clic droit, à l’appui long ou par un bouton de menu, avec raccourcis, couleurs et confirmations.',
  },
  importLine: "import { MContextMenu } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'menu', title: { en: 'A menu per kind of target', fr: 'Un menu par type de cible' } },
  ],
  related: ['MLayout', 'MMenuBar'],
  doc: 'layout.md#context-menu',
} satisfies ComponentPage
