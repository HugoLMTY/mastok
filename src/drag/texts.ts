import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text `MMoveSheet` shows or reads out. `{item}` is the name of what moves, `{to}` the label of a destination.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`; override app-wide with `provideMDragTexts` or per sheet with `texts`.
 */
export interface MDragTexts {
  /** Title and `aria-label` of the sheet. */
  title: string
  /** Title when the item has a name (`{item}`). */
  titleItem: string
  /** Label of the close button. */
  close: string
  /** `aria-label` of the list of destinations. */
  destinations: string
  /** Read out (and written in a hint) for a destination that does not take the item. */
  refused: string
  /** Appended to the destination where the item already is. */
  here: string
  /** Live announcement after a move. */
  moved: string
  /** The same when the item has a name. */
  movedItem: string
  /** Live announcement when a refused destination is chosen. */
  notAccepted: string
  /** Live announcement when the sheet has no destination at all. */
  empty: string
}

export const MDRAG_DEFAULT_TEXTS: MDragTexts = {
  title: 'Déplacer vers…',
  titleItem: 'Déplacer {item} vers…',
  close: 'Fermer',
  destinations: 'Destinations',
  refused: 'indisponible',
  here: 'ici',
  moved: 'Déplacé vers {to}',
  movedItem: '{item} déplacé vers {to}',
  notAccepted: '{to} ne peut pas recevoir cet élément',
  empty: 'Aucune destination',
}

/** The French table (the same as `MDRAG_DEFAULT_TEXTS`). */
export const MDRAG_TEXTS_FR: MDragTexts = MDRAG_DEFAULT_TEXTS

/** The English table. */
export const MDRAG_TEXTS_EN: MDragTexts = {
  title: 'Move to…',
  titleItem: 'Move {item} to…',
  close: 'Close',
  destinations: 'Destinations',
  refused: 'unavailable',
  here: 'here',
  moved: 'Moved to {to}',
  movedItem: '{item} moved to {to}',
  notAccepted: '{to} cannot take this item',
  empty: 'No destination',
}

const BY: Record<MastokLocale, MDragTexts> = { fr: MDRAG_TEXTS_FR, en: MDRAG_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MDragTexts>>> = Symbol('mastok.mdrag.texts')

/** Sets the texts of every `MMoveSheet` below the calling component (merged over the ones provided above it). */
export function provideMDragTexts(texts: MaybeRefOrGetter<Partial<MDragTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a sheet: the language's, then the provided ones, then its own `texts` prop. */
export function useMDragTexts(own?: () => Partial<MDragTexts> | undefined): ComputedRef<MDragTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...BY[locale.value], ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{item}` and `{to}` → their values. */
export const fillDragText = (text: string, values: { item?: string; to?: string }): string =>
  text.replaceAll('{item}', values.item ?? '').replaceAll('{to}', values.to ?? '').replace(/\s+/g, ' ').trim()
