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
  /**
   * The heading this choice is listed under in the tray, as shown. The choices of one `group` are listed together, the
   * groups in the order of their first choice; the choices with none come first, under no heading.
   */
  group?: string
}

/** A heading of the tray and what it lists. */
export interface HomeChoiceGroup {
  /** Stable while the heading is: the key of the group's element. */
  key: string
  /** The heading, `null` for the choices that have none. */
  title: string | null
  choices: HomeTileChoice[]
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

/**
 * The tray's choices under their headings: the ones with no `group` first (one group with no title, only when there are some),
 * then one group per heading, in the order each heading first appears. The order of the choices is kept inside a group.
 */
export function groupedChoices(choices: readonly HomeTileChoice[]): HomeChoiceGroup[] {
  const loose: HomeTileChoice[] = []
  const named = new Map<string, HomeTileChoice[]>()
  for (const c of choices) {
    const title = c.group?.trim()
    if (!title) loose.push(c)
    else if (named.has(title)) named.get(title)!.push(c)
    else named.set(title, [c])
  }
  const groups: HomeChoiceGroup[] = loose.length ? [{ key: 'g', title: null, choices: loose }] : []
  for (const [title, list] of named) groups.push({ key: `g:${title}`, title, choices: list })
  return groups
}

/**
 * How the tray lays its cards in `width` px: as many columns as hold a card of `min` px (one at least), each card as wide as
 * the room then allows.
 */
export function trayColumns(width: number, min: number, gap: number): { columns: number; card: number } {
  if (!(width > 0) || !(min > 0)) return { columns: 1, card: 0 }
  const columns = Math.max(1, Math.floor((width + gap) / (min + gap)))
  return { columns, card: Math.max(0, (width - (columns - 1) * gap) / columns) }
}

/** The size in px of a tile of `width` × `height` cells on a grid whose area is `area` px, as MGridView places it. */
export function tileBoxPx(area: { width: number; height: number; gap: number }, limits: { columns: number; rows: number }, width: number, height: number): { width: number; height: number } {
  return {
    width: Math.max(0, ((area.width + area.gap) / Math.max(1, limits.columns)) * width - area.gap),
    height: Math.max(0, ((area.height + area.gap) / Math.max(1, limits.rows)) * height - area.gap),
  }
}

/** The scale that shows a tile of `tile` px whole inside `box` px. Never above 1: a small tile is not blown up. */
export function previewScale(box: { width: number; height: number }, tile: { width: number; height: number }): number {
  if (!(tile.width > 0) || !(tile.height > 0) || !(box.width > 0) || !(box.height > 0)) return 1
  return Math.min(1, box.width / tile.width, box.height / tile.height)
}
