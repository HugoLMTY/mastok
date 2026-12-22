import type { ComponentPage } from '../../contract'

export default {
  name: 'MBridgePanel',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'The panel that connects a screen of another account: show a code, type one, or pick a screen nearby.', fr: 'Le panneau qui relie un écran d’un autre compte : afficher un code, en saisir un, ou choisir un écran à proximité.' },
  importLine: "import { MBridgePanel } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'link', title: { en: 'Get a code, or join', fr: 'Obtenir un code, ou se relier' }, note: { en: 'The relay of this demo is fake.', fr: 'Le relais de cette démo est fictif.' } },
    { kind: 'stage', id: 'accounts', stage: 'bridge', title: { en: 'Two screens of two accounts', fr: 'Deux écrans de deux comptes' }, note: { en: 'Type on one screen the code shown on the other.', fr: 'Saisissez sur un écran le code affiché sur l’autre.' }, height: 720, code: '<MBridgePanel :bridge="bridge" link-base="https://example.com/app">\n  <template #qr="{ link }"><MyQrCode :value="link" /></template>\n</MBridgePanel>' },
  ],
  related: ['MBridgeDialog', 'MBridgeRequests', 'MBridgeMark'],
  doc: 'bridges.md#bridges',
} satisfies ComponentPage
