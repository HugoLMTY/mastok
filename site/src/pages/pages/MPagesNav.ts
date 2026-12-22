import type { ComponentPage } from '../../contract'

export default {
  name: 'MPagesNav',
  entry: 'pages',
  kind: 'component',
  summary: {
    en: 'A bar of dots, one button per page, with a mark that slides under the current one. It can show who else is on each page.',
    fr: 'Une barre de points, un bouton par page, avec un repère qui glisse sous la page courante. Elle peut montrer qui est sur chaque page.',
  },
  importLine: "import { MPagesNav } from 'mastok/pages'",
  demos: [
    { kind: 'live', id: 'icons', title: { en: 'Icons and an extra slot', fr: 'Icônes et contenu ajouté' }, note: { en: 'A page with no icon shows its initials.', fr: 'Une page sans icône affiche ses initiales.' } },
    { kind: 'live', id: 'people', title: { en: 'Who is where', fr: 'Qui est où' } },
  ],
  related: ['MPages', 'MHome'],
  doc: 'pages.md#mpagesnav',
} satisfies ComponentPage
