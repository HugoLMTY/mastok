import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffSpatial',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'Drag a view to the edge of a screen and it crosses to the screen beside it: card, edge glows, wave, arrival, sound and vibration.', fr: 'Tirez une vue vers le bord d’un écran et elle passe sur l’écran voisin : carte, lueurs, onde, arrivée, son et vibration.' },
  importLine: "import { MHandoff, MHandoffSpatial, MHandoffHandle } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'Two screens side by side', fr: 'Deux écrans côte à côte' }, note: { en: 'It plays by itself until you touch it. Drag the round button to the edge.', fr: 'La scène se joue seule tant que vous n’y touchez pas. Tirez le bouton rond vers le bord.' } },
    { kind: 'stage', id: 'switches', stage: 'spatial', title: { en: 'With the settings', fr: 'Avec les réglages' }, note: { en: 'Sound, vibration, distortion, reduced motion and pairing.', fr: 'Son, vibration, distorsion, animations réduites et appairage.' }, height: 720, code: '<MHandoff :handoff="handoff">\n  <MHandoffSpatial ref="sp" :handoff="handoff" :spatial="handoff.spatial">\n    <MyView />\n    <MHandoffHandle :spatial="handoff.spatial" :host="() => sp?.host" />\n  </MHandoffSpatial>\n</MHandoff>' },
  ],
  related: ['MHandoff', 'MHandoffCard', 'MHandoffEdges', 'MHandoffRipple', 'MHandoffPairing', 'MHandoffPlacement'],
  doc: 'handoff.md#dragging-to-a-screen-edge',
} satisfies ComponentPage
