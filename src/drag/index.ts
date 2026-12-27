// mastok/drag: the Vue layer of gesture-os/drag (drag and drop of sources onto targets: libraries, trees, boards).
// A separate entry so an app without drag and drop never loads it.
export { default as MDrag } from './MDrag.vue'
export { default as MFlipGroup } from './MFlipGroup.vue'
export { default as MMoveSheet } from './MMoveSheet.vue'
export { vDragSource, vDropTarget, dragPayload, hasDragPayload, setDragPayload } from './payload'
export { useDrag, mdragKey } from './context'
export type { MDragState, MDragContext } from './context'
export type { MDragEvent, MDragHoldEvent, MoveDestination } from './types'
export { provideMDragTexts, useMDragTexts, MDRAG_DEFAULT_TEXTS, MDRAG_TEXTS_FR, MDRAG_TEXTS_EN } from './texts'
export type { MDragTexts } from './texts'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
