export type MFloatSize = 'sm' | 'md' | 'lg'
export type MFloatColor = 'success' | 'warning' | 'danger'
export type MFloatAnchor = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** Where a window sits until it is moved: (x, y) px from the `anchor` corner of its host. */
export interface MFloatDefaultPosition {
  anchor: MFloatAnchor
  x: number
  y: number
}

export type MFloatResize = 'none' | 'x' | 'xy'
export type MFloatHeightMode = 'fixed' | 'max'

/** `data-*` attribute of gesture-os/panels: a press on it never starts a drag. Bound with `v-bind` (typed loosely so a
 *  consumer that type-checks with `strictTemplates` is not rejected for a `data-` attribute). */
export const NO_DRAG: Record<string, string> = { 'data-gos-no-drag': '' }
