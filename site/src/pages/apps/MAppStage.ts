import type { ComponentPage } from '../../contract'

export default {
  name: 'MAppStage',
  entry: 'apps',
  kind: 'component',
  summary: {
    en: 'The place where applications run, one on top of the other. An application grows from its icon when it opens.',
    fr: 'L’endroit où tournent les applications, l’une sur l’autre. Une application s’agrandit depuis son icône quand elle s’ouvre.',
  },
  importLine: "import { MAppStage } from 'mastok/apps'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Open and go home', fr: 'Ouvrir et revenir à l’accueil' }, note: { en: 'One application is a Vue component, the other draws with `mount`.', fr: 'Une application est un composant Vue, l’autre dessine avec `mount`.' } },
  ],
  related: ['MAppIcon', 'MAppSwitcher', 'MHome'],
  doc: 'apps.md#mappstage',
} satisfies ComponentPage
