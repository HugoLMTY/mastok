import type { ComponentPage } from '../../contract'

export default {
  name: 'v-float-obstacle',
  entry: 'main',
  kind: 'directive',
  summary: {
    en: 'Marks an element that no window may cover. Windows move out of its way, slide along it and stick to it.',
    fr: 'Désigne un élément qu’aucune fenêtre ne doit recouvrir. Les fenêtres s’écartent, glissent le long et s’y accrochent.',
  },
  importLine: "import { vFloatObstacle } from 'mastok'",
  demos: [
    { kind: 'live', id: 'toolbar', title: { en: 'A toolbar and a drawer', fr: 'Une barre d’outils et un tiroir' } },
  ],
  related: ['MFloat', 'v-float-opener'],
  doc: 'float.md#obstacles-what-no-window-may-cover',
} satisfies ComponentPage
