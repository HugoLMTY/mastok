import type { ComponentPage } from '../../contract'

export default {
  name: 'MPages',
  entry: 'pages',
  kind: 'component',
  summary: {
    en: 'Pages side by side that glide when the current one changes. A finger or a mouse drags from one to the next.',
    fr: 'Des pages côte à côte, qui glissent quand la page courante change. Un doigt ou une souris les fait passer en tirant.',
  },
  importLine: "import { MPages } from 'mastok/pages'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Drag between pages', fr: 'Passer d’une page à l’autre' } },
    { kind: 'live', id: 'vertical', title: { en: 'Vertical track', fr: 'Piste verticale' }, note: { en: 'Pages out of reach are not mounted.', fr: 'Les pages éloignées ne sont pas montées.' } },
  ],
  related: ['MPagesNav', 'MHome'],
  doc: 'pages.md#mpages',
} satisfies ComponentPage
