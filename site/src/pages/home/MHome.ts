import type { ComponentPage } from '../../contract'

export default {
  name: 'MHome',
  entry: 'home',
  kind: 'component',
  summary: {
    en: 'A home screen: pages of tiles with application icons and widgets, a backdrop, a bar of dots and an overview of the pages.',
    fr: 'Un écran d’accueil : des pages de tuiles avec des icônes d’applications et des widgets, un fond, une barre de points et une vue d’ensemble.',
  },
  importLine: "import { MHome } from 'mastok/home'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'A home screen', fr: 'Un écran d’accueil' }, note: { en: 'Two pages. The last button of the bar opens the overview.', fr: 'Deux pages. Le dernier bouton de la barre ouvre la vue d’ensemble.' } },
    { kind: 'live', id: 'basic', title: { en: 'The smallest setup', fr: 'Le montage minimal' }, note: { en: 'No applications: every tile is drawn by the `widget` slot.', fr: 'Sans application : chaque tuile est dessinée par le slot `widget`.' } },
  ],
  related: ['MGridView', 'MHomeOverview', 'MPages', 'MAppIcon', 'MAppStage'],
  doc: 'home.md#mhome',
} satisfies ComponentPage
