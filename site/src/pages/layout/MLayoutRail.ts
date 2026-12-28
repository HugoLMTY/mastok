import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutRail',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A column of tiles at the left or right edge.',
    fr: 'Une colonne de tuiles au bord gauche ou droit.',
  },
  importLine: "import { MLayoutRail } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'groups', title: { en: 'Groups, badge, disabled', fr: 'Groupes, pastille, grisé' } },
    { kind: 'live', id: 'menu', title: { en: 'A menu button', fr: 'Un bouton de menu' }, note: { en: 'Press the button with the corner mark: it opens its menu. It shows its short name, and the full name in its tooltip.', fr: 'Appuyez sur le bouton marqué d’un coin : il ouvre son menu. Il affiche son nom court, et le nom complet dans son infobulle.' } },
    {
      kind: 'live',
      id: 'capsules',
      title: { en: 'Separators and spacers', fr: 'Séparateurs et espaceurs' },
      note: {
        en: 'In the zone’s list, "|" is a separator and "~" is a spacer. In a rail that accepts items, the spacer splits the column into capsules and the separator draws a line inside one. Without accepts, the spacer is only a longer gap. Set the look with --ml-break, --ml-cap-radius and --ml-line-inset.',
        fr: 'Dans la liste de la zone, "|" est un séparateur et "~" un espaceur. Dans une colonne qui accepte des éléments, l’espaceur découpe la colonne en capsules et le séparateur trace un trait dans une capsule. Sans accepts, l’espaceur n’est qu’un écart plus grand. L’apparence se règle avec --ml-break, --ml-cap-radius et --ml-line-inset.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutItem', 'MLayoutMark'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
