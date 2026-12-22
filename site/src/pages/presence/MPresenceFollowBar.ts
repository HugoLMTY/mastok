import type { ComponentPage } from '../../contract'

export default {
  name: 'MPresenceFollowBar',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'A banner that says whom you follow, with a button to stop, or who follows you.',
    fr: 'Un bandeau qui dit qui vous suivez, avec un bouton pour arrêter, ou qui vous suit.',
  },
  importLine: "import { MPresenceFollowBar } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Follow and be followed', fr: 'Suivre et être suivi' } },
  ],
  related: ['MPresence', 'MPresenceAvatars'],
  doc: 'presence.md#pieces',
} satisfies ComponentPage
