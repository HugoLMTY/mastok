/*
 * What MHome's tile editing does to the document. Framework-free: tested without a DOM.
 *
 * The gestures are gesture-os's `createGrid`, which hands back a whole plan (the moved tile and the ones it pushed); these
 * functions put a plan, a new tile or a removal into a `HomeDoc`, with the document's own operations (`withTile`).
 */
import { firstFreeSpot, fitSize, type GridLimits, type GridTile } from 'gesture-os/grid'
import { withTile, type HomeDoc, type HomeTile } from 'gesture-os/home'

/** Something the tray offers to put on a page. */
export interface HomeTileChoice {
  /** `app`: an application icon. `widget`: something the app draws. */
  type: HomeTile['type']
  /** The application's id, or the widget's name for the app. */
  ref: string
  /** The id the tile gets. Default: `ref`, then `ref-2`, `ref-3`… when the page already has it. */
  id?: string
  /** Shown in the tray. */
  name: string
  /** Lucide name (kebab-case). */
  icon?: string
  /** The size asked for, in cells (brought into the allowed sizes). Default 1 × 1. */
  width?: number
  height?: number
  options?: Record<string, unknown>
}

const sameBox = (a: GridTile, b: GridTile): boolean => a.col === b.col && a.row === b.row && a.width === b.width && a.height === b.height

/** The tiles as drawn while a gesture runs: the page's own, each at the place the plan gives it (a tile the plan does not know stays). */
export function tilesAt(tiles: readonly HomeTile[], plan: readonly GridTile[] | null): HomeTile[] {
  if (!plan) return [...tiles]
  const at = new Map(plan.map((t) => [t.id, t]))
  return tiles.map((tile) => {
    const p = at.get(tile.id)
    return p && !sameBox(p, tile) ? { ...tile, col: p.col, row: p.row, width: p.width, height: p.height } : tile
  })
}

/** The document with the page's shown tiles put where the plan says. The same document when nothing moved. */
export function withPlan(doc: HomeDoc, page: string, shown: readonly HomeTile[], plan: readonly GridTile[], landscape: boolean): HomeDoc {
  const at = new Map(plan.map((t) => [t.id, t]))
  let next = doc
  for (const tile of shown) {
    const p = at.get(tile.id)
    if (!p || sameBox(p, tile)) continue
    next = withTile(next, page, { ...tile, col: p.col, row: p.row, width: p.width, height: p.height }, landscape)
  }
  return next
}

/** An id no tile of the page has: `base`, then `base-2`, `base-3`… */
export function freeTileId(tiles: readonly { id: string }[], base: string): string {
  const taken = new Set(tiles.map((t) => t.id))
  if (!taken.has(base)) return base
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
}

/** The choices that can still go on a page: with `unique`, the ones whose `ref` (or id) is not there yet. */
export function openChoices(choices: readonly HomeTileChoice[], tiles: readonly HomeTile[], unique: boolean): HomeTileChoice[] {
  const ids = new Set(tiles.map((t) => t.id))
  const refs = new Set(tiles.map((t) => `${t.type}:${t.ref}`))
  return choices.filter((c) => !(c.id !== undefined && ids.has(c.id)) && !(unique && refs.has(`${c.type}:${c.ref}`)))
}

/**
 * The tile a choice becomes on a page: at the first free place, at the size asked for or, when that does not fit anywhere,
 * at the largest allowed size under it that does (the most cells first, then the widest). `null`: the page has no room left.
 */
export function addedTile(tiles: readonly HomeTile[], choice: HomeTileChoice, limits: GridLimits): HomeTile | null {
  const id = choice.id ?? freeTileId(tiles, choice.ref)
  const asked = fitSize(id, limits, choice.width ?? 1, choice.height ?? 1)
  const sizes = new Map<string, { width: number; height: number }>()
  for (let w = asked.width; w >= 1; w--) {
    for (let h = asked.height; h >= 1; h--) {
      const size = fitSize(id, limits, w, h)
      if (size.width <= asked.width && size.height <= asked.height) sizes.set(`${size.width}x${size.height}`, size)
    }
  }
  const byRoom = [...sizes.values()].sort((a, b) => b.width * b.height - a.width * a.height || b.width - a.width)
  for (const size of [asked, ...byRoom]) {
    const spot = firstFreeSpot(tiles, size, limits)
    if (spot) return { id, type: choice.type, ref: choice.ref, ...spot, ...size, ...(choice.options ? { options: choice.options } : {}) }
  }
  return null
}
