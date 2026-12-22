import type { ComponentPage } from '../../contract'

export default {
  name: 'MPresenceAvatars',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'The participants as a row of round avatars. Each one opens a menu to follow that person or, for the owner, to change their role.',
    fr: 'Les participants en une rangée d’avatars ronds. Chacun ouvre un menu pour suivre la personne ou, pour le propriétaire, changer son rôle.',
  },
  importLine: "import { MPresenceAvatars } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Avatars and their menu', fr: 'Les avatars et leur menu' } },
  ],
  related: ['MPresence', 'MPresenceFollowBar'],
  doc: 'presence.md#pieces',
} satisfies ComponentPage
