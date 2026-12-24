import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text MHomeOverview and the card of an opened tile show or read out. `{name}` is replaced by the page's name, `{n}` by its rank (from 1).
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with
 * `provideMHomeTexts` or per view with `texts`.
 */
export interface MHomeTexts {
  /** `aria-label` of the view. */
  label: string
  /** `aria-label` of a card's button (it goes to the page). */
  go: string
  /** The card that adds a page. */
  add: string
  /** `aria-label` of the button that edits a page's name. */
  rename: string
  /** `aria-label` of the field that holds the name being edited. */
  nameField: string
  /** `aria-label` of the handle that puts a page in order (drag it to another place). */
  reorder: string
  /** `aria-label` of the button that deletes a page. */
  remove: string
  /** The question asked before a page that has tiles is deleted. */
  confirm: string
  /** The button that deletes it. */
  confirmYes: string
  /** The button that keeps it. */
  confirmNo: string
  /** The button that leaves the view. */
  done: string
  /** The name of a page that has none. */
  pageName: string
  /** `aria-label` of the switch of a page that is shown (switching it off hides the page). */
  visible: string
  /** `aria-label` of the card of an opened tile; `{name}` is the tile's name. */
  flip: string
  /** `aria-label` of the button that closes that card. */
  flipClose: string
  /** `aria-label` of the button that starts editing the tiles of the page. */
  edit: string
  /** The button of the editing bar that shows what can be added. */
  addTile: string
  /** `aria-label` of the list of what can be added. */
  tray: string
  /** Said in that list when everything is already on the page. */
  trayEmpty: string
  /** Said when the page has no room left for what was chosen. */
  full: string
  /** The button of the editing bar that opens the overview of the pages (`editPages`). */
  pages: string
  /** `aria-label` of a tile's handles while editing; `{name}` is the tile's name. */
  moveTile: string
  resizeTile: string
  removeTile: string
  /** `aria-label` of the settings button of a tile while editing (`tileOptions`). */
  optionsTile: string
}

export const MHOME_DEFAULT_TEXTS: MHomeTexts = {
  label: 'Toutes les pages',
  go: 'Aller à {name}',
  add: 'Nouvelle page',
  rename: 'Renommer {name}',
  nameField: 'Nom de la page',
  reorder: 'Déplacer la page {name}',
  remove: 'Supprimer {name}',
  confirm: 'Supprimer cette page et ses tuiles ?',
  confirmYes: 'Supprimer',
  confirmNo: 'Annuler',
  done: 'Terminé',
  pageName: 'Page {n}',
  visible: 'Afficher {name}',
  flip: 'Détails de {name}',
  flipClose: 'Fermer',
  edit: 'Modifier la page',
  addTile: 'Ajouter',
  tray: 'Éléments à ajouter',
  trayEmpty: 'Tout est déjà sur la page',
  full: 'Plus de place sur cette page',
  pages: 'Pages',
  moveTile: 'Déplacer {name}',
  resizeTile: 'Redimensionner {name}',
  removeTile: 'Retirer {name}',
  optionsTile: 'Réglages de {name}',
}

/** The French table (the same as `MHOME_DEFAULT_TEXTS`). */
export const MHOME_TEXTS_FR: MHomeTexts = MHOME_DEFAULT_TEXTS

/** The English table. */
export const MHOME_TEXTS_EN: MHomeTexts = {
  label: 'All pages',
  go: 'Go to {name}',
  add: 'New page',
  rename: 'Rename {name}',
  nameField: 'Page name',
  reorder: 'Move page {name}',
  remove: 'Delete {name}',
  confirm: 'Delete this page and its tiles?',
  confirmYes: 'Delete',
  confirmNo: 'Cancel',
  done: 'Done',
  pageName: 'Page {n}',
  visible: 'Show {name}',
  flip: 'Details of {name}',
  flipClose: 'Close',
  edit: 'Edit the page',
  addTile: 'Add',
  tray: 'What can be added',
  trayEmpty: 'Everything is already on the page',
  full: 'No room left on this page',
  pages: 'Pages',
  moveTile: 'Move {name}',
  resizeTile: 'Resize {name}',
  removeTile: 'Remove {name}',
  optionsTile: 'Settings of {name}',
}

const MHOME_TEXTS_BY: Record<MastokLocale, MHomeTexts> = { fr: MHOME_TEXTS_FR, en: MHOME_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MHomeTexts>>> = Symbol('mastok.mhome.texts')

/** Sets the texts of every MHomeOverview below the calling component (merged over the ones provided above it). */
export function provideMHomeTexts(texts: MaybeRefOrGetter<Partial<MHomeTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a view: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMHomeTexts(own?: () => Partial<MHomeTexts> | undefined): ComputedRef<MHomeTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...MHOME_TEXTS_BY[locale.value], ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{name}` → the page's name, `{n}` → its rank. */
export const fillHomeText = (text: string, name: string, n?: number): string =>
  text.replaceAll('{name}', name).replaceAll('{n}', n === undefined ? '' : String(n)).replace(/\s+/g, ' ').trim()
