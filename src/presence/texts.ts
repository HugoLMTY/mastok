import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import type { PresenceRole } from './types'
import { useMastokLocale, type MastokLocale } from '../locale'

/** Every text the presence components show or read out. `{name}`, `{role}` and `{n}` are replaced. In the language chosen with `createMastok` / `provideMastokLocale`, else the browser's. */
export interface MPresenceTexts {
  groupLabel: string
  /** The accessible name of an avatar. */
  avatarLabel: string
  roleFull: string
  roleComment: string
  roleObserver: string
  ownerMark: string
  bridgeMark: string
  selfMark: string
  followingMark: string
  followerMark: string
  moreLabel: string
  moreMenuLabel: string
  menuLabel: string
  follow: string
  unfollow: string
  roleGroupLabel: string
  followBar: string
  stop: string
  followedByOne: string
  followedByMany: string
  /** The accessible name of the message field. */
  chatLabel: string
  chatPlaceholder: string
  /** The accessible name of a ping (its mark or its chip): it centres the view on the point. */
  pingLabel: string
  /** The chip of a ping whose point is off screen. */
  pingOffscreen: string
}

export const DEFAULT_PRESENCE_TEXTS: MPresenceTexts = {
  groupLabel: 'Participants',
  avatarLabel: '{name}, {role}',
  roleFull: 'Accès complet',
  roleComment: 'Commentaires',
  roleObserver: 'Observateur',
  ownerMark: 'Propriétaire de la session',
  bridgeMark: 'Autre compte',
  selfMark: 'Vous',
  followingMark: 'Vous le suivez',
  followerMark: 'Vous suit',
  moreLabel: '{n} autres participants',
  moreMenuLabel: 'Autres participants',
  menuLabel: 'Actions pour {name}',
  follow: 'Suivre',
  unfollow: 'Ne plus suivre',
  roleGroupLabel: 'Rôle',
  followBar: 'Vous suivez {name}',
  stop: 'Arrêter',
  followedByOne: '{name} vous suit',
  followedByMany: '{n} personnes vous suivent',
  chatLabel: 'Message à votre curseur',
  chatPlaceholder: 'Écrire un message',
  pingLabel: 'Centrer la vue sur le point de {name}',
  pingOffscreen: 'Point de {name}',
}

/** The French table (the same as `DEFAULT_PRESENCE_TEXTS`). */
export const MPRESENCE_TEXTS_FR: MPresenceTexts = DEFAULT_PRESENCE_TEXTS

/** The English table. */
export const MPRESENCE_TEXTS_EN: MPresenceTexts = {
  groupLabel: 'Participants',
  avatarLabel: '{name}, {role}',
  roleFull: 'Full access',
  roleComment: 'Comments',
  roleObserver: 'Observer',
  ownerMark: 'Session owner',
  bridgeMark: 'Other account',
  selfMark: 'You',
  followingMark: 'You are following them',
  followerMark: 'Following you',
  moreLabel: '{n} more participants',
  moreMenuLabel: 'More participants',
  menuLabel: 'Actions for {name}',
  follow: 'Follow',
  unfollow: 'Unfollow',
  roleGroupLabel: 'Role',
  followBar: 'You are following {name}',
  stop: 'Stop',
  followedByOne: '{name} is following you',
  followedByMany: '{n} people are following you',
  chatLabel: 'Message to your cursor',
  chatPlaceholder: 'Write a message',
  pingLabel: 'Center the view on {name}’s ping',
  pingOffscreen: '{name}’s ping',
}

const MPRESENCE_TEXTS_BY: Record<MastokLocale, MPresenceTexts> = { fr: MPRESENCE_TEXTS_FR, en: MPRESENCE_TEXTS_EN }

export const ROLE_TEXT: Record<PresenceRole, keyof MPresenceTexts> = {
  full: 'roleFull',
  comment: 'roleComment',
  observer: 'roleObserver',
}
export const ROLES: readonly PresenceRole[] = ['full', 'comment', 'observer']

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MPresenceTexts>>> = Symbol('mastok.presence.texts')

/** Sets the texts of every presence component below the calling component (merged over the ones provided above it). */
export function provideMPresenceTexts(texts: MaybeRefOrGetter<Partial<MPresenceTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMPresenceTexts(own: () => Partial<MPresenceTexts> | undefined): ComputedRef<MPresenceTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MPRESENCE_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}

/** Replaces `{key}` placeholders. */
export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m))
