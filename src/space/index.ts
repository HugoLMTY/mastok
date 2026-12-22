// mastok/space: the renderers of gesture-os/space (a free page of windows). A separate entry so an app without a free page never loads it.
export { default as MSpacePage } from './MSpacePage.vue'
export { default as MSpaceDrawer } from './MSpaceDrawer.vue'
export { provideSpace, useSpace } from './state'
export { useSpaceLive } from './live'
export type { UseSpaceLive, UseSpaceLiveOptions } from './live'
export { useSpaceSend } from './send'
export type { UseSpaceSend, UseSpaceSendOptions, SpaceSendHandoffLike, SpaceSendSpatialLike } from './send'
export {
  provideMSpaceTexts,
  useMSpaceTexts,
  MSPACE_DEFAULT_TEXTS,
  MSPACE_TEXTS_FR,
  MSPACE_TEXTS_EN,
} from './texts'
export type { MSpaceTexts } from './texts'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
