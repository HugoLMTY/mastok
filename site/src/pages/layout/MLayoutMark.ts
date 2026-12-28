import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutMark',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A source of separators and spacers: drag it into a zone that accepts items, or press it to add one.',
    fr: 'Une source de séparateurs et d’espaces : glissez-la dans une zone qui accepte des éléments, ou appuyez pour en ajouter un.',
  },
  importLine: "import { MLayoutMark } from 'mastok/layout'",
  demos: [
    {
      kind: 'live',
      id: 'capsules',
      title: { en: 'Cut a rail into capsules', fr: 'Découper un rail en capsules' },
      note: {
        en: 'Drag Separator or Space onto the rail or the dock. Drag a mark along its zone, or out to remove it; Delete removes the focused one.',
        fr: 'Glissez Séparateur ou Espace sur le rail ou le dock. Déplacez un repère le long de sa zone, ou sortez-le pour le retirer ; Suppr retire celui qui a le focus.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutArrangements', 'useLayoutArrange'],
  doc: 'arrange.md#separators-and-spacers',
} satisfies ComponentPage
