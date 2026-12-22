import type { ComponentPage } from '../../contract'

export default {
  name: 'v-float-opener',
  entry: 'main',
  kind: 'directive',
  summary: {
    en: 'Marks the button that opens a window again. Such a window can be closed by pressing Escape three times quickly.',
    fr: 'Désigne le bouton qui rouvre une fenêtre. Cette fenêtre peut alors se fermer en appuyant trois fois vite sur Échap.',
  },
  importLine: "import { vFloatOpener } from 'mastok'",
  demos: [
    { kind: 'live', id: 'button', title: { en: 'Collapse, then close', fr: 'Replier, puis fermer' } },
  ],
  related: ['MFloat', 'v-float-obstacle'],
  doc: 'float.md#escape-twice-collapses-three-times-closes',
} satisfies ComponentPage
