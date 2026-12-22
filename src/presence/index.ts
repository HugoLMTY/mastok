/*
 * mastok/presence — what people see of each other on a shared view (`gesture-os/presence`): named cursors, the avatars of
 * the participants with their menu (follow, roles), the follow banner, and the composables behind them. Kept out of the main
 * entry. It reads plain objects (`PresenceLike`), so it needs no import from gesture-os.
 */
export { default as MPresence } from './MPresence.vue'
export { default as MPresenceCursors } from './MPresenceCursors.vue'
export { default as MPresenceAvatars } from './MPresenceAvatars.vue'
export { default as MCursorChat } from './MCursorChat.vue'
export { default as MPresencePings } from './MPresencePings.vue'
export { default as MPresenceFollowBar } from './MPresenceFollowBar.vue'
export { usePresence, usePresencePointer } from './use'
export type { UsePresence, PresencePointerOptions } from './use'
export { readableInk, initials } from './color'
export { participantLabel } from './label'
export { spaceMatches, isSubSpace } from './space'
export { provideMPresenceTexts, DEFAULT_PRESENCE_TEXTS as MPRESENCE_DEFAULT_TEXTS, MPRESENCE_TEXTS_FR, MPRESENCE_TEXTS_EN } from './texts'
export type { MPresenceTexts } from './texts'
export type { PresenceLike, ParticipantLike, CursorLike, CursorEventLike, CursorBox, CursorMap, CursorSpot, PresenceRole, ChatMessageLike, CursorChatLike, PingPointLike, PingLike, PingsLike, PlaceLike, PlacesLike, PlaceCanvasLike } from './types'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
