import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutArrangements',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'Sets of zones kept under names: tabs, and a panel to save, rename, update and remove them.',
    fr: 'Des jeux de zones enregistrés sous un nom : des onglets, et un panneau pour les enregistrer, renommer, mettre à jour et supprimer.',
  },
  importLine: "import { MLayoutArrangements } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'saved', title: { en: 'Arrange, save and switch', fr: 'Arranger, enregistrer, changer' } },
  ],
  related: ['MLayout', 'MLayoutPin'],
  doc: 'layout.md#named-arrangements-mlayoutarrangements',
} satisfies ComponentPage
