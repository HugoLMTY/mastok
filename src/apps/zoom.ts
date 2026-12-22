/*
 * The zoom of an application opening from its icon (and shrinking back to it), drawn by MAppStage. Framework-free: DOM and numbers only.
 *
 * The scene is never mounted again nor resized: it is moved with `transform`, cut with `clip-path` and faded with `opacity`
 * (the application keeps its box, so nothing in it relayouts). At each frame the rectangle it is drawn into is
 * `lerp(origin, stage, e)`, `e` going 0 → 1 when opening and 1 → 0 when closing along ONE curve (the `--ease-in-out` token),
 * so the two directions are the same movement played both ways. Rules learned the hard way:
 *  - the stage is measured by its layout box (`offsetWidth` / `offsetHeight` / `offsetLeft` / `offsetTop`), never by the host's
 *    `getBoundingClientRect`, which carries the transform being applied;
 *  - the origin (the icon's tile) is read again at every frame: the page it sits in may be sliding;
 *  - an origin that is not visible is no zoom at all (the caller keeps its plain fade).
 */

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** `e` = 0 puts the scene on the origin rectangle, 1 on the stage. */
export function lerpRect(a: Rect, b: Rect, e: number): Rect {
  return {
    left: a.left + (b.left - a.left) * e,
    top: a.top + (b.top - a.top) * e,
    width: a.width + (b.width - a.width) * e,
    height: a.height + (b.height - a.height) * e,
  }
}

export interface ZoomPose {
  transform: string
  clipPath: string
  opacity: string
}

/** The scene fades in over the first quarter of the way out of the icon, and out over the last quarter of the way back. */
export const FADE_SHARE = 0.25

const round = (n: number) => Math.round(n * 1000) / 1000

/**
 * How to draw a host of layout box `stage` (viewport coordinates) so that what is seen fills `rect`: one uniform scale (the
 * content is never stretched), a translation, and a clip that cuts the host to `rect`'s proportions with `radius` px corners
 * (the icon's, shrinking to none as `e` goes to 1). `transform-origin` must be `0 0`.
 */
export function zoomPose(rect: Rect, stage: Rect, radius: number, e: number): ZoomPose {
  const W = stage.width
  const H = stage.height
  const s = Math.max(rect.width / W, rect.height / H, 0.0001)
  const insetX = Math.max(0, (W - rect.width / s) / 2)
  const insetY = Math.max(0, (H - rect.height / s) / 2)
  const tx = rect.left - stage.left - s * insetX
  const ty = rect.top - stage.top - s * insetY
  const r = Math.max(0, radius * (1 - e)) / s
  return {
    transform: `translate(${round(tx)}px, ${round(ty)}px) scale(${round(s)})`,
    clipPath: `inset(${round(insetY)}px ${round(insetX)}px ${round(insetY)}px ${round(insetX)}px round ${round(r)}px)`,
    opacity: String(round(Math.min(1, Math.max(0, e / FADE_SHARE)))),
  }
}

/** A CSS cubic-bezier as a function of time → progress (Newton, then bisection). */
export function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const X = (u: number) => ((ax * u + bx) * u + cx) * u
  const Y = (u: number) => ((ay * u + by) * u + cy) * u
  const dX = (u: number) => (3 * ax * u + 2 * bx) * u + cx
  return (t) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let u = t
    for (let i = 0; i < 8; i++) {
      const err = X(u) - t
      if (Math.abs(err) < 1e-6) return Y(u)
      const d = dX(u)
      if (Math.abs(d) < 1e-6) break
      u -= err / d
    }
    let lo = 0
    let hi = 1
    u = t
    for (let i = 0; i < 30; i++) {
      const x = X(u)
      if (Math.abs(x - t) < 1e-6) break
      if (x < t) lo = u
      else hi = u
      u = (lo + hi) / 2
    }
    return Y(u)
  }
}

export const DEFAULT_EASE = bezier(0.65, 0, 0.35, 1)

/** Reads `cubic-bezier(a, b, c, d)` (the form of the `--ease-in-out` token); the default curve otherwise. */
export function parseEase(css: string | null | undefined): (t: number) => number {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(css ?? '')
  if (!m) return DEFAULT_EASE
  const [a, b, c, d] = [m[1], m[2], m[3], m[4]].map(Number) as [number, number, number, number]
  return [a, b, c, d].every(Number.isFinite) && a >= 0 && a <= 1 && c >= 0 && c <= 1 ? bezier(a, b, c, d) : DEFAULT_EASE
}

export const OPEN_MS = 450
export const CLOSE_MS = 380

export type ZoomOrigin = Element | Rect

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

const isElement = (o: ZoomOrigin): o is Element => typeof (o as Element).getBoundingClientRect === 'function'

/** Is this rectangle something a person can see: not empty, at least partly in the window. */
export function isVisibleRect(r: Rect, view: { width: number; height: number }): boolean {
  return r.width > 0 && r.height > 0 && r.left < view.width && r.top < view.height && r.left + r.width > 0 && r.top + r.height > 0
}

