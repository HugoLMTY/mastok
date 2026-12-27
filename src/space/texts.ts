import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text MSpacePage and MSpaceDrawer show or read out. `{name}` is replaced by the window's (or the application's) name,
 * `{n}` by a number of windows.
 * The language is the one chosen with `createMastok` / `provideMastokLocale`, else the browser's; override app-wide with `provideMSpaceTexts` or per component with `texts`.
 */
export interface MSpaceTexts {
  /** `aria-label` of the button that maximises a window. */
  maximize: string
  /** `aria-label` of the same button while the window is maximised. */
  restore: string
  /** `aria-label` of a window's close button (and of a drawer card's). */
  close: string
  /** The chip of a window that is not animated. */
  paused: string
  /** The name of the `windows` control, of the list of windows and of the drawer. */
  windows: string
  /** The count shown by the `windows` control, `{n}` windows (plural). */
  windowsCount: string
  /** Same, for exactly one window. */
  windowCount: string
  /** The sentence shown when the page has no window. */
  empty: string
  /** `aria-label` of the `layout` control. */
  layout: string
  /** The segment that gives back the automatic layout. */
  auto: string
  /** The segment that keeps the layout of the screen as its own. */
  own: string
  /** The name of the `add` control and of the drawer's last card. */
  add: string
  /** `aria-label` of the list of applications. */
  apps: string
  /** `aria-label` of the button that goes back from the list of applications to the windows (drawer). */
  back: string
  /** `aria-label` of the drawer's handle. */
  handle: string
  /** `aria-label` of a window's button in the list and of a drawer card: brings the window forward. */
  show: string
  /** `aria-label` of the veil behind the drawer or a list (a press on it closes). */
  dismiss: string
  /** `aria-label` of the corner grip drawn on a touch screen. The grip is a drawing (`inert`), so screen readers do not reach it. */
  resize: string
  /** `aria-label` of the button that puts a zone taken out of its window back in it; `{name}` is the window's name. */
  zoneHome: string
  /** `aria-label` of the label of a window another screen is holding; `{name}` is the name of the one who holds it. */
  heldBy: string
  /** `aria-label` of the button of a window's bar that sends it to another screen, and of the list it opens. */
  send: string
  /** `aria-label` of a screen in that list; `{name}` is the screen's name. */
  sendTo: string
  /** The notice when a screen did not take a window; `{name}` is the screen's name. */
  sendFailed: string
}

export const MSPACE_DEFAULT_TEXTS: MSpaceTexts = {
  maximize: 'Agrandir {name}',
  restore: 'Rétablir {name}',
  close: 'Fermer {name}',
  paused: 'En pause',
  windows: 'Fenêtres',
  windowsCount: '{n} fenêtres',
  windowCount: '{n} fenêtre',
  empty: 'Aucune fenêtre',
  layout: 'Disposition',
  auto: 'Auto',
  own: 'Perso',
  add: 'Ajouter une application',
  apps: 'Applications',
  back: 'Retour aux fenêtres',
  handle: 'Fenêtres ouvertes',
  show: 'Afficher {name}',
  dismiss: 'Fermer',
  resize: 'Redimensionner {name}',
  zoneHome: 'Remettre dans {name}',
  heldBy: 'Tenue par {name}',
  send: 'Envoyer vers…',
  sendTo: 'Envoyer vers {name}',
  sendFailed: '{name} n’a pas pu l’ouvrir',
}

/** The French table (the same as `MSPACE_DEFAULT_TEXTS`). */
export const MSPACE_TEXTS_FR: MSpaceTexts = MSPACE_DEFAULT_TEXTS

/** The English table. */
export const MSPACE_TEXTS_EN: MSpaceTexts = {
  maximize: 'Maximize {name}',
  restore: 'Restore {name}',
  close: 'Close {name}',
  paused: 'Paused',
  windows: 'Windows',
  windowsCount: '{n} windows',
  windowCount: '{n} window',
  empty: 'No windows',
  layout: 'Layout',
  auto: 'Auto',
  own: 'Custom',
  add: 'Add an app',
  apps: 'Apps',
  back: 'Back to the windows',
  handle: 'Open windows',
  show: 'Show {name}',
  dismiss: 'Close',
  resize: 'Resize {name}',
  zoneHome: 'Put back in {name}',
  heldBy: 'Held by {name}',
  send: 'Send to…',
  sendTo: 'Send to {name}',
  sendFailed: '{name} could not open it',
}

const MSPACE_TEXTS_BY: Record<MastokLocale, MSpaceTexts> = { fr: MSPACE_TEXTS_FR, en: MSPACE_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MSpaceTexts>>> = Symbol('mastok.mspace.texts')

/** Sets the texts of every MSpacePage and MSpaceDrawer below the calling component (merged over the ones provided above it). */
export function provideMSpaceTexts(texts: MaybeRefOrGetter<Partial<MSpaceTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a page or a drawer: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMSpaceTexts(own?: () => Partial<MSpaceTexts> | undefined): ComputedRef<MSpaceTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...MSPACE_TEXTS_BY[locale.value], ...(provided ? toValue(provided) : {}), ...(own?.() ?? {}) }))
}

/** `{name}` → the window's name, `{n}` → a number. */
export const fillSpaceText = (text: string, name?: string, n?: number): string =>
  text.replaceAll('{name}', name ?? '').replaceAll('{n}', n === undefined ? '' : String(n)).replace(/\s+/g, ' ').trim()

/** The count of windows: `windowCount` for one, `windowsCount` otherwise (and for none). */
export const countText = (t: MSpaceTexts, n: number): string => fillSpaceText(n === 1 ? t.windowCount : t.windowsCount, undefined, n)
