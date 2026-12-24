/**
 * The arc parallel to a card's corner. `MResizeHandle` draws an arc concentric with a round corner; with `corner-shape: squircle` (Chrome) the card's edge
 * is a superellipse |x/R|^n + |y/R|^n = 1 (n = 4), and a circle is no longer parallel to it. This module computes the curve parallel to the edge, at a
 * constant distance inside it. No Vue, no DOM.
 */

/** The highest exponent taken (beyond it the corner is nearly square and an arc means nothing). */
const MAX_EXPONENT = 16
/** An inset of a third of the radius at most: beyond it the parallel curve of a superellipse folds over itself. */
const MAX_INSET_SHARE = 1 / 3

/**
 * The exponent n of the superellipse of a computed `corner-shape`: `squircle` 4, `superellipse(k)` 2^k (between 2 and 16), `round` and whatever cannot be
 * drawn this way (`bevel`, `scoop`, `notch`, `square`, `infinity`…) 2, the circle.
 */
export function cornerExponent(shape: string | null | undefined): number {
  const text = (shape ?? '').trim().toLowerCase()
  if (text === 'squircle') return 4
  const m = /^superellipse\(\s*(-?[0-9]*\.?[0-9]+(?:e[+-]?[0-9]+)?)\s*\)$/.exec(text)
  if (!m) return 2
  const k = Number(m[1])
  if (!Number.isFinite(k)) return 2
  return Math.min(MAX_EXPONENT, Math.max(2, 2 ** k))
}

export interface CornerArcOptions {
  /** The corner's radius (px). */
  radius: number
  /** How far inside the edge the arc runs (px). */
  inset: number
  /** The superellipse's exponent (2: circle, 4: squircle). */
  exponent: number
  /** How many segments (32 by default). */
  steps?: number
  /** The share of the curve kept (0 < share ≤ 1, 1 by default): its middle, by arc length, symmetric about the diagonal. An invalid value is 1. */
  share?: number
  /** A factor applied to the coordinates returned (the unit of the `viewBox` that draws them; 1 by default: px). */
  scale?: number
}

/**
 * The points of the curve parallel to a bottom right corner, `inset` inside its edge: x to the right, y down, the origin at the corner's centre. The edge
 * goes from (R, 0) (on the right side) to (0, R) (on the bottom side); each point is moved back along the unit normal (the gradient (x^(n-1), y^(n-1))).
 * The first is (R − inset, 0), the last (0, R − inset); for n = 2 it is the circle of radius R − inset. An input that cannot be drawn gives `[]`.
 */
export function cornerArcPoints(o: CornerArcOptions): { x: number; y: number }[] {
  const { radius: R, inset, exponent } = o
  if (![R, inset, exponent].every(Number.isFinite) || R <= 0 || inset < 0 || exponent < 1) return []
  const n = Math.min(MAX_EXPONENT, exponent)
  const d = Math.min(inset, R * MAX_INSET_SHARE)
  const share = o.share !== undefined && Number.isFinite(o.share) && o.share > 0 ? Math.min(1, o.share) : 1
  // a cut curve is sampled finer before it is cut
  const steps = Math.max(share < 1 ? 64 : 2, Math.min(256, Math.round(o.steps ?? 32)))
  const out: { x: number; y: number }[] = []
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2)
    const c = Math.cos(t)
    const s = Math.sin(t)
    // the edge: x = R·cos^(2/n), y = R·sin^(2/n); the gradient of |x|^n + |y|^n points outwards
    const x = i === steps ? 0 : R * c ** (2 / n)
    const y = i === 0 ? 0 : R * s ** (2 / n)
    const gx = (x / R) ** (n - 1)
    const gy = (y / R) ** (n - 1)
    const len = Math.hypot(gx, gy)
    if (!(len > 0)) return []
    out.push({ x: x - (d * gx) / len, y: y - (d * gy) / len })
  }
  const kept = share < 1 ? middleOf(out, share) : out
  const k = o.scale !== undefined && Number.isFinite(o.scale) && o.scale > 0 ? o.scale : 1
  return k === 1 ? kept : kept.map((p) => ({ x: p.x * k, y: p.y * k }))
}

/** The middle of a polyline, by arc length: cut exactly at (1 − share) / 2 and (1 + share) / 2 of its length, the ends interpolated. */
function middleOf(pts: { x: number; y: number }[], share: number): { x: number; y: number }[] {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y))
  const total = cum[cum.length - 1]!
  if (!(total > 0)) return pts
  const from = (total * (1 - share)) / 2
  const to = (total * (1 + share)) / 2
  const at = (len: number): { x: number; y: number } => {
    let i = 1
    while (i < cum.length - 1 && cum[i]! < len) i++
    const a = pts[i - 1]!
    const b = pts[i]!
    const span = cum[i]! - cum[i - 1]!
    const t = span > 0 ? (len - cum[i - 1]!) / span : 0
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
  }
  const out = [at(from)]
  for (let i = 0; i < pts.length; i++) if (cum[i]! > from && cum[i]! < to) out.push(pts[i]!)
  out.push(at(to))
  return out
}

const num = (v: number): string => String(Math.round(v * 100) / 100)

/** The SVG path data (`M x y L x y …`, 2 decimals) of `cornerArcPoints`; `''` when nothing can be drawn. */
export function cornerArcPath(o: CornerArcOptions): string {
  const pts = cornerArcPoints(o)
  if (!pts.length) return ''
  return pts.map((p, i) => `${i ? 'L' : 'M'} ${num(p.x)} ${num(p.y)}`).join(' ')
}