/** The visible tile of the icon of application `app` (`[data-ma-icon]`, its `.ma-icon__tile` when it has one), searched in `scope`. */
export function findIcon(scope: ParentNode, app: string): HTMLElement | null {
  const quoted = app.replace(/["\\]/g, '\\$&')
  const view = { width: typeof window === 'undefined' ? 0 : window.innerWidth, height: typeof window === 'undefined' ? 0 : window.innerHeight }
  for (const icon of scope.querySelectorAll<HTMLElement>(`[data-ma-icon="${quoted}"]`)) {
    const tile = icon.querySelector<HTMLElement>('.ma-icon__tile') ?? icon
    if (!isVisibleRect(rectOf(tile), view)) continue
    if (typeof getComputedStyle === 'function' && getComputedStyle(tile).visibility === 'hidden') continue
    return tile
  }
  return null
}

/** The corner radius of an element in px (0 when it has none or is not a length). */
export function radiusOf(el: Element): number {
  if (typeof getComputedStyle !== 'function') return 0
  const n = parseFloat(getComputedStyle(el).borderTopLeftRadius)
  return Number.isFinite(n) ? n : 0
}

export interface ZoomOptions {
  /** The scene's host: the element that is moved. */
  el: HTMLElement
  /** The stage that holds it (`position: relative`): the host fills it. */
  stage: HTMLElement
  /** Where the zoom starts and ends, read at every frame; null = not found now (the last one is kept). */
  origin: () => ZoomOrigin | null | undefined
  radius?: number
  direction: 'open' | 'close'
  /** Where it starts in `e` (0 = on the origin, 1 = filling the stage): a reversal continues from where the other one was. */
  from?: number
  ms?: number
  ease?: (t: number) => number
}

export interface ZoomRun {
  readonly direction: 'open' | 'close'
  /** The current `e`. */
  e(): number
  /** Stops it where it is. The inline styles stay (another run takes over at once) unless `clear`. */
  cancel(clear?: boolean): void
  /** True when it ran to its end, false when it was cancelled. */
  readonly done: Promise<boolean>
}

const PROPS = ['transform', 'clipPath', 'opacity', 'transformOrigin'] as const
export function clearZoom(el: HTMLElement): void {
  for (const p of PROPS) el.style[p] = ''
  el.removeAttribute('data-ma-zoom')
}

/** Plays a zoom with `requestAnimationFrame` (the origin is read again each frame). */
export function startZoom(o: ZoomOptions): ZoomRun {
  const ease = o.ease ?? DEFAULT_EASE
  const open = o.direction === 'open'
  const e0 = Math.min(1, Math.max(0, o.from ?? (open ? 0 : 1)))
  const total = o.ms ?? (open ? OPEN_MS : CLOSE_MS)
  const ms = Math.max(1, total * (open ? 1 - e0 : e0))
  const radius = o.radius ?? 0
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
  const begin = now()
  let e = e0
  let last: Rect | null = null
  let raf = 0
  let over = false
  let resolve!: (v: boolean) => void
  const done = new Promise<boolean>((r) => { resolve = r })

  const finish = (completed: boolean, clear: boolean) => {
    if (over) return
    over = true
    if (raf) cancelAnimationFrame(raf)
    if (clear) clearZoom(o.el)
    resolve(completed)
  }

  const frame = (): boolean => {
    const t = Math.min(1, (now() - begin) / ms)
    const p = ease(t)
    e = open ? e0 + (1 - e0) * p : e0 * (1 - p)
    const given = o.origin()
    if (given) last = isElement(given) ? rectOf(given) : given
    const W = o.el.offsetWidth
    const H = o.el.offsetHeight
    if (!last || W <= 0 || H <= 0) return false
    const sr = o.stage.getBoundingClientRect()
    const stage: Rect = { left: sr.left + o.el.offsetLeft, top: sr.top + o.el.offsetTop, width: W, height: H }
    const pose = zoomPose(lerpRect(last, stage, e), stage, radius, e)
    const st = o.el.style
    st.transformOrigin = '0 0'
    st.transform = pose.transform
    st.clipPath = pose.clipPath
    st.opacity = pose.opacity
    return t < 1
  }

  const tick = () => {
    raf = 0
    if (over) return
    let more: boolean
    try { more = frame() } catch { more = false }
    if (more) raf = requestAnimationFrame(tick)
    else finish(true, true)
  }

  o.el.setAttribute('data-ma-zoom', o.direction)
  // The first frame is drawn at once, so there is no frame at the final place before the zoom takes over.
  let first = true
  try { first = frame() } catch { first = false }
  if (first) raf = requestAnimationFrame(tick)
  else finish(true, true)

  return {
    direction: o.direction,
    e: () => e,
    cancel(clear = false) { finish(false, clear) },
    done,
  }
}
