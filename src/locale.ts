import { computed, inject, provide, toValue, type App, type ComputedRef, type InjectionKey, type MaybeRefOrGetter, type Plugin } from 'vue'
import { densityKey, type MastokDensity } from './density'

export { provideMastokDensity, useMastokDensity, type MastokDensity } from './density'

/** The languages of the texts mastok ships. */
export type MastokLocale = 'fr' | 'en'

/** What can be asked for: a language, or `'auto'` for the browser's. */
export type MastokLocaleChoice = MastokLocale | 'auto'

export interface MastokOptions {
  /** The language of every text of the library (a ref or a getter changes it live). Default `'auto'`. */
  locale?: MaybeRefOrGetter<MastokLocaleChoice>
  /** `'compact'` draws the menus, bars and tiles at desktop sizes for a fine pointer (see `density.ts`). */
  density?: MaybeRefOrGetter<MastokDensity>
}

const localeKey: InjectionKey<MaybeRefOrGetter<MastokLocaleChoice>> = Symbol('mastok.locale')

/** The browser's language: `fr` when its first language starts with `fr`, else `en` (also without a `navigator`). */
export function browserLocale(): MastokLocale {
  if (typeof navigator === 'undefined') return 'en'
  const first = navigator.languages?.[0] ?? navigator.language
  return typeof first === 'string' && first.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

/** `'fr'` and `'en'` as they are, anything else (`'auto'`, undefined) → the browser's language. */
export function resolveLocale(choice: MastokLocaleChoice | undefined): MastokLocale {
  return choice === 'fr' || choice === 'en' ? choice : browserLocale()
}

/**
 * The Vue plugin that chooses the language of every text of the library:
 * `app.use(createMastok({ locale: 'en' }))`. It also chooses the density. Pass a ref or a getter to change either live.
 *
 * @param options The language and the density of the whole application.
 */
export function createMastok(options: MastokOptions = {}): Plugin {
  return {
    install(app: App) {
      app.provide(localeKey, options.locale ?? 'auto')
      if (options.density !== undefined) app.provide(densityKey, options.density)
    },
  }
}

/** Chooses the language of the library below the calling component (over the one of `createMastok`). */
export function provideMastokLocale(locale: MaybeRefOrGetter<MastokLocaleChoice>): void {
  provide(localeKey, locale)
}

/** The language in force: the one provided above, else the browser's. Reactive. */
export function useMastokLocale(): ComputedRef<MastokLocale> {
  const chosen = inject(localeKey, null)
  return computed(() => resolveLocale(chosen === null ? undefined : toValue(chosen)))
}
