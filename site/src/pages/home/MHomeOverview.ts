import type { ComponentPage } from '../../contract'

export default {
  name: 'MHomeOverview',
  entry: 'home',
  kind: 'component',
  summary: {
    en: 'Every page of the home as a card: go to one, reorder, add, rename, hide or delete pages, move a tile to another page.',
    fr: 'Toutes les pages de l’accueil en cartes : en choisir une, les réordonner, en ajouter, renommer, masquer ou supprimer, déplacer une tuile vers une autre page.',
  },
  importLine: "import { MHomeOverview } from 'mastok/home'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'The overview on its own', fr: 'La vue d’ensemble seule' } },
  ],
  related: ['MHome', 'MPagesNav'],
  doc: 'home.md#the-overview-of-the-pages-mhomeoverview-v-modeloverview',
} satisfies ComponentPage
