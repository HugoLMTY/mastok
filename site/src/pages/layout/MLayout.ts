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
  ],
  related: ['MLayoutDock', 'MLayoutRail', 'MLayoutStrip', 'MLayoutPanels', 'MLayoutLauncher', 'MLayoutSheet', 'MContextMenu', 'MMenuBar'],
  doc: 'layout.md#setup',
} satisfies ComponentPage
