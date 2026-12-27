import type { ComponentPage } from '../../contract'

export default {
  name: 'MMenuBar',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A desktop menu bar for the menus of a layout: File, Edit, View, by mouse, finger or keyboard.',
    fr: 'Une barre de menus de bureau pour les menus d’une disposition : Fichier, Édition, Affichage, à la souris, au doigt ou au clavier.',
  },
  importLine: "import { MMenuBar } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'bar', title: { en: 'A bar of menus', fr: 'Une barre de menus' } },
  ],
  related: ['MLayout', 'MContextMenu'],
  doc: 'layout.md#the-menu-bar',
} satisfies ComponentPage
