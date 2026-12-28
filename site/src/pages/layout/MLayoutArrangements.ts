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
    {
      kind: 'live',
      id: 'marks',
      title: { en: 'Add separators and spacers', fr: 'Ajouter des séparateurs et des espaceurs' },
      note: {
        en: 'The panel shows an “Add: Separator, Space” row when it is given the layout, arranging is on and a zone accepts items. Use :marks="false" to leave the row out.',
        fr: 'Le panneau montre une ligne « Ajouter : Séparateur, Espace » quand il reçoit la disposition (layout), que l’arrangement est activé et qu’une zone accepte des éléments. :marks="false" retire la ligne.',
      },
    },
  ],
  related: ['MLayout', 'MLayoutPin', 'MLayoutMark'],
  doc: 'arrange.md#named-arrangements-mlayoutarrangements',
} satisfies ComponentPage
