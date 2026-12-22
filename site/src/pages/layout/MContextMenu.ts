import type { ComponentPage } from '../../contract'

export default {
  name: 'MContextMenu',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The context menu of a layout: opened by right click or long press, with shortcuts, colours and confirmations.',
    fr: 'Le menu contextuel d’une disposition : ouvert au clic droit ou à l’appui long, avec raccourcis, couleurs et confirmations.',
  },
  importLine: "import { MContextMenu } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'menu', title: { en: 'A menu per kind of target', fr: 'Un menu par type de cible' } },
  ],
  related: ['MLayout'],
  doc: 'layout.md#context-menu',
} satisfies ComponentPage
