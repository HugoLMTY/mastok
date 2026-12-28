import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayout',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'Draws the menus of a layout described in data: menu bar, dock, rail, strips, launcher, windows and, on a narrow screen, a bottom sheet.',
    fr: 'Dessine les menus d’une disposition décrite en données : barre de menus, barre, colonne, bandeaux, lanceur, fenêtres et, sur écran étroit, une feuille en bas.',
  },
  importLine: "import { MLayout } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'A 3D view with its menus', fr: 'Une vue 3D et ses menus' }, note: { en: 'Drag the model to turn it. On a narrow screen the windows become a sheet.', fr: 'Faites glisser le modèle pour le tourner. Sur écran étroit, les fenêtres deviennent une feuille.' } },
    { kind: 'live', id: 'modes', title: { en: 'Wiring and modes', fr: 'Branchement et modes' }, note: { en: 'A mode replaces what some zones show.', fr: 'Un mode remplace le contenu de certaines zones.' } },
    { kind: 'live', id: 'arrange', title: { en: 'People arrange the menus', fr: 'La personne arrange les menus' }, note: { en: 'Drag a tile from the bar to a side. The empty right rail appears while you drag. Drop a tile away from every zone to remove it. Zones may also hold separators and spacers, which the person places with MLayoutMark.', fr: 'Glissez une tuile de la barre vers un côté. La colonne de droite, vide, apparaît pendant le glissement. Lâchez une tuile hors de toute zone pour la retirer. Les zones peuvent aussi contenir des séparateurs et des espaceurs, que la personne place avec MLayoutMark.' } },
    { kind: 'live', id: 'density', title: { en: 'Compact density', fr: 'Densité compacte' }, note: { en: 'One prop makes the bar and the tiles smaller for a mouse. Press the button to compare.', fr: 'Une prop réduit les barres et les tuiles pour la souris. Appuyez sur le bouton pour comparer.' } },
  ],
  related: ['MLayoutDock', 'MLayoutRail', 'MLayoutStrip', 'MLayoutPanels', 'MLayoutLauncher', 'MLayoutSheet', 'MContextMenu', 'MMenuBar', 'MLayoutMark', 'useLayoutArrange', 'density'],
  doc: 'layout.md#setup',
} satisfies ComponentPage
