/*
 * `?air=mouse|hands`: an air pointer on any page of the playground. A clear shield over the page takes the real mouse, so
 * that nothing below ever hears it, and the air pointer acts under the shield with synthetic events.
 *
 *   mouse   the mouse moves the pointer and its buttons are the press: what a drag does can be tried.
 *   hands   a drawn hand makes the L of the viewfinder and aims at the mouse in a closed loop; a press of the mouse button
 *           lowers the index, which is the viewfinder's click. Shift: two fingers.
 *
 * Needs a gesture-os with `createAirPointer` in the playground's node_modules (the release after 0.9.0-rc.9, or a local
 * build of it). `window.__air` drives it from a script (`drive-air.cjs`).
 */
import { createApp, reactive } from 'vue'
import { createAirPointer, type AirPointer, type Button } from 'gesture-os'
import { createHands } from 'gesture-os/hands'
import type { HandsLike } from 'mastok/hands'
import AirCursor from './AirCursor.vue'
import { aiming, teardownHand, type HandPose } from './hand'

export interface AirHook {
  mode: 'mouse' | 'hands'
  pointer: AirPointer
  hands: HandsLike
  /** Brings the cursor to a client point. Hands: within 4 px, or rejects after 3 s. */
  aimAt(x: number, y: number): Promise<void>
  /** A tap where the cursor is. Hands: the index lowered, never `pointer.down`. */
  click(opts?: { button?: Button; shift?: boolean }): Promise<void>
  /** Mouse mode only: holds the button down, and lets it go. */
  press(opts?: { button?: Button; shift?: boolean }): void
  release(): void
}

declare global {
  interface Window { __air?: AirHook }
}

const BUTTONS: Button[] = ['left', 'middle', 'right']
const FRAME_MS = 50
const AIM_PX = 4

