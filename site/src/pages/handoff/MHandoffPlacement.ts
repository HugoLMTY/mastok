import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffPlacement',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'A plan on which a person places their screens, so that each edge knows which screen is behind it.', fr: 'Un plan sur lequel on dispose ses écrans, pour que chaque bord sache quel écran se trouve derrière lui.' },
  importLine: "import { MHandoffPlacement } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'plan', title: { en: 'Place four screens', fr: 'Placer quatre écrans' }, note: { en: 'Drag a screen, or focus it and use the arrow keys.', fr: 'Faites glisser un écran, ou donnez-lui le focus et utilisez les flèches.' } },
    { kind: 'stage', id: 'full', stage: 'placement', title: { en: 'The full playground scene', fr: 'La scène complète du bac à sable' }, note: { en: 'With the list of calls made to the fake object.', fr: 'Avec la liste des appels faits à l’objet fictif.' }, height: 720, code: '<MHandoffPlacement :spatial="handoff.spatial" />' },
  ],
  related: ['MHandoffPairing', 'MHandoffSpatial'],
  doc: 'handoff.md#placing-devices',
} satisfies ComponentPage
