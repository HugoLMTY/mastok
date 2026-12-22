import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import type { BridgeClosedReason, BridgeReason } from './bridge-types'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text the bridge pieces show or read out. `{name}`, `{n}`, `{time}` are replaced (`{user}` too in the `*User` texts,
 * where `{name}` stays the screen's name). In the language chosen with `createMastok` / `provideMastokLocale`, else the browser's.
 */
export interface MBridgeTexts {
  // panel
  panelLabel: string
  dialogTitle: string
  close: string
  tabsLabel: string
  tabReceive: string
  tabJoin: string
  // receive
  receiveIntro: string
  getCode: string
  newCode: string
  codeLabel: string
  codeExpires: string
  codeExpired: string
  qrLabel: string
  nearbySwitch: string
  nearbyHint: string
  // join
  joinIntro: string
  joinInputLabel: string
  joinPlaceholder: string
  joinSubmit: string
  joinSending: string
  joinWaiting: string
  joinOpened: string
  joinDeclined: string
  joinExpired: string
  joinAgain: string
  joinCancel: string
  nearbyTitle: string
  nearbyRefresh: string
  nearbyLoading: string
  nearbyEmpty: string
  nearbyAsk: string
  // reasons
  reasonUnknown: string
  reasonRate: string
  reasonClosed: string
  reasonOwn: string
  reasonAlready: string
  reasonBusy: string
  reasonLimit: string
  reasonOffline: string
  reasonInvalid: string
  // requests
  requestsLabel: string
  requestText: string
  requestTextUser: string
  requestFromScreen: string
  accept: string
  decline: string
  // mark
  markOne: string
  markOneUser: string
  markScreen: string
  markMany: string
  markMenuLabel: string
  closeBridge: string
  closeBridgeWith: string
  closedByOther: string
  closedLeft: string
  closedIdle: string
  closedByMe: string
}

export const DEFAULT_BRIDGE_TEXTS: MBridgeTexts = {
  panelLabel: 'Relier un autre écran',
  dialogTitle: 'Relier un écran d’un autre compte',
  close: 'Fermer',
  tabsLabel: 'Sens de la liaison',
  tabReceive: 'Recevoir',
  tabJoin: 'Rejoindre',
  receiveIntro: 'Pour que l’écran d’une autre personne puisse se relier à celui-ci : montrez-lui un code.',
  getCode: 'Obtenir un code',
  newCode: 'Nouveau code',
  codeLabel: 'Code de liaison',
  codeExpires: 'Expire dans {time}',
  codeExpired: 'Code expiré',
  qrLabel: 'Code QR de liaison',
  nearbySwitch: 'Visible à proximité',
  nearbyHint: 'Les autres personnes sur le même réseau peuvent demander à se relier. Rien ne s’ouvre sans votre accord.',
  joinIntro: 'Pour vous relier à l’écran d’une autre personne : saisissez le code qu’il affiche, ou choisissez-le à proximité.',
  joinInputLabel: 'Code de l’autre écran',
  joinPlaceholder: 'ABC 234',
  joinSubmit: 'Se relier',
  joinSending: 'Envoi…',
  joinWaiting: 'En attente de l’accord de l’autre écran…',
  joinOpened: 'Relié à {name}',
  joinDeclined: 'L’autre écran a refusé',
  joinExpired: 'La demande a expiré',
  joinAgain: 'Réessayer',
  joinCancel: 'Annuler',
  nearbyTitle: 'À proximité',
  nearbyRefresh: 'Actualiser la liste',
  nearbyLoading: 'Recherche…',
  nearbyEmpty: 'Aucun écran visible à proximité',
  nearbyAsk: 'Demander à {name}',
  reasonUnknown: 'Code inconnu ou expiré',
  reasonRate: 'Trop d’essais, réessayez dans une minute',
  reasonClosed: 'La connexion est fermée',
  reasonOwn: 'Cet écran est déjà sur votre compte',
  reasonAlready: 'Déjà relié',
  reasonBusy: 'Cet écran est occupé, réessayez dans un instant',
  reasonLimit: 'Trop de demandes ou de liaisons en cours',
  reasonOffline: 'Pas de connexion',
  reasonInvalid: 'Code incomplet : 6 caractères',
  requestsLabel: 'Demandes de liaison',
  requestText: '{name} demande à se relier à cet écran',
  requestTextUser: '{user} demande à se relier à cet écran',
  requestFromScreen: 'Depuis {name}',
  accept: 'Accepter',
  decline: 'Refuser',
  markOne: 'Relié à {name}',
  markOneUser: 'Relié à {user}',
  markScreen: 'Écran : {name}',
  markMany: '{n} écrans reliés',
  markMenuLabel: 'Écrans reliés',
  closeBridge: 'Fermer le pont',
  closeBridgeWith: 'Fermer le pont avec {name}',
  closedByOther: '{name} a fermé le pont',
  closedLeft: '{name} s’est déconnecté',
  closedIdle: 'Pont fermé après inactivité',
  closedByMe: 'Pont fermé avec {name}',
}

/** The French table (the same as `DEFAULT_BRIDGE_TEXTS`). */
export const MBRIDGE_TEXTS_FR: MBridgeTexts = DEFAULT_BRIDGE_TEXTS

/** The English table. */
export const MBRIDGE_TEXTS_EN: MBridgeTexts = {
  panelLabel: 'Link another screen',
  dialogTitle: 'Link a screen from another account',
  close: 'Close',
  tabsLabel: 'Link direction',
  tabReceive: 'Receive',
  tabJoin: 'Join',
  receiveIntro: 'So that someone else’s screen can link to this one: show them a code.',
  getCode: 'Get a code',
  newCode: 'New code',
  codeLabel: 'Link code',
  codeExpires: 'Expires in {time}',
  codeExpired: 'Code expired',
  qrLabel: 'Link QR code',
  nearbySwitch: 'Visible nearby',
  nearbyHint: 'Other people on the same network can ask to link. Nothing opens without your approval.',
  joinIntro: 'To link to someone else’s screen: enter the code it shows, or pick it from nearby.',
  joinInputLabel: 'Code of the other screen',
  joinPlaceholder: 'ABC 234',
  joinSubmit: 'Link',
  joinSending: 'Sending…',
  joinWaiting: 'Waiting for the other screen to approve…',
  joinOpened: 'Linked to {name}',
  joinDeclined: 'The other screen declined',
  joinExpired: 'The request expired',
  joinAgain: 'Try again',
  joinCancel: 'Cancel',
  nearbyTitle: 'Nearby',
  nearbyRefresh: 'Refresh the list',
  nearbyLoading: 'Searching…',
  nearbyEmpty: 'No screens visible nearby',
  nearbyAsk: 'Ask {name}',
  reasonUnknown: 'Unknown or expired code',
  reasonRate: 'Too many attempts, try again in a minute',
  reasonClosed: 'The connection is closed',
  reasonOwn: 'This screen is already on your account',
  reasonAlready: 'Already linked',
  reasonBusy: 'This screen is busy, try again in a moment',
  reasonLimit: 'Too many requests or links in progress',
  reasonOffline: 'No connection',
  reasonInvalid: 'Incomplete code: 6 characters',
  requestsLabel: 'Link requests',
  requestText: '{name} wants to link to this screen',
  requestTextUser: '{user} wants to link to this screen',
  requestFromScreen: 'From {name}',
  accept: 'Accept',
  decline: 'Decline',
  markOne: 'Linked to {name}',
  markOneUser: 'Linked to {user}',
  markScreen: 'Screen: {name}',
  markMany: '{n} linked screens',
  markMenuLabel: 'Linked screens',
  closeBridge: 'Close the bridge',
  closeBridgeWith: 'Close the bridge with {name}',
  closedByOther: '{name} closed the bridge',
  closedLeft: '{name} disconnected',
  closedIdle: 'Bridge closed after inactivity',
  closedByMe: 'Bridge closed with {name}',
}

const MBRIDGE_TEXTS_BY: Record<MastokLocale, MBridgeTexts> = { fr: MBRIDGE_TEXTS_FR, en: MBRIDGE_TEXTS_EN }

/** The text key of each failure reason. */
export const REASON_TEXT: Record<BridgeReason, keyof MBridgeTexts> = {
  unknown: 'reasonUnknown',
  rate: 'reasonRate',
  closed: 'reasonClosed',
  own: 'reasonOwn',
  already: 'reasonAlready',
  busy: 'reasonBusy',
  limit: 'reasonLimit',
  offline: 'reasonOffline',
  invalid: 'reasonInvalid',
}
/** The text key of each reason a bridge closed (when the other side did it). */
export const CLOSED_TEXT: Record<BridgeClosedReason, keyof MBridgeTexts> = {
  closed: 'closedByOther',
  left: 'closedLeft',
  idle: 'closedIdle',
}

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MBridgeTexts>>> = Symbol('mastok.bridge.texts')

/** Sets the texts of every bridge component below the calling component (merged over the ones provided above it). */
export function provideMBridgeTexts(texts: MaybeRefOrGetter<Partial<MBridgeTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMBridgeTexts(own: () => Partial<MBridgeTexts> | undefined): ComputedRef<MBridgeTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MBRIDGE_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}

/** `{key}` → value, for every key given. */
export function fillText(text: string, values: Record<string, string | number>): string {
  let out = text
  for (const [k, v] of Object.entries(values)) out = out.replaceAll(`{${k}}`, String(v))
  return out
}

// ---- placement

/** Every text of the placement screen. `{name}`, `{other}`, `{where}` are replaced. In the language chosen with `createMastok` / `provideMastokLocale`, else the browser's. */
export interface MPlacementTexts {
  label: string
  planLabel: string
  trayLabel: string
  trayEmpty: string
  selfMark: string
  offlineMark: string
  deviceHint: string
  trayHint: string
  placed: string
  notPlaced: string
  remove: string
  sizeLabel: string
  widthLabel: string
  heightLabel: string
  unitCm: string
  reset: string
  resetAsk: string
  resetConfirm: string
  resetCancel: string
  seamLabel: string
  announce: string
  announceAlone: string
  announceRemoved: string
  rightOf: string
  leftOf: string
  below: string
  above: string
}

export const DEFAULT_PLACEMENT_TEXTS: MPlacementTexts = {
  label: 'Placement des écrans',
  planLabel: 'Plan des écrans',
  trayLabel: 'Non placés',
  trayEmpty: 'Tous les écrans sont placés',
  selfMark: 'Cet écran',
  offlineMark: 'Hors ligne',
  deviceHint: 'Glissez pour déplacer. Flèches : 1 cm (Maj : 1 mm). Suppr : retirer du plan.',
  trayHint: 'Glissez sur le plan, ou Entrée pour le placer.',
  placed: '{name}, placé',
  notPlaced: '{name}, non placé',
  remove: 'Retirer {name} du plan',
  sizeLabel: 'Taille de {name}',
  widthLabel: 'Largeur',
  heightLabel: 'Hauteur',
  unitCm: 'cm',
  reset: 'Réinitialiser',
  resetAsk: 'Retirer tous les écrans du plan ?',
  resetConfirm: 'Retirer tout',
  resetCancel: 'Annuler',
  seamLabel: 'Bords reliés',
  announce: '{name} : {where}',
  announceAlone: '{name} : sans voisin',
  announceRemoved: '{name} : retiré du plan',
  rightOf: 'à droite de {other}',
  leftOf: 'à gauche de {other}',
  below: 'sous {other}',
  above: 'au-dessus de {other}',
}

/** The French table (the same as `DEFAULT_PLACEMENT_TEXTS`). */
export const MPLACEMENT_TEXTS_FR: MPlacementTexts = DEFAULT_PLACEMENT_TEXTS

/** The English table. */
export const MPLACEMENT_TEXTS_EN: MPlacementTexts = {
  label: 'Screen placement',
  planLabel: 'Screen plan',
  trayLabel: 'Not placed',
  trayEmpty: 'All screens are placed',
  selfMark: 'This screen',
  offlineMark: 'Offline',
  deviceHint: 'Drag to move. Arrows: 1 cm (Shift: 1 mm). Delete: remove from the plan.',
  trayHint: 'Drag onto the plan, or press Enter to place it.',
  placed: '{name}, placed',
  notPlaced: '{name}, not placed',
  remove: 'Remove {name} from the plan',
  sizeLabel: 'Size of {name}',
  widthLabel: 'Width',
  heightLabel: 'Height',
  unitCm: 'cm',
  reset: 'Reset',
  resetAsk: 'Remove all screens from the plan?',
  resetConfirm: 'Remove all',
  resetCancel: 'Cancel',
  seamLabel: 'Linked edges',
  announce: '{name}: {where}',
  announceAlone: '{name}: no neighbor',
  announceRemoved: '{name}: removed from the plan',
  rightOf: 'to the right of {other}',
  leftOf: 'to the left of {other}',
  below: 'below {other}',
  above: 'above {other}',
}

const MPLACEMENT_TEXTS_BY: Record<MastokLocale, MPlacementTexts> = { fr: MPLACEMENT_TEXTS_FR, en: MPLACEMENT_TEXTS_EN }

const placementKey: InjectionKey<MaybeRefOrGetter<Partial<MPlacementTexts>>> = Symbol('mastok.placement.texts')

/** Sets the texts of the placement screen below the calling component (merged over the ones provided above it). */
export function provideMPlacementTexts(texts: MaybeRefOrGetter<Partial<MPlacementTexts>>): void {
  const parent = inject(placementKey, null)
  provide(placementKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

export function useMPlacementTexts(own: () => Partial<MPlacementTexts> | undefined): ComputedRef<MPlacementTexts> {
  const provided = inject(placementKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MPLACEMENT_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}
