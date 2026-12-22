import type { ArrangementLike, PlacedScreenLike, SnapFn } from './bridge-types'

/** Two edges "touch" when they are within this many mm (positions are whole mm, so 1 absorbs rounding). */
export const TOUCH_MM = 1
/** Two touching edges are neighbours when they share at least this many mm (a corner brush is not a neighbour). */
export const MIN_SPAN_MM = 10

const overlapX = (a: PlacedScreenLike, b: PlacedScreenLike) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
const overlapY = (a: PlacedScreenLike, b: PlacedScreenLike) => Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
export const overlaps = (a: PlacedScreenLike, b: PlacedScreenLike) => overlapX(a, b) > 0 && overlapY(a, b) > 0

/**
 * The built-in snap, used when the app gives none (it is the library's pure `snap` that an app should pass): the rectangle's
 * edges touch or align with the screens within `within` mm, and it never overlaps another one.
 */
export const builtinSnap: SnapFn = (a: ArrangementLike, device, rect, opts = {}) => {
  const within = opts.within ?? 25
  const others = Object.entries(a.screens).filter(([id]) => id !== device).map(([, r]) => r)
  const { width, height } = rect
  let x = rect.x
  let y = rect.y
  let bestX = Infinity
  let bestY = Infinity
  for (const o of others) {
    // only the screens close enough to matter on the other axis
    const nearY = y < o.y + o.height + within && y + height > o.y - within
    const nearX = x < o.x + o.width + within && x + width > o.x - within
    if (nearY) for (const d of [o.x - (x + width), o.x + o.width - x, o.x - x, o.x + o.width - (x + width)]) if (Math.abs(d) < Math.abs(bestX)) bestX = d
    if (nearX) for (const d of [o.y - (y + height), o.y + o.height - y, o.y - y, o.y + o.height - (y + height)]) if (Math.abs(d) < Math.abs(bestY)) bestY = d
  }
  if (Math.abs(bestX) <= within) x += bestX
  if (Math.abs(bestY) <= within) y += bestY
  // never overlapping: push out along the shallowest side
  for (let pass = 0; pass <= others.length; pass++) {
    let moved = false
    for (const o of others) {
      if (!overlaps({ x, y, width, height }, o)) continue
      const push: [number, number][] = [[o.x - (x + width), 0], [o.x + o.width - x, 0], [0, o.y - (y + height)], [0, o.y + o.height - y]]
      const best = push.reduce((m, p) => (Math.abs(p[0] + p[1]) < Math.abs(m[0] + m[1]) ? p : m))
      x += best[0]
      y += best[1]
      moved = true
    }
    if (!moved) break
  }
  return { x, y, width, height }
}

export type Side = 'right' | 'left' | 'below' | 'above'
/** How `me` sits against `other` when their edges touch, else null. `right`: me is to the right of other. */
export function sideOf(me: PlacedScreenLike, other: PlacedScreenLike): Side | null {
  if (overlapY(me, other) >= MIN_SPAN_MM) {
    if (Math.abs(me.x - (other.x + other.width)) <= TOUCH_MM) return 'right'
    if (Math.abs(me.x + me.width - other.x) <= TOUCH_MM) return 'left'
  }
  if (overlapX(me, other) >= MIN_SPAN_MM) {
    if (Math.abs(me.y - (other.y + other.height)) <= TOUCH_MM) return 'below'
    if (Math.abs(me.y + me.height - other.y) <= TOUCH_MM) return 'above'
  }
  return null
}

/** The shared part of two touching edges, in mm (a segment: `vertical` when the screens sit side by side). */
export function seamOf(a: PlacedScreenLike, b: PlacedScreenLike): { vertical: boolean; at: number; from: number; to: number } | null {
  const side = sideOf(a, b)
  if (!side) return null
  if (side === 'right' || side === 'left') {
    return { vertical: true, at: side === 'right' ? a.x : a.x + a.width, from: Math.max(a.y, b.y), to: Math.min(a.y + a.height, b.y + b.height) }
  }
  return { vertical: false, at: side === 'below' ? a.y : a.y + a.height, from: Math.max(a.x, b.x), to: Math.min(a.x + a.width, b.x + b.width) }
}

export interface World { x: number; y: number; w: number; h: number }
const MIN_WORLD = { w: 1000, h: 560 }

/** The part of the plan to show: the bounds of the rectangles with room around them (never smaller than 1 m x 56 cm). */
export function fitWorld(rects: PlacedScreenLike[], fallback: { width: number; height: number }): World {
  if (!rects.length) return { x: -MIN_WORLD.w / 2 + fallback.width / 2, y: -MIN_WORLD.h / 2 + fallback.height / 2, ...MIN_WORLD }
  const x0 = Math.min(...rects.map((r) => r.x))
  const y0 = Math.min(...rects.map((r) => r.y))
  const x1 = Math.max(...rects.map((r) => r.x + r.width))
  const y1 = Math.max(...rects.map((r) => r.y + r.height))
  const w = Math.max(MIN_WORLD.w, x1 - x0 + 2 * Math.max(120, (x1 - x0) * 0.25))
  const h = Math.max(MIN_WORLD.h, y1 - y0 + 2 * Math.max(120, (y1 - y0) * 0.25))
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }
}

/** Whether every rectangle sits inside the world (with a small inset). */
export function worldHolds(world: World, rects: PlacedScreenLike[]): boolean {
  const ix = world.w * 0.02
  const iy = world.h * 0.02
  return rects.every((r) => r.x >= world.x + ix && r.y >= world.y + iy && r.x + r.width <= world.x + world.w - ix && r.y + r.height <= world.y + world.h - iy)
}

export const sameRect = (a: PlacedScreenLike, b: PlacedScreenLike) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
