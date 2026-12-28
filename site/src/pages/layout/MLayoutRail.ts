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
  ],
  related: ['MLayout', 'MLayoutItem'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
