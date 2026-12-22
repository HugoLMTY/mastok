import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text MPagesNav shows or reads out. `{name}` is replaced by the page's name.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with `provideMPagesTexts` or per bar with `texts`.
 */
export interface MPagesTexts {
  /** `aria-label` of the bar. */
  label: string
  /** `aria-label` of a page's button. */
  go: string
  /** `aria-label` of a page's button when others are on it (`{n}` is how many, never me). */
  goPeople: string
  /** Same, for exactly one other person. */
  goPerson: string
}

export const MPAGES_DEFAULT_TEXTS: MPagesTexts = {
  label: 'Pages',
  go: 'Aller à {name}',
  goPeople: 'Aller à {name}, {n} personnes',
  goPerson: 'Aller à {name}, {n} personne',
}

/** The French table (the same as `MPAGES_DEFAULT_TEXTS`). */
export const MPAGES_TEXTS_FR: MPagesTexts = MPAGES_DEFAULT_TEXTS

/** The English table. */
export const MPAGES_TEXTS_EN: MPagesTexts = {
  label: 'Pages',
  go: 'Go to {name}',
  goPeople: 'Go to {name}, {n} people',
  goPerson: 'Go to {name}, {n} person',
}

const MPAGES_TEXTS_BY: Record<MastokLocale, MPagesTexts> = { fr: MPAGES_TEXTS_FR, en: MPAGES_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MPagesTexts>>> = Symbol('mastok.mpages.texts')

/** Sets the texts of every MPagesNav below the calling component (merged over the ones provided above it). */
export function provideMPagesTexts(texts: MaybeRefOrGetter<Partial<MPagesTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a bar: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMPagesTexts(own?: () => Partial<MPagesTexts> | undefined): ComputedRef<MPagesTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MPAGES_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{name}` → the page's name, `{n}` → the number of people on it. */
export const fillPagesText = (text: string, name: string, n?: number): string =>
  text.replaceAll('{name}', name).replaceAll('{n}', n === undefined ? '' : String(n)).replace(/\s+/g, ' ').trim()
