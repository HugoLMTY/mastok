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
  /** The pin button of a menu row: its tooltip when the item is in no zone, and when it is pinned. */
  pin: string
  unpin: string
  /** Its `aria-label`; `{title}` is the item's label. */
  pinLabel: string
  /** Separators and spacers: their names, `MLayoutMark`, and the row of `MLayoutArrangements`. */
  markSeparator: string
  markSpacer: string
  addSeparator: string
  addSpacer: string
  addMarks: string
  markRemove: string
  /** `aria-label` of MLayoutArrangements, of its tabs and of the button that opens its panel. */
  arrangements: string
  /** The field that saves the screen under a new name, and its button. */
  arrangementName: string
  arrangementSave: string
  /** The name given when the field is left empty; `{n}` is a number. */
  arrangementDefaultName: string
  /** `{title}` is the arrangement's name in the next four. */
  arrangementRename: string
  arrangementUpdate: string
  arrangementRemove: string
  arrangementRemoved: string
  undo: string
  /** Said of the active arrangement when the screen no longer matches it. */
  arrangementChanged: string
  /** The row that brings back the screen as it was before an arrangement was chosen. */
  arrangementDraft: string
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
  pin: 'Épingler',
  unpin: 'Retirer l\'épingle',
  pinLabel: 'Épingler {title}',
  markSeparator: 'Séparateur',
  markSpacer: 'Espace',
  addSeparator: 'Ajouter un séparateur',
  addSpacer: 'Ajouter un espace',
  addMarks: 'Ajouter',
  markRemove: 'Retirer',
  arrangements: 'Dispositions',
  arrangementName: 'Nom de la disposition',
  arrangementSave: 'Enregistrer',
  arrangementDefaultName: 'Disposition {n}',
  arrangementRename: 'Renommer {title}',
  arrangementUpdate: 'Mettre à jour {title} avec l\'écran',
  arrangementRemove: 'Supprimer {title}',
  arrangementRemoved: '« {title} » supprimée',
  undo: 'Annuler',
  arrangementChanged: 'modifiée',
  arrangementDraft: 'Disposition non enregistrée',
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
  pin: 'Pin',
  unpin: 'Unpin',
  pinLabel: 'Pin {title}',
  markSeparator: 'Separator',
  markSpacer: 'Space',
  addSeparator: 'Add a separator',
  addSpacer: 'Add a space',
  addMarks: 'Add',
  markRemove: 'Remove',
  arrangements: 'Arrangements',
  arrangementName: 'Arrangement name',
  arrangementSave: 'Save',
  arrangementDefaultName: 'Arrangement {n}',
  arrangementRename: 'Rename {title}',
  arrangementUpdate: 'Update {title} with the screen',
  arrangementRemove: 'Remove {title}',
  arrangementRemoved: 'Removed “{title}”',
  undo: 'Undo',
  arrangementChanged: 'changed',
  arrangementDraft: 'Unsaved arrangement',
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

/** `{zone}`, `{title}` and `{n}` → their values. */
export const fillLayoutText = (text: string, values: { zone?: string; title?: string; n?: number }): string =>
  text.replaceAll('{zone}', values.zone ?? '').replaceAll('{title}', values.title ?? '').replaceAll('{n}', String(values.n ?? '')).replace(/\s+/g, ' ').trim()
