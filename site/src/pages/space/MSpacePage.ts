import type { ComponentPage } from '../../contract'

export default {
  name: 'MSpacePage',
  entry: 'space',
  kind: 'component',
  summary: {
    en: 'A free page of application windows that you move, resize, maximise and close. On a phone it shows one window at a time.',
    fr: 'Une page libre de fenêtres d’applications, à déplacer, redimensionner, agrandir et fermer. Sur un téléphone, elle en montre une à la fois.',
  },
  importLine: "import { MSpacePage } from 'mastok/space'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'A page of six windows', fr: 'Une page de six fenêtres' }, note: { en: 'Drag a window by its bar. Below 600 px the page takes the phone profile.', fr: 'Déplacez une fenêtre par sa barre. Sous 600 px, la page prend le profil téléphone.' } },
    { kind: 'live', id: 'basic', title: { en: 'The smallest setup', fr: 'Le montage minimal' } },
  ],
  related: ['MSpaceDrawer', 'MAppStage'],
  doc: 'space.md#mspacepage',
} satisfies ComponentPage
