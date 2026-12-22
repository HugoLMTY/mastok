// mastok/pages: the renderers of gesture-os/pages. A separate entry so an app without pages never loads it.
export { default as MPages } from './MPages.vue'
export { default as MPagesNav } from './MPagesNav.vue'
export { provideMPagesTexts, useMPagesTexts, MPAGES_DEFAULT_TEXTS, MPAGES_TEXTS_FR, MPAGES_TEXTS_EN } from './texts'
export type { MPagesTexts } from './texts'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
