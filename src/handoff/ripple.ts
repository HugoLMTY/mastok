/*
 * The wave: a ring of light that leaves the point where a view passes through an edge and crosses the host, with an
 * optional "liquid" distortion of the content behind it. Rings are plain elements animated with the Web Animations API on
 * `transform` and `opacity` only (the compositor; no layout per frame). Under reduced motion nothing travels: one soft wash
 * fades in and out at the point. Plays on the source when its view leaves, and on the target when a view arrives.
 */
import { prefersReducedMotion, shouldDistort, type DistortMode } from './motion'
import type { EdgeLike } from './spatial-types'

export interface RippleOptions {
  /** The edge the view passes through; null (or omitted) starts from the centre. */
  edge?: EdgeLike | null
  /** 0..1 along that edge (default 0.5). */
  pos?: number
  /** Any CSS colour (default the theme's primary). */
  color?: string
  /** ms (default 900). */
  duration?: number
  /** The liquid distortion of `content` (default 'auto': see `shouldDistort`). */
  distort?: DistortMode | boolean
  /** Forces the reduced-motion version (default: the system setting). */
  reduced?: boolean
  /** The element the distortion is applied to (the view; not the layer the rings are in). */
  content?: HTMLElement | null
}

export interface RippleHandle {
  /** Stops it now and removes everything it added. */
  cancel(): void
  /** Resolves when it ended or was cancelled. */
  finished: Promise<void>
}

const SVG = 'http://www.w3.org/2000/svg'
let uid = 0

/** The point of passage in % of the host: `[x, y]`. */
export function originOf(edge: EdgeLike | null | undefined, pos = 0.5): [number, number] {
  const p = Math.min(1, Math.max(0, Number.isFinite(pos) ? pos : 0.5)) * 100
  switch (edge) {
    case 'left': return [0, p]
    case 'right': return [100, p]
    case 'top': return [p, 0]
    case 'bottom': return [p, 100]
    default: return [50, 50]
  }
}

const sizeOf = (el: HTMLElement): [number, number] => {
  let w = el.clientWidth, h = el.clientHeight
  if (!w || !h) { const r = el.getBoundingClientRect(); w = r.width; h = r.height }
  return [w || 800, h || 600]
}

const animate = (el: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null => {
  if (typeof el.animate !== 'function') return null
  try { return el.animate(keyframes, options) } catch { return null }
}

/** A filter that wobbles the content like a liquid surface for `ms`, then restores it. Returns the stop. */
function liquid(content: HTMLElement, host: HTMLElement, ms: number): () => void {
  const id = `mh-liquid-${++uid}`
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none'
  const filter = document.createElementNS(SVG, 'filter')
  filter.setAttribute('id', id)
  filter.setAttribute('x', '-4%'); filter.setAttribute('y', '-4%'); filter.setAttribute('width', '108%'); filter.setAttribute('height', '108%')
  filter.setAttribute('color-interpolation-filters', 'sRGB')
  const noise = document.createElementNS(SVG, 'feTurbulence')
  noise.setAttribute('type', 'fractalNoise')
  noise.setAttribute('baseFrequency', '0.011 0.016')
  noise.setAttribute('numOctaves', '2')
  noise.setAttribute('seed', '7')
  noise.setAttribute('result', 'n')
  const map = document.createElementNS(SVG, 'feDisplacementMap')
  map.setAttribute('in', 'SourceGraphic')
  map.setAttribute('in2', 'n')
  map.setAttribute('scale', '0')
  map.setAttribute('xChannelSelector', 'R')
  map.setAttribute('yChannelSelector', 'G')
  filter.append(noise, map)
  svg.append(filter)
  host.append(svg)
  const before = content.style.filter
  content.style.filter = `url(#${id})`
  const peak = 20
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0
  let raf = 0
  let stopped = false
  const tick = (now: number) => {
    if (stopped) return
    const t = Math.min(1, Math.max(0, (now - t0) / ms))
    map.setAttribute('scale', String(Math.round(peak * Math.sin(Math.PI * t) ** 2 * 10) / 10))
    if (t < 1) raf = requestAnimationFrame(tick)
  }
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick)
  return () => {
    if (stopped) return
    stopped = true
    if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf)
    content.style.filter = before
    svg.remove()
  }
}

