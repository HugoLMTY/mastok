/*
 * Letting the user arrange a layout: pick up an item (a tile, a menu row, a menu bar title) and drop it into a zone that
 * `accepts` items. The rules are gesture-os's (`layout.canPlace / addItem / moveItem / removeItem / zoneOf`) and the
 * press, the hold and the targets are its `createDrag`; Mastok adds what it draws: the dashed place, the ghost, the
 * `pin-off` badge and the drop index.
 *
 * One controller per layout, found by the layout itself: MLayout, MMenuBar and MContextMenu are placed side by side by
 * the app (the menu is teleported to the body), so no injection could reach all three.
 *
 * `createDrag` says when the drag starts and ends, not where the pointer is in between, so it is given a Gestures
 * instance whose handlers are watched (no pointer listener of our own).
 *
 * Hold against drag, for a finger or a pen: the layout's own `hold` is at 300 ms, the lift at 400 ms. A tile held and
 * released without moving is still the item's `hold` (the app's handler runs) and nothing is arranged; a tile held and
 * moved is dragged, and the item's own press is cancelled so it says nothing more.
 */
import { getCurrentScope, nextTick, onScopeDispose, shallowReactive, shallowRef, toRaw, toValue, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import { createGestures, DEFAULT_PRESS, type Gestures } from 'gesture-os'
import { createDrag, type Drag, type DragInfo } from 'gesture-os/drag'
import type { EntryView, ItemView, LayoutCore, ZoneView } from 'gesture-os/layout'
import { ICONS, type Shape } from '../icons'
import './arrange.css'

/** One change of the arrangement. `to: null` (and `index: -1`) is a removal. */
export interface LayoutMove {
  item: string
  from: string | null
  to: string | null
  index: number
}

export interface LayoutArrangeOptions {
  /** Which items can be picked up. `zone` is where it is picked up from, `null` for a menu row. Default: all that can be placed. */
  sources?: (item: ItemView, zone: ZoneView | null) => boolean
  /** Before Mastok changes the layout. `false`: the app did it itself, or refuses it; Mastok changes nothing. */
  place?: (move: LayoutMove) => boolean | void
  /** After Mastok changed the layout. */
  arranged?: (move: LayoutMove) => void
}

/** The drag in progress, as the renderers read it. */
export interface ArrangeDrag {
  item: ItemView
  /** The zone it was picked up from, `null` for a menu row. */
  from: string | null
  /** The pointer left the place where it was picked up (a finger that only holds has not). */
  moved: boolean
  /** The zones that can take it. */
  takes: ReadonlySet<string>
  /** Where it would land: `slot` counts the zone's entries without the item itself. */
  over: { zone: string; slot: number } | null
}

export interface LayoutArrange {
  readonly drag: Readonly<ShallowRef<ArrangeDrag | null>>
  /** True for the frame in which a drop is drawn: nothing animates its own way there (the ghost does). */
  readonly settling: Readonly<ShallowRef<boolean>>
  /** The attributes of an element that can be picked up (none when the item cannot be). `zone`: `null` for a menu row. */
  sourceAttrs(item: string, zone: string | null): Record<string, string>
  /** The attributes of the element that draws an accepting zone (none for another). */
  targetAttrs(zone: string): Record<string, string>
  /** Changes the layout through `place`, as a drop does. `false` when nothing changed. */
  apply(move: LayoutMove): boolean
  on(listener: (move: LayoutMove) => void): () => void
  cancel(): void
  stop(): void
}

const SETTLE_MS = 180
const PRESS = { ...DEFAULT_PRESS, tapPx: 5, holdDragPx: 0 }

const registry = shallowReactive(new WeakMap<object, LayoutArrange>())
/**
 * The arranging of a layout, `undefined` when it is off. Reactive.
 *
 * @param layout The layout asked about.
 */
export const arrangeOf = (layout: LayoutCore): LayoutArrange | undefined => registry.get(toRaw(layout))

/** May this item be put in a zone at all (the same rule as gesture-os's `canPlace`, minus the zone)? */
export function placeableItem(layout: LayoutCore, id: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(layout.spec.items, id)) return false
  const def = layout.spec.items[id] as { type?: string; inline?: boolean; input?: unknown; drag?: boolean }
  return def.type !== 'header' && def.type !== 'note' && !(def.type === 'menu' && def.inline === true) && def.input === undefined && def.drag !== true
}

