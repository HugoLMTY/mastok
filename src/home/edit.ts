import { nextTick, onBeforeUnmount, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { createGrid, type Grid, type GridLimits, type GridMount, type GridTile, type GridTrack } from 'gesture-os/grid'
import { withoutTile, withTile, type Home, type HomeTile } from 'gesture-os/home'
import { addedTile, freeTileId, tilesAt, withPlan, type HomeTileChoice } from './edit-plan'

export interface HomeEdit {
  /** The page being edited: the current one when it is a grid, `null` otherwise or when editing is off. */
  page: ShallowRef<string | null>
  /** The tile that follows the pointer, with its box in px of the page's grid. */
  held: ShallowRef<GridTrack | null>
  /** What is being dragged in from the tray: where its ghost is and the cells it would take. `null`: nothing. */
  drop: ShallowRef<GridTrack | null>
  /** The choice being dragged in (with `drop`). */
  placing: ShallowRef<HomeTileChoice | null>
  /** The area of the edited page's grid in px, and the gap between its tiles: what a tile of so many cells measures there. `null` until it is drawn. */
  area: ShallowRef<{ width: number; height: number; gap: number } | null>
  /** Starts dragging a choice of the tray into the page, from its `pointerdown`. `false`: it could not start. */
  beginPlace(choice: HomeTileChoice, event: PointerEvent): boolean
  /** The tiles of a page as they are to be drawn: the edited page's follow the gesture in progress. */
  shown(id: string, tiles: HomeTile[]): HomeTile[]
  remove(tile: string): void
  /** Puts a choice of the tray on the page. `false`: no room left. */
  add(choice: HomeTileChoice): boolean
  /** A gesture ended a moment ago: what follows is not a click. */
  recentlyDragged(): boolean
}

const quoted = (v: string): string => v.replace(/["\\]/g, '\\$&')

/**
 * The tile editing of MHome: gesture-os's `createGrid` over the grid of the current page. Controlled like the rest of the home:
 * a move, a resize, a removal and an addition are each a `home.propose`, and the page follows the document. Internal.
 */
export function useHomeEdit(o: {
  home: ComputedRef<Home>
  root: Ref<HTMLElement | null>
  /** Editing is on. */
  on: () => boolean
  limits: ShallowRef<GridLimits>
  landscape: ShallowRef<boolean>
  /** The tiles of a page in the view shown (reactive: follows the document and the orientation). */
  tilesOf(id: string): HomeTile[]
  /** Read to follow the size of the home (the gap is a CSS length). */
  size: Ref<{ w: number; h: number }>
}): HomeEdit {
  const current = shallowRef<string | null>(o.home.value.pages.current)
  const page = shallowRef<string | null>(null)
  const held = shallowRef<GridTrack | null>(null)
  const drop = shallowRef<GridTrack | null>(null)
  const placing = shallowRef<HomeTileChoice | null>(null)
  const area = shallowRef<{ width: number; height: number; gap: number } | null>(null)
  const plan = shallowRef<GridTile[] | null>(null)
  /** The plan just proposed: drawn until the document says the same (or says no). */
  const pending = shallowRef<GridTile[] | null>(null)
  const stamp = ref(0)
  let grid: Grid | null = null
  let offs: (() => void)[] = []
  const mounts = new Map<string, { root: HTMLElement; unmount: GridMount }>()
  let pendingTimer: ReturnType<typeof setTimeout> | undefined
  /** The choice of the drag in progress, kept until its commit (the track is cleared just before). */
  let chosen: HomeTileChoice | null = null

  watch(o.home, (h, _old, onCleanup) => {
    current.value = h.pages.current
    const off = h.pages.on('change', (e) => { current.value = e.current })
    const offDoc = h.on('doc', () => { current.value = h.pages.current; stamp.value++ })
    onCleanup(() => { off(); offDoc() })
  }, { immediate: true })

  const pageEl = (id: string): HTMLElement | null =>
    o.root.value?.querySelector<HTMLElement>(`.mhm__pages [data-mhm-page="${quoted(id)}"] .mhm-grid`) ?? null

  /** The gap between tiles in px: the grid draws it from a CSS length, the controller needs the number. */
  function gapPx(host: HTMLElement): number {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;height:0;width:var(--mhm-gap, 8px)'
    host.appendChild(probe)
    const w = probe.getBoundingClientRect().width
    probe.remove()
    return Number.isFinite(w) ? w : 8
  }

  function unmountAll(): void {
    for (const m of mounts.values()) m.unmount()
    mounts.clear()
  }
  function stop(): void {
    clearTimeout(pendingTimer)
    unmountAll()
    offs.forEach((off) => off())
    offs = []
    grid?.destroy()
    grid = null
    held.value = null
    drop.value = null
    placing.value = null
    plan.value = null
    pending.value = null
  }
  /** Gives the controller the page's element and every tile's (after each render: a tile came, left, or the page was drawn again). */
  function mount(): void {
    const id = page.value
    if (!grid || !id) return
    const host = pageEl(id)
    if (!host) return
    grid.setHost(host)
    const gap = gapPx(host)
    grid.setGap(gap)
    const was = area.value
    const width = host.clientWidth
    const height = host.clientHeight
    if (!was || was.width !== width || was.height !== height || was.gap !== gap) area.value = { width, height, gap }
    const seen = new Set<string>()
    for (const el of host.querySelectorAll<HTMLElement>(':scope > [data-mhm-tile]')) {
      const tile = el.getAttribute('data-mhm-tile')!
      seen.add(tile)
      const grip = el.querySelector<HTMLElement>(':scope > [data-mhm-grip]') ?? undefined
      const resize = el.querySelector<HTMLElement>(':scope > [data-mhm-resize]') ?? undefined
      const had = mounts.get(tile)
      if (had?.root === el) {
        had.unmount.update({ grip, resize })
        continue
      }
      had?.unmount()
      mounts.set(tile, { root: el, unmount: grid.mount({ id: tile, root: el, grip, resize }) })
    }
    for (const [tile, m] of mounts) {
      if (seen.has(tile)) continue
      m.unmount()
      mounts.delete(tile)
    }
  }
  function start(id: string): void {
    const h = o.home.value
    grid = createGrid({ limits: o.limits.value, tiles: o.tilesOf(id), cells: 'fill' })
    offs = [
      grid.on('preview', (p) => { plan.value = p }),
      grid.on('track', (t) => {
        const place = t?.kind === 'place'
        held.value = place ? null : t
        drop.value = place ? t : null
        if (!t) placing.value = null
      }),
      grid.on('commit', (c) => {
        let next = withPlan(h.doc, id, o.tilesOf(id), c.tiles, o.landscape.value)
        const choice = c.kind === 'place' ? chosen : null
        chosen = null
        if (choice) {
          const { col, row, width, height } = c.tile
          next = withTile(next, id, { id: c.id, type: choice.type, ref: choice.ref, col, row, width, height, ...(choice.options ? { options: choice.options } : {}) }, o.landscape.value)
        }
        if (next === h.doc) return
        pending.value = c.tiles
        clearTimeout(pendingTimer)
        pendingTimer = setTimeout(() => { pending.value = null }, 2000)
        h.propose(next)
      }),
    ]
  }

  watch(
    [() => (o.on() ? current.value : null), o.home, stamp],
    ([id]) => {
      const h = o.home.value
      const next = id !== null && h.doc.pages.find((p) => p.id === id)?.kind === 'grid' ? id : null
      if (next === page.value && (grid !== null) === (next !== null)) return
      stop()
      page.value = next
      if (next !== null) start(next)
    },
    { immediate: true },
  )
  // The document, the orientation or the size changed: the controller's tiles and elements follow, once the page is drawn.
  watch(
    [page, stamp, o.limits, o.landscape, o.size],
    async () => {
      const id = page.value
      if (!grid || !id) return
      clearTimeout(pendingTimer)
      pending.value = null
      grid.setLimits(o.limits.value)
      grid.setTiles(o.tilesOf(id))
      await nextTick()
      mount()
    },
    { immediate: true, flush: 'post' },
  )
  onBeforeUnmount(stop)

  return {
    page,
    held,
    drop,
    placing,
    area,
    beginPlace(choice, event) {
      const id = page.value
      if (!grid || !id || grid.busy) return false
      const tiles = o.tilesOf(id)
      // The size it would get from a tap: the one asked for, or the largest under it that still fits somewhere.
      const fit = addedTile(tiles, choice, o.limits.value)
      const tile = fit?.id ?? choice.id ?? freeTileId(tiles, choice.ref)
      chosen = choice
      placing.value = choice
      const ok = grid.beginPlace(tile, { width: fit?.width ?? choice.width ?? 1, height: fit?.height ?? choice.height ?? 1 }, event)
      if (!ok) { chosen = null; placing.value = null }
      return ok
    },
    shown: (id, tiles) => (id === page.value ? tilesAt(tiles, plan.value ?? pending.value) : tiles),
    remove(tile) {
      const id = page.value
      const h = o.home.value
      if (id) h.propose(withoutTile(h.doc, id, tile, o.landscape.value))
    },
    add(choice) {
      const id = page.value
      const h = o.home.value
      if (!id) return false
      const tile = addedTile(o.tilesOf(id), choice, o.limits.value)
      if (!tile) return false
      h.propose(withTile(h.doc, id, tile, o.landscape.value))
      return true
    },
    recentlyDragged: () => grid?.recentlyDragged() ?? false,
  }
}
