import type { ComponentPage } from '../../contract'

export default {
  name: 'MAppIcon',
  entry: 'apps',
  kind: 'component',
  summary: {
    en: 'The icon of an application: a button with a coloured tile, a picture or initials, and the name.',
    fr: 'L’icône d’une application : un bouton avec une tuile de couleur, une image ou des initiales, et le nom.',
  },
  importLine: "import { MAppIcon } from 'mastok/apps'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Sizes, with and without names', fr: 'Tailles, avec et sans nom' } },
  ],
  related: ['MAppStage', 'MAppSwitcher', 'MHome'],
  doc: 'apps.md#mappicon',
} satisfies ComponentPage