const zoneView = (layout: LayoutCore, id: string | null): ZoneView | undefined =>
  id === null ? undefined : layout.view().zones.find((z) => z.id === id)
export const acceptsItems = (layout: LayoutCore, zone: string): boolean => layout.spec.zones[zone]?.accepts !== undefined

/** The entries of a zone without one item (a group emptied by it goes too). */
export function without(entries: readonly EntryView[], id: string): EntryView[] {
  const out: EntryView[] = []
  for (const e of entries) {
    if (e.type === 'item') { if (e.item.id !== id) out.push(e) }
    else if (e.type === 'group') {
      const items = e.items.filter((i) => i.id !== id)
      if (items.length > 0) out.push({ ...e, items })
    } else out.push(e)
  }
  return out
}

const holds = (e: EntryView, id: string): boolean => (e.type === 'item' ? e.item.id === id : e.type === 'group' && e.items.some((i) => i.id === id))

/** Where the entry of an item is among the others, -1 when the zone does not draw it. */
function slotOf(layout: LayoutCore, zone: string, id: string): number {
  return zoneView(layout, zone)?.entries.findIndex((e) => holds(e, id)) ?? -1
}

/**
 * `moveItem` / `addItem` count the zone's own list, which may hold entries the view leaves out (a `show` that fails). The
 * list cannot be read, so the index is raised until the item is drawn where it was pointed.
 */
function insert(layout: LayoutCore, item: string, zone: string, slot: number): number {
  let index = slot
  const done = layout.zoneOf(item) === null ? layout.addItem(item, zone, index) : layout.moveItem(item, zone, index)
  if (!done) return -1
  for (let at = slotOf(layout, zone, item); at !== -1 && at < slot && index < slot + 50; at = slotOf(layout, zone, item)) {
    if (!layout.moveItem(item, zone, ++index)) break
  }
  return index
}

type Box = { left: number; top: number; right: number; bottom: number }
/** The box of an entry as drawn in `target`, `null` for a separator or an entry that is not drawn. */
function boxOf(target: HTMLElement, entry: EntryView): Box | null {
  const ids = entry.type === 'item' ? [entry.item.id] : entry.type === 'group' ? entry.items.map((i) => i.id) : []
  let box: Box | null = null
  for (const el of target.querySelectorAll<HTMLElement>('[data-ml-item], [data-mla-item]')) {
    if (!ids.includes(el.dataset.mlItem ?? el.dataset.mlaItem ?? '')) continue
    const r = el.getBoundingClientRect()
    box = box === null
      ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      : { left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) }
  }
  return box
}

/**
 * The slot under the pointer: before the first entry whose middle is further along the zone. A dock reads left to right, a
 * rail top to bottom, a launcher by rows. Between the two neighbours of a separator, the half chooses the side.
 */
export function slotAt(target: HTMLElement, kind: string, entries: readonly EntryView[], x: number, y: number): number {
  const vertical = kind === 'rail'
  const boxes = entries.map((e) => boxOf(target, e))
  const before = (b: Box, e: EntryView): boolean => {
    const midX = (b.left + b.right) / 2
    const midY = (b.top + b.bottom) / 2
    if (kind !== 'launcher') return vertical ? y < midY : x < midX
    const inRow = e.type === 'group' || (e.type === 'item' && e.item.compact)
    return inRow ? y < b.top || (y <= b.bottom && x < midX) : y < midY
  }
  let slot = entries.length
  for (let i = 0; i < entries.length; i++) {
    const b = boxes[i]
    if (b && before(b, entries[i]!)) { slot = i; break }
  }
  if (slot > 0 && entries[slot - 1]?.type === 'separator') {
    const prev = boxes[slot - 2]
    const next = boxes[slot]
    if (!prev) return slot - 1
    const at = vertical ? y : x
    const end = vertical ? prev.bottom : prev.right
    if (!next || at < (end + (vertical ? next.top : next.left)) / 2) return slot - 1
  }
  return slot
}

