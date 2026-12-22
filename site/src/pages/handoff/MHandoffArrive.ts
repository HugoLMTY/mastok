import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffArrive',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'Plays the entry of the view on the screen that receives it: it grows from the edge it came through, or fades in.', fr: 'Anime l’arrivée de la vue sur l’écran qui la reçoit : elle grandit depuis le bord traversé, ou apparaît en fondu.' },
  importLine: "import { MHandoffArrive } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'entry', title: { en: 'A view arrives', fr: 'Une vue arrive' } },
  ],
  related: ['MHandoffSpatial', 'MHandoffRipple', 'MHandoffNotice'],
  doc: 'handoff.md#dragging-to-a-screen-edge',
} satisfies ComponentPage
