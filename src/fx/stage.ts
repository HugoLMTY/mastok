/*
  The stage an effect works on: the element's box, the colours of its paper, and helpers whose every trace is undone by
  cleanup() (the styles set on the element, the copies, the props laid over it).
*/
import { shade } from './math'

export type FxDirection = 'in' | 'out'
/** Draws the instant `p` of an effect, 0 at its start and 1 at its end. */
export type FxFrame = (p: number) => void
export type FxSetup = (st: FxStage) => FxFrame
/** One effect: for each direction it has, its duration in ms and its setup. */
export type FxVariant = { in?: readonly [ms: number, setup: FxSetup]; out?: readonly [ms: number, setup: FxSetup] }

export type FxCanvas = CanvasRenderingContext2D & { wipe: () => void }

export type FxStage = {
  readonly el: HTMLElement
  readonly dir: FxDirection
  /** The element's size, and its place in its offset parent (`hostW` × `hostH`). */
  readonly w: number
  readonly h: number
  readonly left: number
  readonly top: number
  readonly hostW: number
  readonly hostH: number
  /** The paper: its colour, the colour of what is written on it, its corner radius. */
  readonly tint: string
  readonly ink: string
  readonly radius: number
  /** Inline styles on the element, emptied by cleanup(). */
  set(styles: Record<string, string | number>): void
  hide(): void
  /** A box laid exactly over the element, in the same parent, for copies and props. */
  overlay(perspective?: number): HTMLElement
  /** A lifeless copy of the element, at the overlay's origin. Take it before the element is hidden or moved. */
  clone(): HTMLElement
  /** A blank piece of the same paper (the back of the sheet), `k` darker. */
  sheet(k: number, css: string): HTMLElement
  /** A canvas over the element, `pad` px larger on every side; drawing starts at the element's corner. */
  canvas(pad: number): [HTMLCanvasElement, FxCanvas]
  /** Any other node to remove at the end. */
  extra(node: Element): void
  cleanup(): void
}

export const div = (css: string): HTMLElement => {
  const d = document.createElement('div')
  d.style.cssText = css
  return d
}

export function makeStage(el: HTMLElement, dir: FxDirection, paper?: Element | string | null): FxStage {
  const sheetEl = (typeof paper === 'string' ? el.querySelector(paper) : paper) ?? el
  const cs = getComputedStyle(sheetEl)
  const host = (el.offsetParent as HTMLElement | null) ?? document.body
  const z = getComputedStyle(el).zIndex
  const extras: Element[] = []
  const touched = new Set<string>()
  const style = el.style as unknown as Record<string, string>
  const w = el.offsetWidth, h = el.offsetHeight
  const st: FxStage = {
    el, dir, w, h,
    left: el.offsetLeft, top: el.offsetTop, hostW: host.clientWidth, hostH: host.clientHeight,
    tint: cs.backgroundColor || '#fff', ink: cs.color || '#000', radius: parseFloat(cs.borderTopLeftRadius) || 0,
    set(styles) {
      for (const k in styles) {
        touched.add(k)
        style[k] = String(styles[k])
      }
    },
    hide() {
      st.set({ visibility: 'hidden' })
    },
    overlay(perspective) {
      const d = div(`position:absolute;left:${st.left}px;top:${st.top}px;width:${w}px;height:${h}px;pointer-events:none;${z === 'auto' || z === '' ? '' : `z-index:${z};`}${perspective ? `perspective:${perspective}px;` : ''}`)
      d.setAttribute('aria-hidden', 'true')
      d.setAttribute('data-mfx', '')
      el.after(d)
      extras.push(d)
      return d
    },
    clone() {
      const c = el.cloneNode(true) as HTMLElement
      c.removeAttribute('id')
      c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
      c.inert = true
      c.style.cssText += `;position:absolute;left:0;top:0;right:auto;bottom:auto;margin:0;width:${w}px;height:${h}px;visibility:visible;opacity:1;transform:none;translate:none;rotate:none;scale:none;filter:none;clip-path:none;`
      return c
    },
    sheet(k, css) {
      return div(`position:absolute;background:${shade(st.tint, k)};${css}`)
    },
    canvas(pad) {
      const c = document.createElement('canvas')
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = (w + 2 * pad) * dpr
      c.height = (h + 2 * pad) * dpr
      c.style.cssText = `position:absolute;left:${-pad}px;top:${-pad}px;width:${w + 2 * pad}px;height:${h + 2 * pad}px`
      const g = c.getContext('2d') as FxCanvas | null
      if (!g) throw new Error('mastok/fx: no 2D canvas here')
      g.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr)
      g.wipe = () => {
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, c.width, c.height)
        g.restore()
        g.globalAlpha = 1
      }
      return [c, g]
    },
    extra(node) {
      extras.push(node)
    },
    cleanup() {
      extras.forEach((n) => n.remove())
      touched.forEach((k) => { style[k] = '' })
      touched.clear()
    },
  }
  return st
}

/** The same effect played backwards. */
export const reverse = (setup: FxSetup): FxSetup => (st) => {
  const f = setup(st)
  return (p) => f(1 - p)
}
