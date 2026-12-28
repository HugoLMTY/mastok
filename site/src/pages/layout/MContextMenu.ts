import type { ComponentPage } from '../../contract'

export default {
  name: 'MContextMenu',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'The menus of a layout: opened by right click, long press or a menu button, with shortcuts, colours and confirmations.',
    fr: 'Les menus d’une disposition : ouverts au clic droit, à l’appui long ou par un bouton de menu, avec raccourcis, couleurs et confirmations.',
  },
  importLine: "import { MContextMenu } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'menu', title: { en: 'A menu per kind of target', fr: 'Un menu par type de cible' } },
    { kind: 'live', id: 'anchored', title: { en: 'Hung from its button', fr: 'Accroché à son bouton' }, note: { en: 'Press File, Add or View: each menu opens beside its button, under the top dock, above the bottom one, next to the rail.', fr: 'Appuyez sur Fichier, Ajouter ou Vue : chaque menu s’ouvre à côté de son bouton, sous la barre du haut, au-dessus de celle du bas, à côté de la colonne.' } },
    { kind: 'live', id: 'row-end', title: { en: 'A button at the end of each row', fr: 'Un bouton au bout de chaque ligne' }, note: { en: 'Open the menu and press a star: the entry is not run and the menu stays open. A lit star stays visible.', fr: 'Ouvrez le menu et appuyez sur une étoile : l’entrée n’est pas lancée et le menu reste ouvert. Une étoile allumée reste visible.' } },
  ],
  related: ['MLayout', 'MMenuBar'],
  doc: 'layout.md#context-menu',
} satisfies ComponentPage
