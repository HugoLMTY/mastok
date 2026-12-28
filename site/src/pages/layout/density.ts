import type { ComponentPage } from '../../contract'

export default {
  name: 'density',
  entry: 'layout',
  kind: 'function',
  summary: {
    en: 'Tighter menus, bars and tiles for people who use a mouse, for the whole application or one part of it. A finger keeps the usual sizes.',
    fr: 'Des menus, des barres et des tuiles plus serrés pour qui travaille à la souris, pour toute l’application ou une partie. Au doigt, les tailles habituelles restent.',
  },
  importLine: "import { createMastok, provideMastokDensity, useMastokDensity } from 'mastok/layout'",
  functions: ['createMastok', 'provideMastokDensity', 'useMastokDensity'],
  types: ['MastokOptions'],
  demos: [
    {
      kind: 'live',
      id: 'subtree',
      title: { en: 'Provided to a part of the page', fr: 'Fournie à une partie de la page' },
      note: {
        en: 'The button changes what is provided above the menus, and a component of its own reads it back.',
        fr: 'Le bouton change ce qui est fourni au-dessus des menus, et un composant à part le relit.',
      },
    },
  ],
  related: ['MLayout', 'MMenuBar', 'MContextMenu'],
  doc: 'density.md',
} satisfies ComponentPage
