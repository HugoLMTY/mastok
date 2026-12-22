import type { ComponentPage } from '../../contract'

export default {
  name: 'MLayoutStrip',
  entry: 'layout',
  kind: 'component',
  summary: {
    en: 'A band with the settings of the active tool. It shows only while its tool is active.',
    fr: 'Un bandeau avec les réglages de l’outil actif. Il n’apparaît que tant que son outil est actif.',
  },
  importLine: "import { MLayoutStrip } from 'mastok/layout'",
  demos: [
    { kind: 'live', id: 'settings', title: { en: 'Settings of a tool', fr: 'Les réglages d’un outil' } },
  ],
  related: ['MLayout', 'MLayoutDock'],
  doc: 'layout.md#renderers-and-items',
} satisfies ComponentPage
