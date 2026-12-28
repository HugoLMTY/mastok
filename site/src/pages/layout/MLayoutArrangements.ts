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
    { kind: 'live', id: 'presets', title: { en: 'Presets from the layout file', fr: 'Les préréglages du fichier' }, note: { en: 'Choose Modelling or Review: the zones change. Move a tile, and a dot says the screen differs from the preset.', fr: 'Choisissez Modélisation ou Relecture : les zones changent. Déplacez une tuile, et un point indique que l’écran diffère du préréglage.' } },
  ],
  related: ['MLayout', 'MLayoutPin', 'MLayoutMark'],
  doc: 'arrange.md#named-arrangements-mlayoutarrangements',
} satisfies ComponentPage
