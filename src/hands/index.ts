/*
 * mastok/hands — the display part of the hand tracking of gesture-os (`gesture-os/hands`): the status pill, the camera
 * preview, the viewfinder and the HUD. Kept out of the main entry so an app that only uses MFloat does not pull it.
 */
export { default as MHandsChip } from './MHandsChip.vue'
export { default as MHandsPreview } from './MHandsPreview.vue'
export { default as MHandsAim } from './MHandsAim.vue'
export { default as MHandsHud } from './MHandsHud.vue'
export { aimName } from './aim-name'
export { provideMHandsTexts, DEFAULT_HANDS_TEXTS as MHANDS_DEFAULT_TEXTS, MHANDS_TEXTS_FR, MHANDS_TEXTS_EN } from './texts'
export type { MHandsTexts } from './texts'
export type { HandsLike, SourceLike, PointerLike, HandsNotice, HoldsOffGesture } from './types'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
