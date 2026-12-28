import { shallowRef, watch, type InjectionKey, type Ref, type Slot, type Slots } from 'vue'
import type { EntryView, ItemView, MenuView, ZoneView } from 'gesture-os/layout'
import type { UseLayoutPlace } from 'gesture-os/layout/vue'

/** The slots of the MLayout that renders: renderers read them here instead of passing them down level by level. */
export const layoutSlotsKey: InjectionKey<Slots> = Symbol('mastok.mlayout.slots')

/** The `#row-end` slot of MContextMenu and the menu it is open on: rows read them here (accordions nest rows deeply). */
export const menuRowEndKey: InjectionKey<{ slot: () => Slot | undefined; menu: () => MenuView | null; pin: () => LayoutPinZone | undefined }> = Symbol('mastok.mcontextmenu.row-end')

/** Where the pin of a menu row puts its item: the first zone that can take it (`true`), a zone, or the app's choice. */
export type LayoutPinZone = boolean | string | ((item: ItemView) => string | null)

/** Extra props of the floating windows (`MFloat`), for every window and per panel id. */
export interface MLayoutPanelOptions {
  defaults?: Record<string, unknown>
  byId?: Record<string, Record<string, unknown>>
}
export const panelOptionsKey: InjectionKey<() => MLayoutPanelOptions> = Symbol('mastok.mlayout.panels')

/** How the item of a launcher whose window is shown is drawn: `fill` (a solid fill of its colour) or `glass` (glass, a dot of its colour). */
export type LauncherActiveLook = 'fill' | 'glass'
export const launcherActiveKey: InjectionKey<() => LauncherActiveLook> = Symbol('mastok.mlayout.launcher-active')

/**
 * The last non-empty list of entries of a zone. A zone that goes away (a mode hides it, a `show` fails) has no entries,
 * and drawing none while its block closes would empty it before its room has closed, then show it empty when it comes
 * back; this keeps the last content for the closing and for the opening.
 */
export function useRetainedEntries(entries: () => readonly EntryView[]): Readonly<Ref<readonly EntryView[]>> {
  const kept = shallowRef<readonly EntryView[]>(entries())
  watch(entries, (e) => { if (e.length > 0) kept.value = e })
  return kept
}

/** Every item of a list of entries, in order (groups flattened). */
export const itemsOfEntries = (entries: readonly EntryView[]): ItemView[] =>
  entries.flatMap((e) => (e.type === 'item' ? [e.item] : e.type === 'group' ? e.items : []))

/** A fingerprint of which items a zone shows, in which order: it changes with a mode, not with a state. */
export const entriesSignature = (entries: readonly EntryView[]): string =>
  entries.map((e) => (e.type === 'item' ? e.item.id : e.type === 'group' ? `[${e.items.map((i) => i.id).join(',')}]` : e.type === 'spacer' ? '~' : '|')).join(' ')

/**
 * A key per entry. A mark is named after its kind and the item that follows it, not after `at`: its index changes when
 * something is put before it, and a mark drawn anew would open its room a second time.
 */
export function entryKeys(entries: readonly EntryView[]): string[] {
  const seen = new Map<string, number>()
  const keys: string[] = new Array<string>(entries.length)
  let following = 'end'
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!
    let key: string
    if (e.type === 'item') key = following = e.item.id
    else if (e.type === 'group') { following = e.items[0]?.id ?? String(i); key = `g${following}` }
    else {
      const base = `${e.type}>${following}`
      const n = seen.get(base) ?? 0
      seen.set(base, n + 1)
      key = n === 0 ? base : `${base}>${n}`
    }
    keys[i] = key
  }
  return keys
}

export const isMac = (): boolean => {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform ?? nav.platform ?? nav.userAgent ?? '')
}

const KEY_GLYPHS: Record<string, string> = { Shift: '⇧', Alt: '⌥', Space: 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }

/** `Mod+Shift+Z` → `⌘⇧Z` on a Mac, `Ctrl+Shift+Z` elsewhere. */
export function keyDisplay(key: string, mac = isMac()): string {
  const parts = key.split('+')
  const out = parts.map((p) => (p === 'Mod' ? (mac ? '⌘' : 'Ctrl') : mac ? (KEY_GLYPHS[p] ?? p) : p === 'Space' ? KEY_GLYPHS.Space : p))
  return mac ? out.join('') : out.join('+')
}

/** The value of `aria-keyshortcuts`: `Mod` is `Meta` on a Mac, `Control` elsewhere. */
export const keyAria = (key: string, mac = isMac()): string =>
  key.split('+').map((p) => (p === 'Mod' ? (mac ? 'Meta' : 'Control') : p === 'Space' ? 'Space' : p)).join('+')

/** The tooltip of an item: its `title` (which may already say its key), else its label, with the key. */
export function itemTitle(item: ItemView): string {
  if (item.title) return item.title
  return item.key ? `${item.label} (${keyDisplay(item.key)})` : item.label
}

/** How an anubis colour name fills an active item: the colour, and the ink on top of it. */
export interface Tint {
  fill: string
  ink: string
}
const TINTS: Record<string, Tint> = {
  primary: { fill: 'var(--primary)', ink: 'var(--primary-foreground)' },
  danger: { fill: 'var(--destructive)', ink: 'var(--destructive-foreground, var(--primary-foreground))' },
  destructive: { fill: 'var(--destructive)', ink: 'var(--destructive-foreground, var(--primary-foreground))' },
  success: { fill: 'var(--chart-2)', ink: 'var(--primary-foreground)' },
  warning: { fill: 'var(--chart-4)', ink: 'var(--primary-foreground)' },
}
export const PRIMARY_TINT: Tint = TINTS.primary!
/** Known names map to the tokens the apps use; any other name `x` is read as `--x` / `--x-foreground`. */
export function tintOf(color: string | null): Tint {
  if (!color) return PRIMARY_TINT
  const known = TINTS[color]
  if (known) return known
  if (!/^[a-z][a-z0-9-]*$/.test(color)) return PRIMARY_TINT
  return { fill: `var(--${color})`, ink: `var(--${color}-foreground, var(--primary-foreground))` }
}

/** Is this row (or entry) the break between two capsules? */
export const isBreak = (row: { place?: boolean; mark?: string; entry?: EntryView } | undefined): boolean =>
  !!row && (row.place ? row.mark === 'spacer' : row.entry?.type === 'spacer')

/** Where a drawn row stands in its capsule: the classes of its piece of glass. A break has none. */
export function capClasses(rows: readonly { place?: boolean; mark?: string; entry?: EntryView }[], i: number): Record<string, boolean> | null {
  if (isBreak(rows[i])) return null
  return { 'ml-cap': true, 'is-first': i === 0 || isBreak(rows[i - 1]), 'is-last': i === rows.length - 1 || isBreak(rows[i + 1]) }
}

export const sideAxis = (zone: ZoneView): 'x' | 'y' => (zone.side === 'left' || zone.side === 'right' ? 'x' : 'y')

/** What `MLayoutPlace` gives to the handle drawn inside a zone that may leave its window (none: the zone has no `place`). */
export interface ZonePlace {
  place: UseLayoutPlace
  zone: () => ZoneView
}
export const zonePlaceKey: InjectionKey<ZonePlace> = Symbol('mastok.mlayout.place')
