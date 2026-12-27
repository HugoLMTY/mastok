import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text MLayout shows or reads out. `{zone}` is replaced by the zone's label, `{title}` by a window's title.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with `provideMLayoutTexts` or per layout with `texts`.
 */
export interface MLayoutTexts {
  collapse: string
  expand: string
  collapseLabel: string
  expandLabel: string
  /** Appended to the label of an item whose setting is not the default (the dot). */
  modified: string
  closeSheet: string
  closeSheetLabel: string
  /** `aria-label` of the sheet's grab bar. */
  sheetHandle: string
  /** `aria-label` and tooltip of the sheet's grab bar when the sheet has stops (it is then a slider). */
  sheetResize: string
  /** `aria-valuetext` of the grab bar slider at a `"header"` stop and at a `"content"` stop. */
  sheetHeader: string
  sheetContent: string
  /** The tooltip of the handle that takes a zone (`place` key) out of its window. */
  detach: string
  /** Its `aria-label`; `{zone}` is the zone's label. */
  detachLabel: string
  /** Last-resort label of a zone with none. */
  zone: string
  /** `aria-label` of a context menu with no title. */
  contextMenu: string
  /** `aria-label` of a menu bar whose zone has no label. */
  menuBar: string
}

export const LAYOUT_DEFAULT_TEXTS: MLayoutTexts = {
  collapse: 'Replier',
  expand: 'Déplier',
  collapseLabel: 'Replier {zone}',
  expandLabel: 'Déplier {zone}',
  modified: 'modifié',
  closeSheet: 'Fermer',
  closeSheetLabel: 'Fermer {title}',
  sheetHandle: 'Tirer vers le bas pour fermer',
  sheetResize: 'Ajuster la hauteur',
  sheetHeader: 'Titre seul',
  sheetContent: 'Taille du contenu',
  detach: 'Sortir de la fenêtre',
  detachLabel: 'Sortir {zone} de la fenêtre',
  zone: 'le menu',
  contextMenu: 'Menu contextuel',
  menuBar: 'Barre de menus',
}

/** The French table (the same as `LAYOUT_DEFAULT_TEXTS`). */
export const MLAYOUT_TEXTS_FR: MLayoutTexts = LAYOUT_DEFAULT_TEXTS

/** The English table. */
export const MLAYOUT_TEXTS_EN: MLayoutTexts = {
  collapse: 'Collapse',
  expand: 'Expand',
  collapseLabel: 'Collapse {zone}',
  expandLabel: 'Expand {zone}',
  modified: 'modified',
  closeSheet: 'Close',
  closeSheetLabel: 'Close {title}',
  sheetHandle: 'Drag down to close',
  sheetResize: 'Adjust height',
  sheetHeader: 'Title only',
  sheetContent: 'Content size',
  detach: 'Take out of the window',
  detachLabel: 'Take {zone} out of the window',
  zone: 'the menu',
  contextMenu: 'Context menu',
  menuBar: 'Menu bar',
}

const MLAYOUT_TEXTS_BY: Record<MastokLocale, MLayoutTexts> = { fr: MLAYOUT_TEXTS_FR, en: MLAYOUT_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MLayoutTexts>>> = Symbol('mastok.mlayout.texts')

/** Sets the texts of every MLayout below the calling component (merged over the ones provided above it). */
export function provideMLayoutTexts(texts: MaybeRefOrGetter<Partial<MLayoutTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a layout: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMLayoutTexts(own?: () => Partial<MLayoutTexts> | undefined): ComputedRef<MLayoutTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MLAYOUT_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{zone}` and `{title}` → their values. */
export const fillLayoutText = (text: string, values: { zone?: string; title?: string }): string =>
  text.replaceAll('{zone}', values.zone ?? '').replaceAll('{title}', values.title ?? '').replace(/\s+/g, ' ').trim()