const reducedMotion = (): boolean => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

function badge(): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg'
  const b = document.createElement('span')
  b.className = 'mla-ghost__badge'
  const svg = document.createElementNS(NS, 'svg')
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: '12', height: '12', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(k, v)
  for (const [tag, attrs] of ICONS['pin-off'] as Shape[]) {
    const el = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
    svg.appendChild(el)
  }
  b.appendChild(svg)
  return b
}

interface Ghost {
  el: HTMLElement
  /** Offset of the pointer inside the ghost. */
  dx: number
  dy: number
  /** Where it was picked up. */
  home: { left: number; top: number }
}

/** A tile's copy, or for a menu row a tile made of its icon (its name when it has none). */
function makeGhost(source: HTMLElement, item: ItemView, x: number, y: number): Ghost {
  const r = source.getBoundingClientRect()
  const el = document.createElement('div')
  el.className = 'mla-ghost'
  el.setAttribute('aria-hidden', 'true')
  el.setAttribute('data-gos-ghost', '')
  const density = source.closest('[data-m-density]')?.getAttribute('data-m-density')
  if (density) el.setAttribute('data-m-density', density)
  const row = source.hasAttribute('data-mcm-id')
  let width = r.width
  let height = r.height
  if (row) {
    width = density === 'compact' ? 44 : 56
    height = density === 'compact' ? 40 : 52
    const svg = item.icon === '' ? null : source.querySelector('.mcm-row__icon svg')
    if (svg) el.appendChild(svg.cloneNode(true))
    else {
      const name = document.createElement('span')
      name.className = 'mla-ghost__name'
      name.textContent = item.short ?? item.label
      el.appendChild(name)
    }
  } else {
    const copy = source.cloneNode(true) as HTMLElement
    for (const a of ['id', 'data-ml-item', 'data-ml-zone', 'data-mla-source', 'data-mla-item', 'data-gos-dragging', 'tabindex']) copy.removeAttribute(a)
    el.appendChild(copy)
  }
  el.style.width = `${width}px`
  el.style.height = `${height}px`
  el.appendChild(badge())
  const dx = row ? width / 2 : x - r.left
  const dy = row ? height / 2 : y - r.top
  document.body.appendChild(el)
  const ghost = { el, dx, dy, home: { left: r.left, top: r.top } }
  moveGhost(ghost, x, y)
  return ghost
}
function moveGhost(g: Ghost, x: number, y: number): void {
  g.el.style.transform = `translate(${x - g.dx}px, ${y - g.dy}px)`
}
/** Lets the ghost go: it glides to `to` and fades; at once with reduced motion. */
function releaseGhost(g: Ghost, to: { left: number; top: number } | null, done?: () => void): void {
  const end = (): void => { g.el.remove(); done?.() }
  g.el.classList.remove('is-out')
  if (reducedMotion() || !to) return end()
  g.el.classList.add('is-leaving')
  g.el.style.transform = `translate(${to.left}px, ${to.top}px)`
  setTimeout(end, SETTLE_MS)
}

