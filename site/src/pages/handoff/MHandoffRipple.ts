import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffRipple',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The wave that crosses the screen when a view passes an edge.', fr: 'L’onde qui traverse l’écran quand une vue franchit un bord.' },
  importLine: "import { MHandoffRipple } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'play', title: { en: 'Play the wave', fr: 'Jouer l’onde' }, note: { en: 'Under reduced motion it is a soft fade.', fr: 'Avec les animations réduites, c’est un simple fondu.' } },
  ],
  related: ['MHandoffSpatial', 'MHandoffEdges', 'MHandoffArrive'],
  doc: 'handoff.md#dragging-to-a-screen-edge',
} satisfies ComponentPage
