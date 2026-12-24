// Two fake screens in one page whose `CrossingLike` fakes play the real behaviour of gesture-os's cursor crossing with the
// real mouse, so `?crossing=1` shows both sides of `MCrossing` without it. A's right edge touches B's left edge.
//
// Near the shared edge: the hint. Against it for the dwell: a real Pointer Lock on the stage (refused without a click:
// `blocked`, and a click asks again). Locked: `movementX` / `movementY` drive a guest on the other screen, whose presses go
// through gesture-os's `createAirPointer`, so its controls really click. Pushing 30 px back through the edge it came from, or
// Escape, brings the cursor home.
import { createAirPointer, type AirPointer } from 'gesture-os'
import type { CrossingAwayLike, CrossingEdgeLike, CrossingGuestLike, CrossingLike, CrossingStateLike, EdgeLike, GuestEventLike } from 'mastok/handoff'

const ZONE = 90      // px from the edge where the hint starts
const AGAINST = 14   // px from the edge that counts as against it
const PAST = 24      // px beyond the edge still counted as against it (the gap between the two stages)
const BACK = 30      // px pushed back through the entry edge to come home
export const DWELL = 500

export interface FakeScreen {
  id: string
  name: string
  color: string
  host: () => HTMLElement | null
}

type Events = { state: { state: CrossingStateLike; was: CrossingStateLike }; edge: CrossingEdgeLike | null; away: CrossingAwayLike | null; guests: readonly CrossingGuestLike[]; guest: GuestEventLike }

