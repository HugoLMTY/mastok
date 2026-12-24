import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import type { FailReason } from './types'
import { useMastokLocale, type MastokLocale } from '../locale'

/** Every text the handoff components show or read out. `{name}` is replaced by a screen's name. In the language chosen with `createMastok` / `provideMastokLocale`, else the browser's. */
export interface MHandoffTexts {
  // handle
  handleLabel: string
  // band
  bandLabel: string
  sendTo: string
  copyTo: string
  modeLabel: string
  modeMove: string
  modeCopy: string
  bridgeMark: string
  stateSending: string
  stateDone: string
  stateFailed: string
  // mode chips (how a send is made: copy or send)
  actionsLabel: string
  actionCopy: string
  actionMove: string
  // notices
  sent: string
  copied: string
  received: string
  failNoView: string
  failNoTarget: string
  failRefused: string
  failTimeout: string
  failUnsupportedKind: string
  failFailed: string
  failTooBig: string
  failBusy: string
  // screen edges (spatial)
  edgeTo: string
  incomingMove: string
  incomingCopy: string
  /** The incoming card's caption when what comes is a note (`kind: 'note'`). */
  incomingNoteMove: string
  incomingNoteCopy: string
  // cursor crossing (experimental)
  /** The label of the edge hint when a click is needed to cross. */
  crossingClick: string
  /** The notice while my cursor is on another screen. */
  crossingAway: string
  /** Its quieter second part: how to come back. */
  crossingBack: string
  // pairing (placing two screens by dragging across)
  pairTitleRight: string
  pairTitleLeft: string
  pairTitleTop: string
  pairTitleBottom: string
  pairMovesSelf: string
  pairMovesOther: string
  pairAccept: string
  pairDecline: string
  pairAccepted: string
  pairDeclined: string
  pairHint: string
}

export const DEFAULT_HANDOFF_TEXTS: MHandoffTexts = {
  handleLabel: 'Envoyer vers un autre écran',
  bandLabel: 'Écrans disponibles',
  sendTo: 'Envoyer vers {name}',
  copyTo: 'Copier vers {name}',
  modeLabel: 'Mode d’envoi',
  modeMove: 'Déplacer',
  modeCopy: 'Copier',
  bridgeMark: 'Écran d’un autre compte',
  stateSending: 'Envoi…',
  stateDone: 'Envoyé',
  stateFailed: 'Échec',
  actionsLabel: 'Mode d’envoi',
  actionCopy: 'Copier',
  actionMove: 'Envoyer',
  sent: 'Envoyé vers {name}',
  copied: 'Copié vers {name}',
  received: 'Reçu de {name}',
  failNoView: 'Rien à envoyer pour le moment',
  failNoTarget: '{name} n’est plus disponible',
  failRefused: '{name} a refusé',
  failTimeout: '{name} n’a pas répondu',
  failUnsupportedKind: '{name} ne peut pas afficher ce contenu',
  failFailed: 'L’envoi vers {name} a échoué',
  failTooBig: 'Ce contenu est trop volumineux pour {name}',
  failBusy: 'Un envoi est déjà en cours',
  edgeTo: 'Vers {name}',
  incomingMove: '{name} envoie une vue',
  incomingCopy: '{name} copie une vue',
  incomingNoteMove: '{name} envoie une note',
  incomingNoteCopy: '{name} copie une note',
  crossingClick: 'Cliquer pour passer sur {name}',
  crossingAway: 'Votre curseur est sur {name}',
  crossingBack: 'Échap pour revenir',
  pairTitleRight: 'Placer «\u00a0{name}\u00a0» à droite de cet écran\u00a0?',
  pairTitleLeft: 'Placer «\u00a0{name}\u00a0» à gauche de cet écran\u00a0?',
  pairTitleTop: 'Placer «\u00a0{name}\u00a0» au-dessus de cet écran\u00a0?',
  pairTitleBottom: 'Placer «\u00a0{name}\u00a0» sous cet écran\u00a0?',
  pairMovesSelf: 'Cet écran sera déplacé sur le plan',
  pairMovesOther: '{name} sera déplacé sur le plan',
  pairAccept: 'Accepter',
  pairDecline: 'Refuser',
  pairAccepted: 'Écrans placés',
  pairDeclined: 'Placement refusé',
  pairHint: 'Continuez sur l’autre écran pour le placer ici',
}