/**
 * Plays the wave inside `el` (a positioned element that clips: the host of the view, or the layer `MHandoffRipple` draws).
 * Returns a handle; the rings are removed when it ends.
 */
export function rippleFrom(el: HTMLElement, opts: RippleOptions = {}): RippleHandle {
  const reduced = opts.reduced ?? prefersReducedMotion()
  const duration = Math.max(0, opts.duration ?? 900)
  const color = opts.color ?? 'var(--primary, #3b82f6)'
  const [ox, oy] = originOf(opts.edge, opts.pos)
  const [w, h] = sizeOf(el)
  const cx = (ox / 100) * w, cy = (oy / 100) * h
  const radius = Math.ceil(Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)))

  const layer = document.createElement('div')
  layer.className = 'mh-ripple'
  layer.setAttribute('aria-hidden', 'true')
  layer.dataset.origin = `${ox} ${oy}`
  layer.dataset.mode = reduced ? 'fade' : 'wave'
  if (opts.edge) layer.dataset.edge = opts.edge
  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:var(--mh-z, 40)'
  const soft = (pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`
  const anims: Animation[] = []

  if (reduced) {
    const wash = document.createElement('div')
    wash.className = 'mh-ripple__wash'
    wash.style.cssText = `position:absolute;inset:0;opacity:0;background:radial-gradient(circle at ${ox}% ${oy}%, ${soft(42)}, transparent 60%)`
    layer.append(wash)
    el.append(layer)
    const a = animate(wash, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: Math.min(duration, 500), easing: 'linear', fill: 'both' })
    if (a) anims.push(a)
  } else {
    const ring = (cls: string, size: number, gradient: string, delay: number, peakOpacity: number, ms: number) => {
      const r = document.createElement('div')
      r.className = `mh-ripple__${cls}`
      r.style.cssText =
        `position:absolute;left:${ox}%;top:${oy}%;width:${size * 2}px;height:${size * 2}px;margin:${-size}px 0 0 ${-size}px;` +
        `border-radius:50%;opacity:0;will-change:transform,opacity;background:${gradient}`
      layer.append(r)
      return { r, play: () => animate(r, [
        { transform: 'scale(0.03)', opacity: peakOpacity },
        { opacity: peakOpacity * 0.75, offset: 0.45 },
        { transform: 'scale(1)', opacity: 0 },
      ], { duration: ms, delay, easing: 'cubic-bezier(0.2, 0.7, 0.25, 1)', fill: 'both' }) }
    }
    const lead = ring('ring', radius, `radial-gradient(circle closest-side, transparent 0%, transparent 66%, ${soft(55)} 84%, ${soft(10)} 94%, transparent 100%)`, 0, 1, duration)
    const trail = ring('ring mh-ripple__ring--trail', radius, `radial-gradient(circle closest-side, transparent 0%, transparent 58%, ${soft(30)} 80%, transparent 100%)`, Math.round(duration * 0.13), 0.8, duration)
    const spark = ring('spark', Math.min(radius, 150), `radial-gradient(circle closest-side, ${soft(80)}, transparent 100%)`, 0, 1, Math.min(duration, 380))
    el.append(layer)
    for (const x of [spark, lead, trail]) { const a = x.play(); if (a) anims.push(a) }
  }

  let stopLiquid: (() => void) | null = null
  const content = opts.content ?? null
  if (content && shouldDistort(opts.distort ?? 'auto', reduced)) stopLiquid = liquid(content, layer, Math.min(duration, 1000))

  let end!: () => void
  const finished = new Promise<void>((resolve) => { end = resolve })
  let over = false
  let timer: ReturnType<typeof setTimeout> | null = null
  const stop = () => {
    if (over) return
    over = true
    if (timer !== null) clearTimeout(timer)
    for (const a of anims) { try { a.cancel() } catch { /* already finished */ } }
    stopLiquid?.()
    layer.remove()
    end()
  }
  timer = setTimeout(stop, duration + Math.round(duration * 0.13) + 60)
  return { cancel: stop, finished }
}
