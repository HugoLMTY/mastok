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
    {
      kind: 'live',
      id: 'capsules',
      title: { en: 'Separators and spacers', fr: 'Séparateurs et espaceurs' },
      note: {
        en: 'In the zone’s list, "|" is a separator and "~" is a spacer. In a dock that accepts items, the spacer splits the bar into capsules and the separator draws a line inside one. Without accepts, the spacer is an empty space in the single bar. Set the look with --ml-break, --ml-cap-radius, --ml-line-inset and, when the spacers stretch, --ml-dock-tile-w.',
        fr: 'Dans la liste de la zone, "|" est un séparateur et "~" un espaceur. Dans une barre qui accepte des éléments, l’espaceur découpe la barre en capsules et le séparateur trace un trait dans une capsule. Sans accepts, l’espaceur est un vide dans la barre unique. L’apparence se règle avec --ml-break, --ml-cap-radius, --ml-line-inset et, quand les espaceurs s’étirent, --ml-dock-tile-w.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutItem', 'MLayoutStrip', 'MLayoutMark'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