/** The French table (the same as `DEFAULT_HANDOFF_TEXTS`). */
export const MHANDOFF_TEXTS_FR: MHandoffTexts = DEFAULT_HANDOFF_TEXTS

/** The English table. */
export const MHANDOFF_TEXTS_EN: MHandoffTexts = {
  handleLabel: 'Send to another screen',
  bandLabel: 'Available screens',
  sendTo: 'Send to {name}',
  copyTo: 'Copy to {name}',
  modeLabel: 'Send mode',
  modeMove: 'Move',
  modeCopy: 'Copy',
  bridgeMark: 'Screen of another account',
  stateSending: 'Sending…',
  stateDone: 'Sent',
  stateFailed: 'Failed',
  actionsLabel: 'Send mode',
  actionCopy: 'Copy',
  actionMove: 'Send',
  sent: 'Sent to {name}',
  copied: 'Copied to {name}',
  received: 'Received from {name}',
  failNoView: 'Nothing to send right now',
  failNoTarget: '{name} is no longer available',
  failRefused: '{name} declined',
  failTimeout: '{name} did not respond',
  failUnsupportedKind: '{name} cannot show this content',
  failFailed: 'Sending to {name} failed',
  failTooBig: 'This content is too large for {name}',
  failBusy: 'A send is already in progress',
  edgeTo: 'To {name}',
  incomingMove: '{name} is sending a view',
  incomingCopy: '{name} is copying a view',
  incomingNoteMove: '{name} is sending a note',
  incomingNoteCopy: '{name} is copying a note',
  crossingClick: 'Click to move to {name}',
  crossingAway: 'Your cursor is on {name}',
  crossingBack: 'Esc to come back',
  pairTitleRight: 'Place “{name}” to the right of this screen?',
  pairTitleLeft: 'Place “{name}” to the left of this screen?',
  pairTitleTop: 'Place “{name}” above this screen?',
  pairTitleBottom: 'Place “{name}” below this screen?',
  pairMovesSelf: 'This screen will be moved on the plan',
  pairMovesOther: '{name} will be moved on the plan',
  pairAccept: 'Accept',
  pairDecline: 'Decline',
  pairAccepted: 'Screens placed',
  pairDeclined: 'Placement declined',
  pairHint: 'Continue on the other screen to place it here',
}

const MHANDOFF_TEXTS_BY: Record<MastokLocale, MHandoffTexts> = { fr: MHANDOFF_TEXTS_FR, en: MHANDOFF_TEXTS_EN }

/** The text key of each failure (`cancelled` has none: it is the person's own choice, nothing is said). */
export const FAIL_TEXT: Record<Exclude<FailReason, 'cancelled'>, keyof MHandoffTexts> = {
  'no-view': 'failNoView',
  'no-target': 'failNoTarget',
  refused: 'failRefused',
  timeout: 'failTimeout',
  'unsupported-kind': 'failUnsupportedKind',
  failed: 'failFailed',
  'too-big': 'failTooBig',
  busy: 'failBusy',
}

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MHandoffTexts>>> = Symbol('mastok.handoff.texts')

/** Sets the texts of every handoff component below the calling component (merged over the ones provided above it). */
export function provideMHandoffTexts(texts: MaybeRefOrGetter<Partial<MHandoffTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMHandoffTexts(own: () => Partial<MHandoffTexts> | undefined): ComputedRef<MHandoffTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MHANDOFF_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}

/** `{name}` → the screen's name. */
export const fillName = (text: string, name: string): string => text.replaceAll('{name}', name)
