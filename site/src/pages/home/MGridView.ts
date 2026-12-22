import type { ComponentPage } from '../../contract'

export default {
  name: 'MGridView',
  entry: 'home',
  kind: 'component',
  summary: {
    en: 'A read-only grid of tiles placed by cells. A tile that moves glides to its new place and keeps its content.',
    fr: 'Une grille de tuiles en lecture seule, placées par cases. Une tuile qui bouge glisse à sa place et garde son contenu.',
  },
  importLine: "import { MGridView } from 'mastok/home'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Tiles that move', fr: 'Des tuiles qui bougent' } },
  ],
  related: ['MHome'],
  doc: 'home.md#mgridview',
} satisfies ComponentPage
