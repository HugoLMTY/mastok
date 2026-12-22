import type { ComponentPage } from '../../contract'

export default {
  name: 'MHandoff',
  entry: 'handoff',
  kind: 'component',
  summary: { en: 'Lets a person send the current view to another screen: a band of screens, a notice, and one controller for everything inside.', fr: 'Permet d’envoyer la vue en cours vers un autre écran : une bande d’écrans, un message, et un même contrôleur pour tout ce qu’il contient.' },
  importLine: "import { MHandoff, MHandoffHandle } from 'mastok/handoff'",
  demos: [
    { kind: 'live', id: 'basic', title: { en: 'Send a view', fr: 'Envoyer une vue' }, note: { en: 'The screens of this demo are fake: nothing leaves the page.', fr: 'Les écrans de cette démo sont fictifs : rien ne quitte la page.' } },
    { kind: 'live', id: 'actions', title: { en: 'Choose between copy and send', fr: 'Choisir entre copier et envoyer' } },
  ],
  related: ['MHandoffHandle', 'MHandoffTargets', 'MHandoffNotice', 'MHandoffBar', 'MHandoffSpatial'],
  doc: 'handoff.md',
} satisfies ComponentPage