/** The arranging itself. `useLayoutArrange` registers it; tests read it. */
export function createLayoutArrange(layout: LayoutCore, options: MaybeRefOrGetter<LayoutArrangeOptions> = {}): LayoutArrange {
  const uid = `mla${Math.random().toString(36).slice(2, 8)}`
  const drag = shallowRef<ArrangeDrag | null>(null)
  const settling = shallowRef(false)
  const listeners = new Set<(move: LayoutMove) => void>()
  const opts = (): LayoutArrangeOptions => toValue(options) ?? {}

  let ghost: Ghost | null = null
  let source: HTMLElement | null = null
  let pointer = { x: 0, y: 0, id: 1 }
  let moved = false
  let menuWasOpen = false
  let controller: Drag | null = null
  let real: Gestures | null = null
  const targetSelector = `[data-mla-target="${uid}"]`

  function sourceAttrs(id: string, zone: string | null): Record<string, string> {
    if (!placeableItem(layout, id)) return {}
    const filter = opts().sources
    if (filter) {
      const item = layout.item(id) as unknown as ItemView | null
      if (!item || !filter(item, zoneView(layout, zone) ?? null)) return {}
    }
    return { 'data-mla-source': uid, 'data-mla-item': id, ...(zone === null ? {} : { 'data-mla-from': zone }) }
  }
  function targetAttrs(zone: string): Record<string, string> {
    return acceptsItems(layout, zone) ? { 'data-mla-target': uid, 'data-mla-zone': zone } : {}
  }

  function apply(move: LayoutMove): boolean {
    if (opts().place?.(move) === false) return false
    let done: LayoutMove = move
    if (move.to === null) {
      if (!layout.removeItem(move.item, move.from ?? undefined)) return false
    } else {
      const index = insert(layout, move.item, move.to, move.index)
      if (index < 0) return false
      done = { ...move, index }
    }
    opts().arranged?.(done)
    for (const l of listeners) l(done)
    return true
  }

  /** The zone and slot under the pointer. */
  function overAt(d: ArrangeDrag, target: HTMLElement | null): ArrangeDrag['over'] {
    const id = target?.dataset.mlaZone
    if (!target || !id || !d.takes.has(id)) return null
    const view = zoneView(layout, id)
    if (!view) return null
    return { zone: id, slot: slotAt(target, view.kind, without(view.entries, d.item.id), pointer.x, pointer.y) }
  }
  const targetUnder = (): HTMLElement | null =>
    document.elementFromPoint?.(pointer.x, pointer.y)?.closest<HTMLElement>(targetSelector) ?? null

  function follow(): void {
    const d = drag.value
    if (!d) return
    if (ghost) moveGhost(ghost, pointer.x, pointer.y)
    if (!moved) return
    if (!d.moved) source?.dispatchEvent(new PointerEvent('pointercancel', { pointerId: pointer.id }))
    const over = overAt({ ...d, moved: true }, targetUnder())
    if (!d.moved || over?.zone !== d.over?.zone || over?.slot !== d.over?.slot) drag.value = { ...d, moved: true, over }
    ghost?.el.classList.toggle('is-out', !over && d.from !== null && acceptsItems(layout, d.from))
  }

  function start(info: DragInfo): void {
    const id = info.source.dataset.mlaItem
    const item = id ? (layout.item(id) as unknown as ItemView | null) : null
    if (!id || !item) return
    source = info.source
    const from = info.source.dataset.mlaFrom ?? null
    menuWasOpen = layout.menu.view() !== null
    // a collapsed launcher draws no cells to drop between
    const takes = new Set(layout.view().zones.filter((z) => !(z.kind === 'launcher' && z.collapsible && z.collapsed) && layout.canPlace(id, z.id)).map((z) => z.id))
    ghost = makeGhost(info.source, item, info.x, info.y)
    drag.value = { item, from, moved: false, takes, over: null }
  }

  function finish(): { d: ArrangeDrag | null; g: Ghost | null } {
    const d = drag.value
    const g = ghost
    ghost = null
    source = null
    return { d, g }
  }

  /** The drop is drawn without the zones' own motion: the ghost travels to the tile, which waits for it. */
  function settle(g: Ghost | null, zone: string, item: string): void {
    void nextTick(() => {
      const tile = [...document.querySelectorAll<HTMLElement>(`${targetSelector}[data-mla-zone="${CSS.escape(zone)}"] [data-ml-item]`)].find((e) => e.dataset.mlItem === item)
      const done = (): void => { tile?.removeAttribute('data-mla-arriving'); settling.value = false }
      if (!g) return done()
      if (tile && !reducedMotion()) tile.setAttribute('data-mla-arriving', '')
      releaseGhost(g, tile?.getBoundingClientRect() ?? null, done)
    })
  }

  function drop(target: HTMLElement): void {
    const { d, g } = finish()
    if (!d) return
    const over = moved ? overAt(d, target) : null
    if (!over) { drag.value = null; if (g) releaseGhost(g, g.home); return }
    settling.value = true
    drag.value = null
    const changed = apply({ item: d.item.id, from: d.from ?? layout.zoneOf(d.item.id), to: over.zone, index: over.slot })
    if (changed && menuWasOpen) layout.menu.close()
    settle(g, over.zone, d.item.id)
  }

  function cancel(reason: string): void {
    const { d, g } = finish()
    if (!d) return
    drag.value = null
    const out = reason === 'outside' && moved && d.from !== null && acceptsItems(layout, d.from)
    const removed = out && apply({ item: d.item.id, from: d.from, to: null, index: -1 })
    if (!g) return
    if (removed) { g.el.classList.add('is-gone'); setTimeout(() => g.el.remove(), reducedMotion() ? 0 : SETTLE_MS) }
    else releaseGhost(g, moved ? g.home : null)
  }

  if (typeof document !== 'undefined') {
    real = createGestures({ config: PRESS })
    const watched: Gestures = Object.create(real) as Gestures
    watched.on = (type, handler, o) => real!.on(type, (e) => {
      if (type === 'press' || type === 'held' || type === 'drag' || type === 'holdDrag' || type === 'hold') pointer = { x: e.x, y: e.y, id: e.pointerId }
      if (type === 'press') moved = false
      const moving = (type === 'drag' || type === 'holdDrag') && e.phase !== 'end'
      const result = handler(e)
      if (moving && drag.value) { moved = true; follow() }
      return result
    }, o)
    controller = createDrag(document.body, {
      source: `[data-mla-source="${uid}"]`,
      target: targetSelector,
      gestures: watched,
      ghost: false,
      accept: (src, target) => !!src.dataset.mlaItem && !!target.dataset.mlaZone && layout.canPlace(src.dataset.mlaItem, target.dataset.mlaZone),
      onStart: start,
      onDrop: (e) => { pointer = { ...pointer, x: e.x, y: e.y }; drop(e.target) },
      onCancel: (e) => cancel(e.reason),
    })
  }

  return {
    drag,
    settling,
    sourceAttrs,
    targetAttrs,
    apply,
    on(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    cancel: () => controller?.cancel(),
    stop() {
      controller?.destroy()
      real?.destroy()
      controller = real = null
      ghost?.el.remove()
      ghost = null
      drag.value = null
      listeners.clear()
    },
  }
}

/**
 * Turns arranging on for a layout, until the calling scope is disposed (or `stop()`). `<MLayout arrange>` does the same;
 * use one or the other. An app that draws zones itself spreads `sourceAttrs` and `targetAttrs` on its own elements.
 *
 * @param layout The layout the person may arrange.
 * @param options What can be picked up and what happens to a move. A ref or a getter is read each time.
 */
export function useLayoutArrange(layout: LayoutCore, options: MaybeRefOrGetter<LayoutArrangeOptions> = {}): LayoutArrange {
  const key = toRaw(layout)
  const arrange = createLayoutArrange(key, options)
  const stop = arrange.stop
  arrange.stop = () => {
    if (registry.get(key) === arrange) registry.delete(key)
    stop()
  }
  registry.get(key)?.stop()
  registry.set(key, arrange)
  if (getCurrentScope()) onScopeDispose(() => arrange.stop())
  return arrange
}
