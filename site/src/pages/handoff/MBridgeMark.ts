import type { ComponentPage } from '../../contract'

export default {
  name: 'MBridgeMark',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'A mark that stays visible while another account’s screen is connected, with a menu to disconnect it.', fr: 'Un repère visible tant qu’un écran d’un autre compte est relié, avec un menu pour le déconnecter.' },
  importLine: "import { MBridgeMark } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'state', title: { en: 'Connected, then disconnected', fr: 'Relié, puis déconnecté' } },
  ],
  related: ['MBridgePanel', 'MBridgeRequests'],
  doc: 'bridges.md#bridges',
} satisfies ComponentPage
