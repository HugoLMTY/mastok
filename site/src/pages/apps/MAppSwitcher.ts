import type { ComponentPage } from '../../contract'

export default {
  name: 'MAppSwitcher',
  entry: 'apps',
  kind: 'component',
  summary: {
    en: 'A layer of cards, one per running application, to go back to one or close it.',
    fr: 'Une couche de cartes, une par application lancée, pour revenir à l’une ou la fermer.',
  },
  importLine: "import { MAppSwitcher } from 'mastok/apps'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Two applications running', fr: 'Deux applications lancées' } },
  ],
  related: ['MAppStage', 'MAppIcon'],
  doc: 'apps.md#mappswitcher',
} satisfies ComponentPage
