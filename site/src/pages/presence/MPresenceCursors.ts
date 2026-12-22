import type { ComponentPage } from '../../contract'

export default {
  name: 'MPresenceCursors',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'The pointers of the other people, each with its colour and name, and their chat bubbles.',
    fr: 'Les pointeurs des autres, chacun avec sa couleur et son nom, et leurs bulles de message.',
  },
  importLine: "import { MPresenceCursors } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Named cursors', fr: 'Curseurs nommés' } },
  ],
  related: ['MPresence', 'MCursorChat', 'MPresencePings'],
  doc: 'presence.md#pieces',
} satisfies ComponentPage
