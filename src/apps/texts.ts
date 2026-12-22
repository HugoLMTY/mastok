import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text MAppSwitcher and MAppIcon show or read out. `{name}` is replaced by the application's name.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with `provideMAppsTexts` or per component with `texts`.
 */
export interface MAppsTexts {
  /** `aria-label` of the switcher (a dialog). */
  label: string
  /** `aria-label` of a card's button and of an icon's button. */
  open: string
  /** `aria-label` of a card's close button. */
  close: string
  /** The sentence shown when no application is running. */
  empty: string
  /** `aria-label` of the veil (a click on it closes the switcher). */
  dismiss: string
}

export const MAPPS_DEFAULT_TEXTS: MAppsTexts = {
  label: 'Applications ouvertes',
  open: 'Ouvrir {name}',
  close: 'Fermer {name}',
  empty: 'Aucune application ouverte',
  dismiss: 'Fermer le sélecteur',
}

/** The French table (the same as `MAPPS_DEFAULT_TEXTS`). */
export const MAPPS_TEXTS_FR: MAppsTexts = MAPPS_DEFAULT_TEXTS

/** The English table. */
export const MAPPS_TEXTS_EN: MAppsTexts = {
  label: 'Open apps',
  open: 'Open {name}',
  close: 'Close {name}',
  empty: 'No open apps',
  dismiss: 'Close the switcher',
}

const MAPPS_TEXTS_BY: Record<MastokLocale, MAppsTexts> = { fr: MAPPS_TEXTS_FR, en: MAPPS_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MAppsTexts>>> = Symbol('mastok.mapps.texts')

/** Sets the texts of every MAppSwitcher and MAppIcon below the calling component (merged over the ones provided above it). */
export function provideMAppsTexts(texts: MaybeRefOrGetter<Partial<MAppsTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMAppsTexts(own?: () => Partial<MAppsTexts> | undefined): ComputedRef<MAppsTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MAPPS_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{name}` → the application's name. */
export const fillAppsText = (text: string, name: string): string => text.replaceAll('{name}', name).replace(/\s+/g, ' ').trim()
