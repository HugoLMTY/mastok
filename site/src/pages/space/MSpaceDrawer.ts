import type { ComponentPage } from '../../contract'

export default {
  name: 'MSpaceDrawer',
  entry: 'space',
  kind: 'component',
  summary: {
    en: 'The drawer of the windows on a phone: one card per window, to bring it forward or close it, and the list of applications to open.',
    fr: 'Le tiroir des fenêtres sur un téléphone : une carte par fenêtre, pour l’afficher ou la fermer, et la liste des applications à ouvrir.',
  },
  importLine: "import { MSpaceDrawer } from 'mastok/space'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'The drawer on its own', fr: 'Le tiroir seul' } },
  ],
  related: ['MSpacePage'],
  doc: 'space.md#drawer-texts-and-mhome',
} satisfies ComponentPage