function side(dwell: number) {
  const sets: { [K in keyof Events]: Set<(e: Events[K]) => void> } = { state: new Set(), edge: new Set(), away: new Set(), guests: new Set(), guest: new Set() }
  const emit = <K extends keyof Events>(type: K, v: Events[K]) => sets[type].forEach((f) => f(v))
  let state: CrossingStateLike = 'idle'
  let edge: CrossingEdgeLike | null = null
  let away: CrossingAwayLike | null = null
  let guests: CrossingGuestLike[] = []
  let back = () => {}
  const crossing: CrossingLike = {
    get state() { return state },
    get edge() { return edge },
    get away() { return away },
    dwell,
    guests: () => guests,
    back: () => back(),
    on(type: keyof Events, fn: (e: never) => void) {
      const set = sets[type] as Set<(e: never) => void>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  }
  return {
    crossing,
    get state() { return state },
    get edge() { return edge },
    onBack(fn: () => void) { back = fn },
    setState(next: CrossingStateLike) { if (next === state) return; const was = state; state = next; emit('state', { state, was }) },
    setEdge(next: CrossingEdgeLike | null) { if (next === null && edge === null) return; edge = next; emit('edge', next) },
    setAway(next: CrossingAwayLike | null) { away = next; emit('away', next) },
    setGuest(g: CrossingGuestLike, type: 'enter' | 'move' | 'up' | 'down') {
      guests = [...guests.filter((x) => x.id !== g.id), g]
      emit('guests', guests)
      emit('guest', { type, guest: g })
    },
    dropGuest(id: string) {
      const g = guests.find((x) => x.id === id)
      if (!g) return
      guests = guests.filter((x) => x.id !== id)
      emit('guest', { type: 'leave', guest: g, reason: 'back' })
      emit('guests', guests)
    },
  }
}

export function createCrossingPair(a: FakeScreen, b: FakeScreen, dwell = DWELL): { a: CrossingLike; b: CrossingLike; destroy(): void } {
  type Screen = FakeScreen & { edge: EdgeLike; api: ReturnType<typeof side>; air: AirPointer | null }
  const screens: [Screen, Screen] = [
    { ...a, edge: 'right', api: side(dwell), air: null },
    { ...b, edge: 'left', api: side(dwell), air: null },
  ]
  const other = (s: Screen): Screen => screens[s === screens[0] ? 1 : 0]

  /** The screen whose edge my pointer is near, and whether its dwell may start (it left the edge since it came home). */
  let near: Screen | null = null
  let armed = true
  let timer: ReturnType<typeof setTimeout> | null = null
  let asking: { from: Screen; timeout: ReturnType<typeof setTimeout> } | null = null
  /** Where my cursor is while away: `vx`, `vy` in the other screen's px. */
  let trip: { from: Screen; to: Screen; vx: number; vy: number; down: boolean; button: CrossingGuestLike['button'] } | null = null
  let lastPos = 0.5
  /** A mouse button is held: no dwell runs. */
  let held = false

  const stopTimer = () => { if (timer !== null) clearTimeout(timer); timer = null }
  const idle = () => {
    stopTimer()
    if (!near) return
    near.api.setState('idle')
    near.api.setEdge(null)
    near = null
  }

  const guest = (type: 'enter' | 'move' | 'up' | 'down') => {
    if (!trip) return
    const host = trip.to.host()
    if (!host) return
    const r = host.getBoundingClientRect()
    const x = r.left + Math.min(r.width - 2, Math.max(1, trip.vx))
    const y = r.top + Math.min(r.height - 2, Math.max(1, trip.vy))
    const { from, to } = trip
    const g: CrossingGuestLike = { id: from.id, peer: from.id, name: from.name, color: from.color, edge: to.edge, x, y, down: trip.down, button: trip.button }
    to.air ??= createAirPointer()
    // the pointer is there before the press, and let go before the cursor is drawn up
    to.air.move(x, y)
    if (type === 'down') to.air.down({ button: g.button ?? 'left' })
    else if (type === 'up') to.air.up()
    to.api.setGuest(g, type)
  }

  const lockFailed = () => {
    if (!asking) return
    clearTimeout(asking.timeout)
    const { from } = asking
    asking = null
    if (near === from) from.api.setState('blocked')
  }

  const ask = () => {
    const from = near
    const host = from?.host()
    if (!from || !host || asking || trip) return
    from.api.setState('asking')
    asking = { from, timeout: setTimeout(lockFailed, 1000) }
    try {
      const p = host.requestPointerLock() as unknown as Promise<void> | undefined
      p?.catch(lockFailed)
    } catch {
      lockFailed()
    }
  }

  const leave = (from: Screen) => {
    const to = other(from)
    const h = to.host()
    if (!h) return
    const entry = to.edge === 'left' ? 1 : h.clientWidth - 2
    trip = { from, to, vx: entry, vy: lastPos * h.clientHeight, down: false, button: null }
    stopTimer()
    near = null
    armed = false
    from.api.setState('away')
    from.api.setEdge(null)
    from.api.setAway({ id: from.id, peer: to.id, name: to.name, device: to.id, edge: from.edge, pos: lastPos })
    guest('enter')
  }

  const home = () => {
    if (!trip) return
    const { from, to } = trip
    if (trip.down) to.air?.cancel()
    trip = null
    to.air?.leave()
    to.api.dropGuest(from.id)
    from.api.setState('idle')
    from.api.setAway(null)
    if (document.pointerLockElement) document.exitPointerLock()
  }
  screens.forEach((s) => s.api.onBack(home))

  const move = (e: PointerEvent) => {
    if (!e.isTrusted) return // the air pointer's own events are not my mouse
    held = e.buttons !== 0
    if (trip) {
      const h = trip.to.host()
      if (!h) return
      const w = h.clientWidth
      const past = trip.to.edge === 'left'
      // only as far back as brings the cursor home, so it does not have to travel back after a wild move
      trip.vx = Math.min(past ? w - 2 : w + BACK + 1, Math.max(past ? -BACK - 1 : 1, trip.vx + e.movementX))
      trip.vy = Math.min(h.clientHeight - 2, Math.max(1, trip.vy + e.movementY))
      if (past ? trip.vx < -BACK : trip.vx > w + BACK) home()
      else guest('move')
      return
    }
    aim(e.clientX, e.clientY)
  }
  /** My pointer is here, on no other screen: the edge it is near and its dwell. */
  const aim = (x: number, y: number) => {
    // a pointer on a stage is that stage's; only one in no stage may be just past an edge (the gap is narrower than PAST)
    const boxes = screens.flatMap((s) => {
      const r = s.host()?.getBoundingClientRect()
      return r && y >= r.top && y <= r.bottom ? [{ s, r }] : []
    })
    const under = boxes.filter(({ r }) => x >= r.left && x <= r.right)
    let found: { s: Screen; d: number; pos: number } | null = null
    for (const { s, r } of under.length ? under : boxes) {
      const d = s.edge === 'right' ? r.right - x : x - r.left
      if (d > -PAST && d < ZONE && d < r.width) found = { s, d, pos: (y - r.top) / r.height }
    }
    if (!found || found.d > AGAINST * 2) armed = true
    if (!found) { idle(); return }
    const { s, d, pos } = found
    if (near && near !== s) idle()
    near = s
    lastPos = pos
    const against = d <= AGAINST
    // over and waiting (for the lock or a click), or running: not with a button held, nor just back before leaving the edge
    const waiting = s.api.state === 'ready' || s.api.state === 'blocked' || s.api.state === 'asking'
    const dwelling = against && (waiting || (armed && !held))
    const to = other(s)
    s.api.setEdge({ edge: s.edge, pos, progress: Math.min(1, Math.max(0, 1 - Math.max(0, d) / ZONE)), against, dwelling, target: { device: to.id, peer: to.id, name: to.name } })
    if (!dwelling) {
      stopTimer()
      if (s.api.state !== 'asking') s.api.setState('near')
    } else if (s.api.state === 'near' || s.api.state === 'idle') {
      s.api.setState('near')
      if (timer === null) timer = setTimeout(() => { timer = null; near?.api.setState('ready'); ask() }, dwell)
    }
  }
  const press = (e: PointerEvent) => {
    if (!e.isTrusted) return
    if (trip) {
      e.preventDefault()
      trip.down = true
      trip.button = e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left'
      guest('down')
    } else if (near && near.api.state === 'blocked') ask()
    else { held = true; aim(e.clientX, e.clientY) }
  }
  const release = (e: PointerEvent) => {
    if (!e.isTrusted) return
    held = e.buttons !== 0
    if (!trip) { if (near) aim(e.clientX, e.clientY); return }
    if (!trip.down) return
    trip.down = false
    trip.button = null
    guest('up')
  }
  const changed = () => {
    if (asking && document.pointerLockElement === asking.from.host()) {
      clearTimeout(asking.timeout)
      const { from } = asking
      asking = null
      leave(from)
    } else if (trip && !document.pointerLockElement) home() // Escape: the browser lets the pointer go itself
  }
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') home() }

  document.addEventListener('pointermove', move, true)
  document.addEventListener('pointerdown', press, true)
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointerlockchange', changed)
  document.addEventListener('pointerlockerror', lockFailed)
  window.addEventListener('keydown', key)

  return {
    a: screens[0].api.crossing,
    b: screens[1].api.crossing,
    destroy() {
      home()
      stopTimer()
      if (asking) clearTimeout(asking.timeout)
      document.removeEventListener('pointermove', move, true)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('pointerup', release, true)
      document.removeEventListener('pointerlockchange', changed)
      document.removeEventListener('pointerlockerror', lockFailed)
      window.removeEventListener('keydown', key)
      screens.forEach((s) => s.air?.destroy())
    },
  }
}
