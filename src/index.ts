export { default as MFloat } from './MFloat.vue'
export { default as MResizeHandle } from './MResizeHandle.vue'
export { cornerArcPath, cornerArcPoints, cornerExponent, type CornerArcOptions } from './corner-arc'
export { vFloatObstacle, useFloatObstacle, markFloatObstacle } from './obstacle'
export type { MFloatObstacleOptions, MFloatObstacleValue } from './obstacle'
export { vFloatOpener, useFloatOpener, markFloatOpener } from './opener'
export type { MFloatOpenerValue } from './opener'
export { provideMFloatTexts, DEFAULT_TEXTS as MFLOAT_DEFAULT_TEXTS, MFLOAT_TEXTS_FR, MFLOAT_TEXTS_EN } from './texts'
export type { MFloatTexts } from './texts'
export type {
  MFloatAnchor,
  MFloatColor,
  MFloatDefaultPosition,
  MFloatHeightMode,
  MFloatResize,
  MFloatSize,
} from './types'
export { NO_DRAG } from './types'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from './locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from './locale'
export { provideMastokDensity, useMastokDensity } from './locale'
export type { MastokDensity } from './locale'
