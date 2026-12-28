import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutDock',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A glass bar at the top or the bottom, with icons over labels.',
    fr: 'Une barre de verre en haut ou en bas, avec les icônes au-dessus des libellés.',
  },
  importLine: "import { MLayoutDock } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'sides', title: { en: 'Top and bottom', fr: 'En haut et en bas' } },
    { kind: 'live', id: 'menu', title: { en: 'A menu button', fr: 'Un bouton de menu' }, note: { en: 'Press the button with the corner mark: it opens its menu. It shows its short name, and the full name in its tooltip.', fr: 'Appuyez sur le bouton marqué d’un coin : il ouvre son menu. Il affiche son nom court, et le nom complet dans son infobulle.' } },
  ],
  related: ['MLayout', 'MLayoutItem', 'MLayoutStrip'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
