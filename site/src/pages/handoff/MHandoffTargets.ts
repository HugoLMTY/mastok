import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoffTargets',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'One chip per screen that can receive the view, with a Move / Copy switch. A click or a drop on a chip sends.', fr: 'Une pastille par écran pouvant recevoir la vue, avec un choix Déplacer / Copier. Un clic ou un dépôt sur une pastille envoie.' },
  importLine: "import { MHandoffTargets, useHandoffDrag } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'inline', title: { en: 'The screens in a row', fr: 'Les écrans sur une ligne' } },
  ],
  related: ['MHandoff', 'MHandoffActions', 'MHandoffNotice'],
  doc: 'handoff.md',
} satisfies ComponentPage
