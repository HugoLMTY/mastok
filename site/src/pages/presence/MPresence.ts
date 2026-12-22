import type { ComponentPage } from '../../contract'

export default {
  name: 'MPresence',
  entry: 'presence',
  kind: 'component',
  summary: {
    en: 'What people see of each other on a shared view, in one component: the cursors of the others, the follow banner and, on demand, cursor chat and pings.',
    fr: 'Ce que chacun voit des autres sur une vue partagée, en un composant : les curseurs, le bandeau de suivi et, au choix, le message au curseur et les repères.',
  },
  importLine: "import { MPresence } from 'mastok/presence'",
  demos: [
    { kind: 'live', id: 'scene', title: { en: 'A shared planning board', fr: 'Un tableau de préparation partagé' }, note: { en: 'The people are scripted. Over the board, `/` writes at your pointer and `!` marks a point.', fr: 'Les personnes sont simulées. Au-dessus du tableau, `/` écrit au curseur et `!` marque un point.' } },
  ],
  related: ['MPresenceCursors', 'MPresenceAvatars', 'MPresenceFollowBar', 'MPresencePings', 'MCursorChat'],
  doc: 'presence.md#pieces',
} satisfies ComponentPage
