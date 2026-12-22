import type { ComponentPage } from '../../contract'

export default {
  name: 'MCursorChat',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'A short message typed at your pointer, seen live by the others.',
    fr: 'Un court message écrit à votre pointeur, que les autres voient en direct.',
  },
  importLine: "import { MCursorChat } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Write at the pointer', fr: 'Écrire au curseur' } },
  ],
  related: ['MPresence', 'MPresenceCursors'],
  doc: 'presence.md#cursor-chat',
} satisfies ComponentPage