export function mountAir(value: string): void {
  const mode = value === 'hands' ? 'hands' : 'mouse'

  const shield = document.createElement('div')
  shield.className = 'air-shield'
  shield.setAttribute('data-gos-no-air', '')
  shield.style.cssText = `position:fixed;inset:0;z-index:2147483647;touch-action:none;user-select:none;cursor:${mode === 'mouse' ? 'none' : 'crosshair'}`
  document.body.appendChild(shield)

  // The page must behave as if there were no shield: gesture-os asks the document what is under a point (drag and drop).
  const realAll = document.elementsFromPoint.bind(document)
  const under = (x: number, y: number): Element[] => realAll(x, y).filter((el) => el !== shield)
  document.elementsFromPoint = under
  document.elementFromPoint = (x, y) => under(x, y)[0] ?? null

  const air = createAirPointer({ slop: 8, document: { elementFromPoint: (x, y) => under(x, y)[0] ?? null } })

  // ---- what moves the cursor

  const finder = reactive({ active: false, x: 0.5, y: 0.5, two: false })
  const screen = () => ({ width: innerWidth, height: innerHeight })
  let hands: HandsLike
  let hook: AirHook
  let onMouse: (e: PointerEvent) => void

  if (mode === 'mouse') {
    hands = { finder, on: () => () => {}, pose: () => null, poses: () => ({ hand: null, offhand: null }), wall: () => null, dominant: 'auto' }
    const at = (x: number, y: number) => {
      finder.active = true
      finder.x = x / innerWidth
      finder.y = y / innerHeight
      air.move(x, y)
    }
    onMouse = (e) => {
      if (e.type === 'pointercancel') return air.cancel()
      finder.two = e.shiftKey
      at(e.clientX, e.clientY)
      const button = BUTTONS[e.button]
      if (e.type === 'pointerdown' && button) {
        shield.setPointerCapture(e.pointerId)
        air.down({ button, mods: { shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey } })
      } else if (e.type === 'pointerup') air.up()
    }
    hook = {
      mode, pointer: air, hands,
      aimAt: async (x, y) => at(x, y),
      click: async (o = {}) => { air.down({ button: o.button, mods: { shift: o.shift } }); air.up() },
      press: (o = {}) => air.down({ button: o.button, mods: { shift: o.shift } }),
      release: () => air.up(),
    }
    const gone = () => { air.leave(); finder.active = false }
    document.documentElement.addEventListener('mouseleave', (e) => { if (e.isTrusted) gone() })
    addEventListener('blur', gone)
  } else {
    const real = createHands({ pointer: air, screen })
    real.use('finder')
    hands = real
    const target = { x: innerWidth / 2, y: innerHeight / 2 }
    const hand = { x: 0.5, y: 0.5, yaw: 0, pitch: 0 }
    let gone = false
    let two = false
    let lowered = 0 // frames left with the index down
    let done: (() => void)[] = []
    const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
    const waiting = new Set<() => void>() // checked after each frame

    setInterval(() => {
      const pose: HandPose = lowered > 0 ? 'Ldown' : two ? 'L2' : 'L'
      const points = aiming(teardownHand(hand.x, hand.y, pose), hand.yaw, hand.pitch)
      real.push({ t: performance.now(), aspect: 1, mirror: false, hands: gone ? [] : [{ points: points as never, handedness: 'right' }] })
      if (lowered > 0) {
        if (--lowered === 0) { done.forEach((f) => f()); done = [] }
      } else if (real.finder.active) {
        // Closed loop: a share of what is left, never the inverse of the viewfinder's formula (the turns are smoothed).
        const ex = target.x / innerWidth - real.finder.x
        const ey = target.y / innerHeight - real.finder.y
        hand.yaw = clamp(hand.yaw + ex * 40 * 0.2, -60, 60)
        hand.pitch = clamp(hand.pitch + ey * 29 * 0.2, -45, 45)
        hand.x = clamp(hand.x + ex * 0.05, 0.25, 0.75)
        hand.y = clamp(hand.y + ey * 0.05, 0.25, 0.75)
      }
      waiting.forEach((f) => f())
    }, FRAME_MS)

    const click = (shift = false) => new Promise<void>((resolve) => {
      two = shift
      // Two fingers are read a few frames before the index goes down, so the click knows it has two.
      const lower = () => { lowered = 4; done.push(() => { two = false; resolve() }) }
      if (shift) setTimeout(lower, FRAME_MS * 5)
      else lower()
    })
    onMouse = (e) => {
      gone = false
      if (e.type === 'pointercancel') return
      target.x = e.clientX
      target.y = e.clientY
      if (e.type === 'pointerdown' && e.button === 0 && lowered === 0) void click(e.shiftKey)
    }
    document.documentElement.addEventListener('mouseleave', (e) => { if (e.isTrusted) gone = true })
    addEventListener('blur', () => { gone = true })
    hook = {
      mode, pointer: air, hands,
      aimAt: (x, y) => new Promise((resolve, reject) => {
        gone = false
        target.x = x
        target.y = y
        const limit = performance.now() + 3000
        let good = 0
        const check = () => {
          const d = Math.hypot(real.finder.x * innerWidth - x, real.finder.y * innerHeight - y)
          // Two frames in a row: a pass through the point on the way past it does not count.
          good = real.finder.active && d < AIM_PX ? good + 1 : 0
          if (good < 2 && performance.now() < limit) return
          waiting.delete(check)
          if (good >= 2) resolve()
          else reject(new Error(`aimAt(${x}, ${y}): still ${Math.round(d)} px away after 3 s`))
        }
        waiting.add(check)
      }),
      click: (o = {}) => click(o.shift),
      press: () => { throw new Error('press() is for ?air=mouse') },
      release: () => { throw new Error('release() is for ?air=mouse') },
    }
  }

  // Registered before the page is mounted, in the capture phase of the window: the page's own "press outside" listeners
  // must never hear the real mouse either. The shield's compatibility events stop here too.
  const real = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave',
    'mousedown', 'mousemove', 'mouseup', 'mouseover', 'mouseout', 'click', 'dblclick', 'auxclick', 'contextmenu']
  for (const type of real) {
    window.addEventListener(type, (e) => {
      if (!e.isTrusted || e.target !== shield) return
      e.stopImmediatePropagation()
      if (type === 'pointerdown' || type === 'contextmenu') e.preventDefault()
      if (type === 'pointerdown' || type === 'pointermove' || type === 'pointerup' || type === 'pointercancel') onMouse(e as PointerEvent)
    }, true)
  }

  const host = document.createElement('div')
  document.body.appendChild(host)
  createApp(AirCursor, { mode, air, hands }).mount(host)
  window.__air = hook
}
