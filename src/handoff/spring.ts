/*
 * A tiny damped spring in two dimensions (no dependency): semi-implicit Euler in fixed sub-steps, so the result does not
 * depend on the frame rate. The defaults settle in about 300 ms with one small overshoot.
 */
export interface Vec {
  x: number
  y: number
}

export interface SpringOptions {
  /** N/px at mass 1 (default 520). */
  stiffness?: number
  /** Damping (default 31, a ratio of about 0.68: one small overshoot). */
  damping?: number
  /** px under which the spring may rest (default 0.5). */
  precision?: number
}

export interface Spring {
  readonly x: number
  readonly y: number
  /** Advances by `dt` seconds; false once at rest (the position is then exactly the target). */
  step(dt: number): boolean
}

const SUB = 1 / 240

export function createSpring(from: Vec, to: Vec, opts: SpringOptions = {}, velocity: Vec = { x: 0, y: 0 }): Spring {
  const k = opts.stiffness ?? 520
  const c = opts.damping ?? 31
  const eps = opts.precision ?? 0.5
  let x = from.x, y = from.y, vx = velocity.x, vy = velocity.y
  let rest = false
  const spring: Spring = {
    get x() { return x },
    get y() { return y },
    step(dt) {
      if (rest) return false
      let left = Math.min(Math.max(dt, 0), 0.1)             // a stalled tab must not explode the integration
      while (left > 1e-9) {
        const h = Math.min(SUB, left)
        vx += (-k * (x - to.x) - c * vx) * h
        vy += (-k * (y - to.y) - c * vy) * h
        x += vx * h
        y += vy * h
        left -= h
      }
      if (Math.hypot(x - to.x, y - to.y) < eps && Math.hypot(vx, vy) < eps * 40) {
        x = to.x; y = to.y; vx = 0; vy = 0; rest = true
        return false
      }
      return true
    },
  }
  return spring
}

/** Runs a spring on animation frames; `onFrame` gets each position. Returns the cancel. */
export function runSpring(spring: Spring, onFrame: (x: number, y: number) => void, done?: () => void): () => void {
  let id = 0
  let last: number | null = null
  let stopped = false
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn: FrameRequestCallback) => setTimeout(() => fn(Date.now()), 16) as unknown as number
  const caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : (h: number) => clearTimeout(h)
  const frame = (t: number) => {
    if (stopped) return
    const dt = last === null ? 1 / 60 : (t - last) / 1000
    last = t
    const moving = spring.step(dt)
    onFrame(spring.x, spring.y)
    if (moving) id = raf(frame)
    else done?.()
  }
  id = raf(frame)
  return () => { stopped = true; caf(id) }
}
