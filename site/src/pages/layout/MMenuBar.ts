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
    { kind: 'live', id: 'header', title: { en: 'In a header of your own', fr: 'Dans votre propre en-tête' }, note: { en: 'The application keeps its title bar and puts the menus in it. Open File or View, then move the mouse to the other one.', fr: 'L’application garde sa barre de titre et y place ses menus. Ouvrez Fichier ou Affichage, puis passez la souris sur l’autre.' } },
    { kind: 'live', id: 'compact', title: { en: 'Compact for a mouse', fr: 'Compact pour la souris' }, note: { en: 'Switch between the two sizes, then open a menu. With a finger the sizes stay comfortable.', fr: 'Passez d’une taille à l’autre, puis ouvrez un menu. Au doigt, les tailles restent confortables.' } },
    { kind: 'live', id: 'shortcuts', title: { en: 'Shortcuts in the rows', fr: 'Les raccourcis dans les lignes' }, note: { en: 'Each row shows the key of its item. Open Edit or View and choose an entry.', fr: 'Chaque ligne montre la touche de son élément. Ouvrez Édition ou Affichage et choisissez une entrée.' } },
  ],
  related: ['MLayout', 'MContextMenu'],
  doc: 'menus.md#the-smallest-menu-bar',
} satisfies ComponentPage
