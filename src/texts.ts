import { computed, inject, provide, type ComputedRef, type InjectionKey, type MaybeRefOrGetter, toValue } from 'vue'
import { useMastokLocale, type MastokLocale } from './locale'

/**
 * Every text MFloat shows or reads out. `{title}` is replaced by the window's title.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with `provideMFloatTexts` or per window with `texts`.
 */
export interface MFloatTexts {
  collapse: string
  expand: string
  collapseLabel: string
  expandLabel: string
  opacity: string
  opacityLabel: string
  lock: string
  locked: string
  lockLabel: string
  close: string
  closeLabel: string
  reset: string
  resetLabel: string
  resize: string
  resizeLabel: string
}

export const DEFAULT_TEXTS: MFloatTexts = {
  collapse: 'Replier',
  expand: 'Déplier',
  collapseLabel: 'Replier {title}',
  expandLabel: 'Déplier {title}',
  opacity: 'Opacité',
  opacityLabel: 'Opacité de {title}',
  lock: 'Verrouiller la position et la taille',
  locked: 'Position et taille verrouillées',
  lockLabel: 'Verrouiller la position et la taille de {title}',
  close: 'Fermer',
  closeLabel: 'Fermer {title}',
  reset: 'Remettre à sa place',
  resetLabel: 'Remettre {title} à sa place',
  resize: "Redimensionner · double-clic : taille d'origine",
  resizeLabel: "Redimensionner {title} (double-clic : taille d'origine)",
}

/** The French table (the same as `DEFAULT_TEXTS`). */
export const MFLOAT_TEXTS_FR: MFloatTexts = DEFAULT_TEXTS

/** The English table. */
export const MFLOAT_TEXTS_EN: MFloatTexts = {
  collapse: 'Collapse',
  expand: 'Expand',
  collapseLabel: 'Collapse {title}',
  expandLabel: 'Expand {title}',
  opacity: 'Opacity',
  opacityLabel: 'Opacity of {title}',
  lock: 'Lock position and size',
  locked: 'Position and size locked',
  lockLabel: 'Lock the position and size of {title}',
  close: 'Close',
  closeLabel: 'Close {title}',
  reset: 'Put back in place',
  resetLabel: 'Put {title} back in place',
  resize: 'Resize · double-click: original size',
  resizeLabel: 'Resize {title} (double-click: original size)',
}

const MFLOAT_TEXTS_BY: Record<MastokLocale, MFloatTexts> = { fr: MFLOAT_TEXTS_FR, en: MFLOAT_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MFloatTexts>>> = Symbol('mastok.mfloat.texts')

/** Sets the texts of every MFloat below the calling component (merged over the ones provided above it). */
export function provideMFloatTexts(texts: MaybeRefOrGetter<Partial<MFloatTexts>>): void {
  const parent = inject(textsKey, null)
  provide(
    textsKey,
    () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }),
  )
}

/** The texts of a window: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMFloatTexts(own: () => Partial<MFloatTexts> | undefined): ComputedRef<MFloatTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MFLOAT_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}

/** `{title}` → the title. */
export const fillText = (text: string, title: string): string => text.replaceAll('{title}', title)
