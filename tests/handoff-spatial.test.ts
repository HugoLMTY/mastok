import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineComponent, effectScope, h, nextTick, ref as ref_ } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MHandoff,
  MHandoffArrive,
  MHandoffCard,
  MHandoffEdges,
  MHandoffPairing,
  MHandoffRipple,
  MHandoffSpatial,
  bindHandoffFeedback,
  bindLayoutSpatial,
  createHandoffDrag,
  createSpring,
  handoffFeedback,
  rippleFrom,
  shouldDistort,
  useHandoffArrival,
  useHandoffPairing,
  type AimLike,
  type DoneEventLike,
  type HandoffLike,
  type IncomingLike,
  type LayoutLike,
  type NeighbourLike,
  type PairingEventLike,
  type PairingProposalLike,
  type PairingSpatialLike,
  type ReceivedEventLike,
  type TransferResultLike,
} from '../src/handoff'

// ---- fakes -------------------------------------------------------------------------------------------------------

const aimOf = (extra: Partial<AimLike> = {}): AimLike => ({
  at: { x: 100, y: 80 }, edge: null, pos: 0.5, progress: 0, target: null, mode: 'move', velocity: { x: 0, y: 0 }, ...extra,
})
const aimedAt = (extra: Partial<AimLike> = {}) =>
  aimOf({ at: { x: 780, y: 300 }, edge: 'right', pos: 0.5, progress: 0.6, target: { device: 'd1', peer: 'p1', name: 'Tablette' }, ...extra })
const incomingOf = (extra: Partial<IncomingLike> = {}): IncomingLike => ({
  id: 'i1', from: { peer: 'p2', name: 'Léa' }, edge: 'left', pos: 0.25, progress: 0.5, mode: 'move', kind: 'board', image: null, ...extra,
})
/** Screen A (this one in the tests) and screen B side by side: B is placed at the right of A unless `over` says otherwise. */
const proposalOf = (extra: Partial<PairingProposalLike> = {}): PairingProposalLike => ({
  id: 'p1',
  from: { device: 'a', peer: 'pa', name: 'Écran A' },
  to: { device: 'b', peer: 'pb', name: 'Écran B' },
  edge: 'right',
  entryEdge: 'left',
  rects: { a: { x: 0, y: 0, width: 300, height: 200 }, b: { x: 300, y: 0, width: 150, height: 200 } },
  moves: null,
  ...extra,
})
const OK: TransferResultLike = { ok: true, id: 'x', mode: 'move' }

/** A spatial controller made of plain objects: emitters for aim / incoming / drop, spies on start / move / end / cancel. */
function fakeSpatial(neighbours: NeighbourLike[] = [], opts: { pairing?: { self: string } } = {}) {
  const sets = { aim: new Set<(v: AimLike | null) => void>(), incoming: new Set<(v: IncomingLike | null) => void>(), drop: new Set<(e: any) => void>(), pairing: new Set<(e: PairingEventLike) => void>() }
  let pairing: PairingProposalLike | null = null
  let list = neighbours
  const start = vi.fn((..._a: unknown[]) => true)
  const move = vi.fn((..._a: unknown[]) => {})
  const end = vi.fn(async (..._a: unknown[]): Promise<TransferResultLike | null> => null)
  const cancel = vi.fn()
  const acceptPairing = vi.fn((_id: string) => true)
  const declinePairing = vi.fn((_id: string) => true)
  const spatial = {
    start, move, end, cancel,
    neighbours: () => list,
    // the pairing members exist only when asked: an older library has none of them
    ...(opts.pairing
      ? {
          acceptPairing: acceptPairing,
          declinePairing: declinePairing,
          entered: vi.fn(() => true),
          screens: () => [{ device: opts.pairing!.self, self: true }, { device: 'other', self: false }],
        }
      : {}),
    on(type: 'aim' | 'incoming' | 'drop' | 'pairing', fn: (v: never) => void) {
      const set = sets[type] as Set<unknown>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  }
  // a getter, so `spatial.pairing` follows the controller (a spread would copy its value)
  if (opts.pairing) Object.defineProperty(spatial, 'pairing', { get: () => pairing, enumerable: true })
  return {
    spatial: spatial as never,
    start, move, end, cancel, acceptPairing, declinePairing,
    /** What the controller does on a pairing event: `proposed` also becomes `spatial.pairing`, an end clears it. */
    pairingEvent(e: PairingEventLike) {
      if (e.phase === 'proposed') pairing = e
      else if (e.phase !== 'exit') pairing = null
      sets.pairing.forEach((f) => f(e))
    },
    setPairing(p: PairingProposalLike | null) { pairing = p },
    raw: spatial,
    setNeighbours(n: NeighbourLike[]) { list = n },
    aim: (a: AimLike | null) => sets.aim.forEach((f) => f(a)),
    incoming: (i: IncomingLike | null) => sets.incoming.forEach((f) => f(i)),
    /** What the controller does on a release: `aim: null` THEN `drop`, in the same tick. */
    release(result: TransferResultLike | null, aim: AimLike | null = null) {
      sets.aim.forEach((f) => f(null))
      sets.drop.forEach((f) => f({ result, aim, velocity: { x: 0, y: 0 } }))
    },
    /** A cancel: `aim: null` and no `drop`. */
    cancelled() { sets.aim.forEach((f) => f(null)) },
    listeners: () => sets.aim.size + sets.incoming.size + sets.drop.size + sets.pairing.size,
    pairingListeners: () => sets.pairing.size,
  }
}

/** A handoff made of plain objects with the events the spatial pieces read. */
function fakeHandoff() {
  const sets = { received: new Set<(e: ReceivedEventLike) => void>(), sent: new Set<(e: DoneEventLike) => void>(), transfer: new Set<(e: never) => void>(), targets: new Set<(e: never) => void>() }
  const send = vi.fn(async (_t: string, _o?: unknown): Promise<TransferResultLike> => OK)
  const handoff = {
    targets: () => [{ id: 'a', name: 'Écran a', kind: 'own' }],
    send,
    cancel: vi.fn(),
    on(type: string, fn: (e: never) => void) {
      const set = (sets as unknown as Record<string, Set<unknown>>)[type]!
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as HandoffLike
  return {
    handoff, send,
    received: (via?: ReceivedEventLike['via']) => sets.received.forEach((f) => f({ id: 't1', mode: 'move', peer: { id: 'z', name: 'Tablette', kind: 'own' }, kind: 'board', ...(via ? { via } : {}) })),
    listeners: () => sets.received.size + sets.sent.size + sets.transfer.size + sets.targets.size,
    /** Any event of this kind of transfer: `sent` (the source) or `received` (the target). */
    done: (type: 'sent' | 'received', extra: Partial<DoneEventLike> = {}) =>
      sets[type].forEach((f) => f({ id: 't1', mode: 'move', peer: { id: 'z', name: 'Tablette', kind: 'own' }, kind: 'board', ...extra })),
  }
}

// ---- environment ---------------------------------------------------------------------------------------------------

interface AnimCall { el: Element; frames: Keyframe[]; opts: KeyframeAnimationOptions }
let animCalls: AnimCall[] = []
let wrappers: VueWrapper[] = []
let reducedMotion = false
let originalAnimate: unknown
let originalMatchMedia: unknown

const stubEnv = () => {
  animCalls = []
  originalAnimate = (HTMLElement.prototype as any).animate
  ;(HTMLElement.prototype as any).animate = function (this: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) {
    animCalls.push({ el: this, frames, opts })
    return { cancel: vi.fn() }
  }
  originalMatchMedia = window.matchMedia
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduced-motion') ? reducedMotion : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })) as never
}
const setNavigator = (name: string, value: unknown) => Object.defineProperty(navigator, name, { value, configurable: true, writable: true })

beforeEach(() => {
  vi.useFakeTimers()
  reducedMotion = false
  setNavigator('hardwareConcurrency', 8)
  stubEnv()
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  ;(HTMLElement.prototype as any).animate = originalAnimate
  window.matchMedia = originalMatchMedia as never
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** A host box of 800 x 600 for the components to live in. */
const host = () => {
  const el = document.createElement('div')
  Object.defineProperty(el, 'clientWidth', { value: 800 })
  Object.defineProperty(el, 'clientHeight', { value: 600 })
  document.body.append(el)
  return el
}
const mountIn = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}, box = host()) => {
  const w = mount(comp, { props, slots, attachTo: box }) as VueWrapper<any>
  // the pieces measure their parent: with `attachTo`, that is the wrapper element VTU adds inside the box
  const parent = w.element.parentElement
  if (parent && parent !== box) {
    Object.defineProperty(parent, 'clientWidth', { value: 800 })
    Object.defineProperty(parent, 'clientHeight', { value: 600 })
  }
  wrappers.push(w)
  return w
}
const tick = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await nextTick() }
const sentAim = (): AimLike => aimedAt()

// ---- the card ------------------------------------------------------------------------------------------------------

describe('MHandoffCard', () => {
  it('is shown from the first aim and hidden after the drop', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    const el = w.element as HTMLElement
    expect(el.dataset.state).toBe('idle')
    s.aim(aimOf())
    expect(el.dataset.state).toBe('drag')
    s.aim(aimOf({ at: { x: 300, y: 200 } }))
    expect(el.dataset.state).toBe('drag')
    s.release(OK, sentAim())
    expect(el.dataset.state).toBe('sent')
    await tick(400)
    expect(el.dataset.state).toBe('idle')
  })

  it('follows the pointer by writing the transform of the same element, with no re-render', async () => {
    const s = fakeSpatial()
    let renders = 0
    const w = mountIn(MHandoffCard, { spatial: s.spatial }, { default: () => { renders++; return h('i') } })
    const el = w.element as HTMLElement
    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    await nextTick()
    const r = renders
    // 160 px wide, 800 x 600 host -> 120 px high: the card is centred on the pointer
    expect(el.style.transform).toBe('translate3d(20px, 20px, 0)')
    expect(el.style.width).toBe('160px')
    expect(el.style.height).toBe('120px')
    s.aim(aimOf({ at: { x: 300, y: 200 } }))
    s.aim(aimOf({ at: { x: 340, y: 210 } }))
    await nextTick()
    expect(w.element).toBe(el)
    expect(el.style.transform).toBe('translate3d(260px, 150px, 0)')
    expect(renders).toBe(r)
  })

  it('tilts with the velocity (not under reduced motion)', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    s.aim(aimOf({ velocity: { x: 0.5, y: 0 } }))
    expect((w.find('.mh-card__tilt').element as HTMLElement).style.transform).toBe('rotate(5deg)')
    s.aim(aimOf({ velocity: { x: -9, y: 0 } }))
    expect((w.find('.mh-card__tilt').element as HTMLElement).style.transform).toBe('rotate(-10deg)')
    const r = mountIn(MHandoffCard, { spatial: s.spatial, reduced: true })
    s.aim(aimOf({ velocity: { x: 0.5, y: 0 } }))
    expect((r.find('.mh-card__tilt').element as HTMLElement).style.transform).toBe('')
  })

  it('shows the thumbnail or the slot, and a copy badge in copy mode only', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial, image: 'data:image/png;base64,AAAA' })
    s.aim(aimOf())
    await nextTick()
    expect(w.find('img').attributes('src')).toBe('data:image/png;base64,AAAA')
    expect(w.find('.mh-card__badge').exists()).toBe(false)
    s.aim(aimOf({ mode: 'copy' }))
    await nextTick()
    expect(w.find('.mh-card__badge').exists()).toBe(true)
    expect(w.find('.mh-card__badge svg').exists()).toBe(true)
    s.aim(aimOf({ mode: 'move' }))
    await nextTick()
    expect(w.find('.mh-card__badge').exists()).toBe(false)
    const c = mountIn(MHandoffCard, { spatial: s.spatial }, { default: () => h('b', { class: 'custom' }, 'x') })
    expect(c.find('.custom').exists()).toBe(true)
  })

  it('leaves through the edge on a successful drop: towards it, beyond it', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    const el = w.element as HTMLElement
    s.aim(aimedAt())
    s.release(OK, aimedAt())
    expect(el.dataset.state).toBe('sent')
    // right edge at pos 0.5 -> (800, 300), pushed 72 px out, minus half the card
    expect(el.style.transform).toBe('translate3d(792px, 240px, 0)')
    expect(el.style.transition).toContain('transform')
    const last = animCalls.at(-1)!
    expect(last.frames.at(-1)).toMatchObject({ opacity: 0 })
    await tick(400)
    expect(el.dataset.state).toBe('idle')
  })

  it('springs back to the grab point on a null drop', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    const el = w.element as HTMLElement
    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    s.aim(aimOf({ at: { x: 500, y: 300 } }))
    s.release(null, aimOf({ at: { x: 500, y: 300 } }))
    expect(el.dataset.state).toBe('back')
    await tick(48)
    const mid = el.style.transform
    expect(mid).not.toBe('translate3d(420px, 240px, 0)')
    expect(mid).not.toBe('translate3d(20px, 20px, 0)')
    await tick(500)
    expect(el.style.transform).toBe('translate3d(20px, 20px, 0)')
    await tick(300)
    expect(el.dataset.state).toBe('idle')
  })

  it('springs back on a failed send and on a cancel (no drop)', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    const el = w.element as HTMLElement
    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    s.aim(aimedAt())
    s.release({ ok: false, id: null, reason: 'refused' }, aimedAt())
    expect(el.dataset.state).toBe('back')
    await tick(800)
    expect(el.dataset.state).toBe('idle')

    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    s.aim(aimOf({ at: { x: 400, y: 80 } }))
    s.cancelled()
    expect(el.dataset.state).toBe('drag')          // a cancel is told by the missing drop: the microtask decides
    await Promise.resolve()
    expect(el.dataset.state).toBe('back')
    await tick(500)
    expect(el.style.transform).toBe('translate3d(20px, 20px, 0)')
    await tick(300)
    expect(el.dataset.state).toBe('idle')
  })

  it('under reduced motion: no travel, a fade in place', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial, reduced: true })
    const el = w.element as HTMLElement
    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    s.aim(aimOf({ at: { x: 500, y: 300 } }))
    s.release(null, aimOf({ at: { x: 500, y: 300 } }))
    await tick(50)
    expect(el.style.transform).toBe('translate3d(420px, 240px, 0)')
    expect(animCalls.at(-1)!.frames.every((f) => !('transform' in f))).toBe(true)
    await tick(300)
    expect(el.dataset.state).toBe('idle')
    s.aim(aimedAt())
    s.release(OK, aimedAt())
    expect(el.style.transform).toBe('translate3d(700px, 240px, 0)')   // it did not go to the edge
  })

  it('a new drag during the spring-back takes over', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    const el = w.element as HTMLElement
    s.aim(aimOf({ at: { x: 100, y: 80 } }))
    s.aim(aimOf({ at: { x: 500, y: 300 } }))
    s.release(null)
    await tick(30)
    s.aim(aimOf({ at: { x: 200, y: 200 } }))
    expect(el.dataset.state).toBe('drag')
    await tick(500)
    expect(el.dataset.state).toBe('drag')
    expect(el.style.transform).toBe('translate3d(120px, 140px, 0)')
  })

  it('unsubscribes on unmount', () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffCard, { spatial: s.spatial })
    expect(s.listeners()).toBe(2)
    w.unmount()
    wrappers = []
    expect(s.listeners()).toBe(0)
  })
})

describe('createSpring', () => {
  it('settles on the target in about 300 ms, exactly', () => {
    const sp = createSpring({ x: 400, y: 200 }, { x: 0, y: 0 })
    let t = 0
    while (sp.step(1 / 60)) t += 1 / 60
    expect(t).toBeGreaterThan(0.15)
    expect(t).toBeLessThan(0.5)
    expect(sp.x).toBe(0)
    expect(sp.y).toBe(0)
  })
})

// ---- the edges -----------------------------------------------------------------------------------------------------

const N = (edge: NeighbourLike['edge'], peer: string | null, extra: Partial<NeighbourLike> = {}): NeighbourLike =>
  ({ device: `d-${edge}`, edge, from: 0.2, to: 0.8, peer, name: `Écran ${edge}`, ...extra })
const edgeEl = (w: VueWrapper<any>, e: string) => w.find(`.mh-edge--${e}`)

describe('MHandoffEdges', () => {
  it('shows resting marks only for online neighbours, only while a drag is on', async () => {
    const s = fakeSpatial([N('left', 'p1'), N('right', null), N('top', 'p2', { from: 0.1, to: 0.4 })])
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    expect(w.findAll('.mh-edge__mark')).toHaveLength(0)
    expect(w.attributes('data-drag')).toBeUndefined()
    s.aim(aimOf())
    await nextTick()
    expect(w.attributes('data-drag')).toBe('')
    expect(edgeEl(w, 'left').findAll('.mh-edge__mark')).toHaveLength(1)
    expect(edgeEl(w, 'right').findAll('.mh-edge__mark')).toHaveLength(0)   // offline: no mark
    expect(edgeEl(w, 'bottom').findAll('.mh-edge__mark')).toHaveLength(0)  // nothing placed there
    const top = edgeEl(w, 'top').find('.mh-edge__mark').element as HTMLElement
    expect(top.style.getPropertyValue('--mh-from')).toBe('0.1')
    expect(top.style.getPropertyValue('--mh-to')).toBe('0.4')
    s.aim(null)
    await nextTick()
    expect(w.findAll('.mh-edge__mark')).toHaveLength(0)
    expect(w.attributes('data-drag')).toBeUndefined()
  })

  it('glows on the aimed edge at the position and with the intensity of the aim, and names the screen', async () => {
    const s = fakeSpatial([N('right', 'p1')])
    let renders = 0
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    s.aim(aimedAt({ pos: 0.3, progress: 0.6 }))
    await nextTick()
    const right = edgeEl(w, 'right')
    expect(right.find('.mh-glow:not(.mh-glow--in)').classes()).toContain('is-on')
    expect((right.element as HTMLElement).style.getPropertyValue('--mh-pos')).toBe('0.3')
    expect((right.element as HTMLElement).style.getPropertyValue('--mh-progress')).toBe('0.6')
    expect(right.find('.mh-edge__label').text()).toBe('Vers Tablette')
    expect(right.find('.mh-edge__label').classes()).toContain('is-on')
    expect(edgeEl(w, 'left').find('.mh-glow').classes()).not.toContain('is-on')

    // a move on the same edge only writes the variables: the label node and the text stay
    const label = right.find('.mh-edge__label').element
    s.aim(aimedAt({ pos: 0.7, progress: 0.95 }))
    expect((right.element as HTMLElement).style.getPropertyValue('--mh-pos')).toBe('0.7')
    expect((right.element as HTMLElement).style.getPropertyValue('--mh-progress')).toBe('0.95')
    expect(right.find('.mh-edge__label').element).toBe(label)
    void renders

    // outside the zone, or an edge with nobody behind it: no glow
    s.aim(aimOf({ edge: 'right', progress: 0.4, target: null }))
    await nextTick()
    expect(right.find('.mh-glow').classes()).not.toContain('is-on')
    s.aim(aimedAt())
    await nextTick()
    s.aim(null)
    await nextTick()
    expect(right.find('.mh-glow').classes()).not.toContain('is-on')
    expect(right.find('.mh-edge__label').classes()).not.toContain('is-on')
  })

  it('uses its own text for the label, and takes the colour as a variable', async () => {
    const s = fakeSpatial([N('right', 'p1')])
    const w = mountIn(MHandoffEdges, { spatial: s.spatial, color: 'rebeccapurple', texts: { edgeTo: 'To {name}' } })
    s.aim(aimedAt())
    await nextTick()
    expect(w.find('.mh-edge__label.is-on').text()).toBe('To Tablette')
    expect((w.element as HTMLElement).style.getPropertyValue('--mh-glow')).toBe('rebeccapurple')
  })

  it('does not aim while the pointer is over a chip of the band (the chip wins)', async () => {
    const f = fakeHandoff()
    const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.y < 10 ? 'a' : null), escape: false })
    const s = fakeSpatial([N('right', 'p1')])
    const w = mountIn(MHandoffEdges, { spatial: s.spatial, drag })
    drag.start({ x: 0, y: 500 })
    s.aim(aimedAt())
    await nextTick()
    expect(w.find('.mh-edge--right .mh-glow').classes()).toContain('is-on')
    drag.move({ x: 0, y: 5 })                       // on a chip
    await nextTick()
    expect(w.find('.mh-edge--right .mh-glow').classes()).not.toContain('is-on')
    drag.move({ x: 0, y: 500 })
    await nextTick()
    expect(w.find('.mh-edge--right .mh-glow').classes()).toContain('is-on')
    drag.dispose()
  })

  it('target side: the card of a note says a note is coming', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    s.incoming(incomingOf({ kind: 'note' }))
    await nextTick()
    expect(w.find('.mh-in__name').text()).toBe('Léa envoie une note')
    s.incoming(incomingOf({ kind: 'note', mode: 'copy' }))
    await nextTick()
    expect(w.find('.mh-in__name').text()).toBe('Léa copie une note')
  })

  it('target side: lights my edge at incoming.pos and shows the card with the thumbnail and the sender', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    const card = w.find('.mh-in')
    expect(card.attributes('data-on')).toBeUndefined()
    s.incoming(incomingOf({ image: 'data:image/png;base64,BBBB' }))
    await nextTick()
    expect(card.attributes('data-on')).toBe('')
    expect(card.attributes('data-edge')).toBe('left')
    expect(card.find('img').attributes('src')).toBe('data:image/png;base64,BBBB')
    expect(card.find('.mh-in__name').text()).toBe('Léa envoie une vue')
    expect(card.find('.mh-in__badge').exists()).toBe(false)
    expect((card.element as HTMLElement).style.getPropertyValue('--mh-pos')).toBe('0.25')
    expect((card.element as HTMLElement).style.getPropertyValue('--mh-progress')).toBe('0.5')
    const glow = edgeEl(w, 'left').find('.mh-glow--in')
    expect(glow.classes()).toContain('is-on')
    expect((glow.element as HTMLElement).style.getPropertyValue('--mh-pos')).toBe('0.25')

    // progress grows: only variables change
    const img = card.find('img').element
    s.incoming(incomingOf({ progress: 0.9, image: 'data:image/png;base64,BBBB' }))
    expect((card.element as HTMLElement).style.getPropertyValue('--mh-progress')).toBe('0.9')
    expect((glow.element as HTMLElement).style.getPropertyValue('--mh-progress')).toBe('0.9')
    expect(card.find('img').element).toBe(img)

    s.incoming(null)
    await nextTick()
    expect(card.attributes('data-on')).toBeUndefined()
    expect(glow.classes()).not.toContain('is-on')
  })

  it('target side: a plain card without a thumbnail, and the copy wording and badge', async () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    s.incoming(incomingOf({ edge: 'top', mode: 'copy' }))
    await nextTick()
    const card = w.find('.mh-in')
    expect(card.attributes('data-edge')).toBe('top')
    expect(card.find('img').exists()).toBe(false)
    expect(card.find('.mh-in__face').exists()).toBe(true)
    expect(card.find('.mh-in__badge svg').exists()).toBe(true)
    expect(card.find('.mh-in__name').text()).toBe('Léa copie une vue')
  })

  it('reduced motion: the class that removes travel and growth', () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffEdges, { spatial: s.spatial, reduced: true })
    expect(w.classes()).toContain('mh-edges--reduced')
    reducedMotion = true
    const system = mountIn(MHandoffEdges, { spatial: s.spatial })
    expect(system.classes()).toContain('mh-edges--reduced')
  })

  it('unsubscribes on unmount', () => {
    const s = fakeSpatial()
    const w = mountIn(MHandoffEdges, { spatial: s.spatial })
    expect(s.listeners()).toBe(2)
    w.unmount()
    wrappers = []
    expect(s.listeners()).toBe(0)
  })
})

// ---- the ripple ----------------------------------------------------------------------------------------------------

const box = () => {
  const el = host()
  el.style.position = 'relative'
  return el
}

describe('rippleFrom', () => {
  it('starts from the point of passage on the edge, and cleans up', async () => {
    const el = box()
    const r = rippleFrom(el, { edge: 'right', pos: 0.25, reduced: false })
    const layer = el.querySelector('.mh-ripple') as HTMLElement
    expect(layer.dataset.origin).toBe('100 25')
    expect(layer.dataset.edge).toBe('right')
    expect(layer.dataset.mode).toBe('wave')
    const ring = layer.querySelector('.mh-ripple__ring') as HTMLElement
    expect(ring.style.left).toBe('100%')
    expect(ring.style.top).toBe('25%')
    // the ring covers the farthest corner: sqrt(800^2 + 450^2) ~ 918 -> a box of 2 x 918
    expect(parseInt(ring.style.width)).toBeGreaterThan(1800)
    const grows = animCalls.filter((c) => (c.el as HTMLElement).className.includes('mh-ripple__ring'))
    expect(grows.length).toBe(2)                                             // the lead ring and its trail
    expect(grows[0]!.frames[0]).toMatchObject({ transform: 'scale(0.03)' })
    expect(grows[0]!.frames.at(-1)).toMatchObject({ transform: 'scale(1)', opacity: 0 })
    expect(grows[0]!.opts.duration).toBe(900)
    await tick(1200)
    expect(el.querySelector('.mh-ripple')).toBeNull()
    await expect(r.finished).resolves.toBeUndefined()
  })

  it('starts from the centre with no edge, and can be cancelled', () => {
    const el = box()
    const r = rippleFrom(el, { reduced: false, duration: 500 })
    expect((el.querySelector('.mh-ripple') as HTMLElement).dataset.origin).toBe('50 50')
    expect(animCalls.find((c) => (c.el as HTMLElement).className === 'mh-ripple__ring')!.opts.duration).toBe(500)
    r.cancel()
    expect(el.querySelector('.mh-ripple')).toBeNull()
  })

  it('under reduced motion: a soft wash that fades, nothing travels', async () => {
    const el = box()
    rippleFrom(el, { edge: 'left', pos: 0.5, reduced: true, content: el, distort: 'on' })
    const layer = el.querySelector('.mh-ripple') as HTMLElement
    expect(layer.dataset.mode).toBe('fade')
    expect(layer.querySelector('.mh-ripple__ring')).toBeNull()
    expect(layer.querySelector('.mh-ripple__wash')).not.toBeNull()
    expect(animCalls.every((c) => c.frames.every((f) => !('transform' in f)))).toBe(true)
    expect(el.style.filter).toBe('')                                           // no distortion either
    await tick(1200)
    expect(el.querySelector('.mh-ripple')).toBeNull()
  })

  it('follows the system setting when nothing is forced', () => {
    reducedMotion = true
    const el = box()
    rippleFrom(el, { edge: 'left' })
    expect((el.querySelector('.mh-ripple') as HTMLElement).dataset.mode).toBe('fade')
  })

  describe('distort', () => {
    const run = async (distort: 'auto' | 'on' | 'off', reduced = false) => {
      const el = box()
      const content = document.createElement('div')
      content.style.filter = 'none'
      el.append(content)
      rippleFrom(el, { edge: 'left', pos: 0.5, distort, reduced, content })
      return { el, content }
    }
    it('on: filters the content with an SVG turbulence + displacement for the duration, then restores it', async () => {
      const { el, content } = await run('on')
      expect(content.style.filter).toMatch(/^url\(#mh-liquid-\d+\)$/)
      expect(el.querySelector('feTurbulence')).not.toBeNull()
      expect(el.querySelector('feDisplacementMap')).not.toBeNull()
      await tick(300)
      expect(Number(el.querySelector('feDisplacementMap')!.getAttribute('scale'))).toBeGreaterThan(0)
      await tick(1200)
      expect(content.style.filter).toBe('none')
      expect(el.querySelector('feTurbulence')).toBeNull()
    })
    it('off: never', async () => {
      const { content } = await run('off')
      expect(content.style.filter).toBe('none')
    })
    it('auto: skipped on few cores, on a coarse pointer and with a data saver; used otherwise', async () => {
      setNavigator('hardwareConcurrency', 4)
      expect((await run('auto')).content.style.filter).toBe('none')
      setNavigator('hardwareConcurrency', 8)
      expect((await run('auto')).content.style.filter).toMatch(/^url/)
      setNavigator('connection', { saveData: true })
      expect((await run('auto')).content.style.filter).toBe('none')
      setNavigator('connection', undefined)
      const mm = window.matchMedia
      window.matchMedia = ((q: string) => ({ ...(mm(q) as object), matches: q.includes('coarse') })) as never
      expect((await run('auto')).content.style.filter).toBe('none')
      expect((await run('on')).content.style.filter).toMatch(/^url/)         // 'on' ignores the low-power hints
    })
    it('never under reduced motion, even on', async () => {
      expect((await run('on', true)).content.style.filter).toBe('none')
      expect(shouldDistort('on', true)).toBe(false)
      expect(shouldDistort('auto', false)).toBe(true)
    })
  })
})

describe('MHandoffRipple', () => {
  it('plays on the source when the view left, from the aimed edge and position; not on a failed drop', async () => {
    const s = fakeSpatial()
    const f = fakeHandoff()
    const w = mountIn(MHandoffRipple, { spatial: s.spatial, handoff: f.handoff, reduced: false })
    s.aim(aimOf())
    s.aim(aimedAt({ pos: 0.4 }))
    s.release(null, aimedAt({ pos: 0.4 }))
    await tick(5)
    expect(w.findAll('.mh-ripple')).toHaveLength(0)
    s.aim(aimedAt({ pos: 0.4 }))
    s.release(OK, aimedAt({ pos: 0.4 }))
    const layer = w.find('.mh-ripple')
    expect(layer.attributes('data-origin')).toBe('100 40')
    await tick(1200)
    expect(w.findAll('.mh-ripple')).toHaveLength(0)
  })

  it('plays on the target when a view arrives: from via, else from the centre', async () => {
    const s = fakeSpatial()
    const f = fakeHandoff()
    const w = mountIn(MHandoffRipple, { spatial: s.spatial, handoff: f.handoff, reduced: false })
    f.received({ edge: 'left', pos: 0.75 })
    expect(w.find('.mh-ripple').attributes('data-origin')).toBe('0 75')
    await tick(1200)
    f.received()
    expect(w.find('.mh-ripple').attributes('data-origin')).toBe('50 50')
    await tick(1200)
  })

  it('has no wave for a note: not where it arrives, not where it left', async () => {
    const s = fakeSpatial()
    const f = fakeHandoff()
    const w = mountIn(MHandoffRipple, { spatial: s.spatial, handoff: f.handoff, reduced: false })
    f.done('received', { kind: 'note' })
    expect(w.findAll('.mh-ripple')).toHaveLength(0)
    s.aim(aimedAt())
    f.done('sent', { id: OK.id, kind: 'note' })                   // the library says it sent before the drop is told
    s.release(OK, aimedAt())
    await tick(5)
    expect(w.findAll('.mh-ripple')).toHaveLength(0)
    s.aim(aimedAt())
    f.done('sent', { id: OK.id })                                 // a view: as ever
    s.release(OK, aimedAt())
    expect(w.findAll('.mh-ripple')).toHaveLength(1)
    await tick(1200)
  })

  it('distorts the given content when asked, and unsubscribes on unmount', async () => {
    const s = fakeSpatial()
    const f = fakeHandoff()
    const content = document.createElement('div')
    const w = mountIn(MHandoffRipple, { spatial: s.spatial, handoff: f.handoff, content, distort: 'on', reduced: false })
    f.received()
    expect(content.style.filter).toMatch(/^url/)
    w.unmount()                                                    // cancels what is running
    wrappers = []
    expect(content.style.filter).toBe('')
    expect(s.listeners()).toBe(0)
    expect(f.listeners()).toBe(0)
  })
})

// ---- the arrival ---------------------------------------------------------------------------------------------------

describe('arrival', () => {
  it('grows the view from the point of passage, then cleans up', async () => {
    const f = fakeHandoff()
    const w = mountIn(MHandoffArrive, { handoff: f.handoff, reduced: false }, { default: () => h('p', 'vue') })
    const el = w.element as HTMLElement
    f.received({ edge: 'left', pos: 0.5 })
    expect(el.classList.contains('mh-arriving')).toBe(true)
    expect(el.style.transformOrigin).toBe('0% 50%')
    const call = animCalls.find((c) => c.el === el)!
    expect(call.frames[0]!.transform).toContain('scale(0.12)')
    expect(call.frames[0]!.borderRadius).toBeTruthy()
    expect(call.frames.at(-1)).toMatchObject({ transform: 'translate(0, 0) scale(1)', opacity: 1 })
    expect(call.opts.duration).toBe(450)
    expect(call.opts.easing).toContain('cubic-bezier')
    await tick(600)
    expect(el.classList.contains('mh-arriving')).toBe(false)
    expect(el.style.transformOrigin).toBe('')
    expect(el.style.overflow).toBe('')
  })

  it('with no via: a fade and a scale from 0.96', async () => {
    const f = fakeHandoff()
    const w = mountIn(MHandoffArrive, { handoff: f.handoff, reduced: false })
    f.received()
    const call = animCalls.find((c) => c.el === w.element)!
    expect(call.frames[0]).toMatchObject({ transform: 'scale(0.96)', opacity: 0 })
    expect(call.frames.at(-1)).toMatchObject({ transform: 'scale(1)', opacity: 1 })
    expect((w.element as HTMLElement).style.transformOrigin).toBe('')
  })

  it('under reduced motion: only a fade, even with via', () => {
    const f = fakeHandoff()
    const w = mountIn(MHandoffArrive, { handoff: f.handoff, reduced: true })
    f.received({ edge: 'right', pos: 0.2 })
    const call = animCalls.find((c) => c.el === w.element)!
    expect(call.frames.every((fr) => !('transform' in fr))).toBe(true)
    expect(call.frames[0]).toMatchObject({ opacity: 0 })
  })

  it('useHandoffArrival works on any element, and unsubscribes with the scope', () => {
    const f = fakeHandoff()
    const el = document.createElement('div')
    document.body.append(el)
    const w = mount(defineComponent({ setup() { useHandoffArrival(f.handoff, el, { reduced: () => false }); return () => h('i') } }))
    f.received({ edge: 'top', pos: 0.5 })
    expect(el.style.transformOrigin).toBe('50% 0%')
    w.unmount()
    expect(f.listeners()).toBe(0)
  })
})

// ---- the feedback --------------------------------------------------------------------------------------------------

class FakeAudio {
  static made: FakeAudio[] = []
  state = 'suspended'
  currentTime = 1
  destination = {}
  oscillators: { type: string; from: number[]; to: number[]; started: number[]; stopped: number[] }[] = []
  resume = vi.fn(async () => { this.state = 'running' })
  close = vi.fn(async () => {})
  constructor() { FakeAudio.made.push(this) }
  createOscillator() {
    const o = { type: '', from: [] as number[], to: [] as number[], started: [] as number[], stopped: [] as number[] }
    this.oscillators.push(o)
    return {
      set type(v: string) { o.type = v },
      frequency: { setValueAtTime: (f: number) => o.from.push(f), exponentialRampToValueAtTime: (f: number) => o.to.push(f) },
      connect: () => {}, start: (t: number) => o.started.push(t), stop: (t: number) => o.stopped.push(t),
    }
  }
  createGain() {
    return { gain: { setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }
  }
}
const gesture = () => window.dispatchEvent(new Event('pointerdown'))

describe('handoffFeedback', () => {
  let vibrate: ReturnType<typeof vi.fn>
  beforeEach(() => {
    FakeAudio.made = []
    vi.stubGlobal('AudioContext', FakeAudio)
    vibrate = vi.fn(() => true)
    setNavigator('vibrate', vibrate)
  })

  it('creates the audio context on the first user gesture, not before', () => {
    const fb = handoffFeedback()
    fb.sent()
    expect(FakeAudio.made).toHaveLength(0)                       // no gesture yet: silent, nothing created
    gesture()
    expect(FakeAudio.made).toHaveLength(1)
    expect(FakeAudio.made[0]!.resume).toHaveBeenCalled()
    gesture()
    expect(FakeAudio.made).toHaveLength(1)
    fb.dispose()
  })

  it('sent glides up, received glides down: two soft sine tones of about 250 ms', () => {
    const fb = handoffFeedback()
    gesture()
    const ctx = FakeAudio.made[0]!
    fb.sent()
    expect(ctx.oscillators).toHaveLength(2)
    expect(ctx.oscillators.every((o) => o.type === 'sine' && o.to[0]! > o.from[0]!)).toBe(true)
    const span = Math.max(...ctx.oscillators.flatMap((o) => o.stopped)) - Math.min(...ctx.oscillators.flatMap((o) => o.started))
    expect(span).toBeGreaterThan(0.2)
    expect(span).toBeLessThan(0.4)
    fb.received()
    const down = ctx.oscillators.slice(2)
    expect(down).toHaveLength(2)
    expect(down.every((o) => o.to[0]! < o.from[0]!)).toBe(true)
    fb.aimed()
    fb.cancelled()
    expect(ctx.oscillators).toHaveLength(4)                      // aimed and cancelled make no sound
    fb.dispose()
    expect(ctx.close).toHaveBeenCalled()
  })

  it('vibrates: a tick on aim, a pulse on send, a double pulse on arrival, a faint tick on cancel', () => {
    const fb = handoffFeedback()
    fb.aimed(); fb.sent(); fb.received(); fb.cancelled()
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([8, 14, [16, 40, 16], 6])
    fb.dispose()
  })

  it('is silent when turned off, and can be switched later', () => {
    const fb = handoffFeedback({ sound: false, vibrate: false })
    gesture()
    fb.aimed(); fb.sent(); fb.received(); fb.cancelled()
    expect(vibrate).not.toHaveBeenCalled()
    expect(FakeAudio.made.flatMap((c) => c.oscillators)).toHaveLength(0)
    fb.set({ vibrate: true })
    fb.aimed()
    expect(vibrate).toHaveBeenCalledTimes(1)
    fb.set({ sound: true })
    fb.sent()
    expect(FakeAudio.made[0]!.oscillators.length).toBe(2)
    fb.set({ volume: 0 })
    fb.sent()
    expect(FakeAudio.made[0]!.oscillators.length).toBe(2)       // volume 0: nothing scheduled
    fb.dispose()
  })

  it('never throws where audio and vibration are missing or fail', () => {
    vi.stubGlobal('AudioContext', undefined)
    setNavigator('vibrate', undefined)
    const fb = handoffFeedback()
    gesture()
    expect(() => { fb.aimed(); fb.sent(); fb.received(); fb.cancelled(); fb.dispose() }).not.toThrow()

    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('no audio') } })
    setNavigator('vibrate', () => { throw new Error('blocked') })
    const fb2 = handoffFeedback()
    gesture()
    expect(() => { fb2.sent(); fb2.received(); fb2.aimed(); fb2.dispose() }).not.toThrow()
  })

  it('a disposed feedback does nothing and its gesture listener is gone', () => {
    const fb = handoffFeedback()
    fb.dispose()
    gesture()
    fb.sent()
    expect(FakeAudio.made).toHaveLength(0)
    expect(vibrate).not.toHaveBeenCalled()
  })

  describe('bindHandoffFeedback', () => {
    const spy = () => ({ aimed: vi.fn(), armed: vi.fn(), picked: vi.fn(), sent: vi.fn(), received: vi.fn(), cancelled: vi.fn(), set: vi.fn(), dispose: vi.fn() })
    it('ticks when an edge with a screen becomes the aimed one, once per edge', () => {
      const s = fakeSpatial(), f = fakeHandoff(), fb = spy()
      bindHandoffFeedback(fb, { spatial: s.spatial, handoff: f.handoff })
      s.aim(aimOf())
      expect(fb.aimed).not.toHaveBeenCalled()
      s.aim(aimedAt({ progress: 0.2 }))
      s.aim(aimedAt({ progress: 0.9 }))
      expect(fb.aimed).toHaveBeenCalledTimes(1)
      s.aim(aimOf())                                                   // left the zone
      s.aim(aimedAt())
      expect(fb.aimed).toHaveBeenCalledTimes(2)
      s.aim(aimedAt({ target: { device: 'd2', peer: 'p9', name: 'Autre' } }))
      expect(fb.aimed).toHaveBeenCalledTimes(3)
    })
    it('sent on a drop that sent, cancelled otherwise, received on arrival', async () => {
      const s = fakeSpatial(), f = fakeHandoff(), fb = spy()
      bindHandoffFeedback(fb, { spatial: s.spatial, handoff: f.handoff })
      s.aim(aimedAt()); s.release(OK, aimedAt())
      expect(fb.sent).toHaveBeenCalledTimes(1)
      s.aim(aimedAt()); s.release(null, aimedAt())
      s.aim(aimedAt()); s.cancelled(); await Promise.resolve()
      expect(fb.cancelled).toHaveBeenCalledTimes(2)
      expect(fb.sent).toHaveBeenCalledTimes(1)
      f.received()
      expect(fb.received).toHaveBeenCalledTimes(1)
    })
    it('holds the tick back while muted, and unsubscribes', () => {
      const s = fakeSpatial(), f = fakeHandoff(), fb = spy()
      let muted = true
      const off = bindHandoffFeedback(fb, { spatial: s.spatial, handoff: f.handoff, muted: () => muted })
      s.aim(aimedAt())
      expect(fb.aimed).not.toHaveBeenCalled()
      muted = false
      s.aim(aimedAt())
      expect(fb.aimed).toHaveBeenCalledTimes(1)
      off()
      expect(s.listeners()).toBe(0)
      expect(f.listeners()).toBe(0)
    })
  })
})

// ---- the layout wiring -------------------------------------------------------------------------------------------

function stubLayout() {
  const handlers = new Map<string, Set<(e: any) => boolean | void>>()
  const layout: LayoutLike = {
    on(trigger, fn) {
      const set = handlers.get(trigger) ?? new Set()
      handlers.set(trigger, set)
      set.add(fn)
      return () => { set.delete(fn) }
    },
  }
  return { layout, fire: (e: Record<string, unknown>) => [...(handlers.get('send:drag') ?? [])].map((fn) => fn({ item: 'send', ...e })), size: () => [...handlers.values()].reduce((n, s) => n + s.size, 0) }
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }

describe('bindLayoutSpatial', () => {
  const hostEl = () => {
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 100, top: 50, right: 900, bottom: 650, width: 800, height: 600, x: 100, y: 50, toJSON() {} }) as DOMRect
    return el
  }

  it('converts client px to host px and feeds start, move, end', async () => {
    const s = fakeSpatial(), l = stubLayout()
    const off = bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl())
    expect(l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1 })).toEqual([true])
    expect(s.start).toHaveBeenCalledWith({ x: 30, y: 40 }, { mode: 'move' })
    l.fire({ phase: 'move', at: { x: 500, y: 350 }, id: 1, mods: { alt: true } })
    expect(s.move).toHaveBeenCalledWith({ x: 400, y: 300 }, { mode: 'copy' })
    l.fire({ phase: 'end', at: { x: 890, y: 350 }, id: 1, cancelled: false })
    expect(s.end).toHaveBeenCalledWith({ x: 790, y: 300 })
    expect(s.cancel).not.toHaveBeenCalled()
    off()
    expect(l.size()).toBe(0)
  })

  it('reads the host lazily (a ref or a getter), and ignores another stream', () => {
    const s = fakeSpatial(), l = stubLayout()
    const el = hostEl()
    bindLayoutSpatial(l.layout, 'send', s.spatial, () => el)
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1 })
    l.fire({ phase: 'move', at: { x: 500, y: 350 }, id: 2 })
    l.fire({ phase: 'end', at: { x: 500, y: 350 }, id: 2 })
    expect(s.move).not.toHaveBeenCalled()
    expect(s.end).not.toHaveBeenCalled()
  })

  it('a cancelled end cancels the spatial drag (and the band)', async () => {
    const f = fakeHandoff(), s = fakeSpatial(), l = stubLayout()
    const drag = createHandoffDrag(f.handoff, { hit: () => null, escape: false })
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl(), drag)
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1 })
    expect(drag.active).toBe(true)
    l.fire({ phase: 'end', cancelled: true, id: 1 })
    expect(s.cancel).toHaveBeenCalledTimes(1)
    expect(s.end).not.toHaveBeenCalled()
    expect(drag.active).toBe(false)
    drag.dispose()
  })

  it('Escape and a lost focus cancel while a drag is on, and only then', () => {
    const s = fakeSpatial(), l = stubLayout()
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(s.cancel).not.toHaveBeenCalled()
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1 })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(s.cancel).not.toHaveBeenCalled()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(s.cancel).toHaveBeenCalledTimes(1)
    l.fire({ phase: 'move', at: { x: 300, y: 300 }, id: 1 })
    expect(s.move).not.toHaveBeenCalled()                       // the stream is over
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 2 })
    window.dispatchEvent(new Event('blur'))
    expect(s.cancel).toHaveBeenCalledTimes(2)
  })

  describe('with the chips controller: one rule, a chip under the pointer wins', () => {
    const setup = () => {
      const f = fakeHandoff(), s = fakeSpatial(), l = stubLayout()
      // the chip band is the strip above y = 40 (client px)
      const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.y < 40 ? 'a' : null), closeDelay: 0, escape: false })
      bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl(), drag)
      return { f, s, l, drag }
    }
    it('released over a chip: the chip sends, the spatial drag is cancelled', async () => {
      const { f, s, l, drag } = setup()
      l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
      expect(drag.active).toBe(true)
      expect(s.start).toHaveBeenCalledTimes(1)
      l.fire({ phase: 'move', at: { x: 300, y: 20 }, id: 1 })
      expect(drag.over).toBe('a')
      l.fire({ phase: 'end', at: { x: 300, y: 20 }, id: 1 })
      await flush()
      expect(f.send).toHaveBeenCalledWith('a', { mode: 'move' })
      expect(s.cancel).toHaveBeenCalledTimes(1)
      expect(s.end).not.toHaveBeenCalled()
      drag.dispose()
    })
    it('over a chip, or a surface that takes the drop, the spatial controller is told not to aim; a release on the surface is given up', async () => {
      const { f, s, l, drag } = setup()
      const bar = document.createElement('div')
      bar.getBoundingClientRect = () => ({ left: 400, top: 40, right: 800, bottom: 100, width: 400, height: 60, x: 400, y: 40, toJSON() {} }) as DOMRect
      drag.registerSurface(bar)
      l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
      expect(s.start).toHaveBeenLastCalledWith({ x: 200, y: 250 }, { mode: 'move' })
      l.fire({ phase: 'move', at: { x: 300, y: 20 }, id: 1 })                  // a chip
      expect(s.move).toHaveBeenLastCalledWith({ x: 200, y: -30 }, { mode: 'move', aim: false })
      l.fire({ phase: 'move', at: { x: 500, y: 70 }, id: 1 })                  // the bar, off its chips
      expect(drag.over).toBe(null); expect(drag.onSurface).toBe(true)
      expect(s.move).toHaveBeenLastCalledWith({ x: 400, y: 20 }, { mode: 'move', aim: false })
      l.fire({ phase: 'move', at: { x: 500, y: 300 }, id: 1 })                 // the view
      expect(s.move).toHaveBeenLastCalledWith({ x: 400, y: 250 }, { mode: 'move' })
      l.fire({ phase: 'move', at: { x: 500, y: 70 }, id: 1 })
      l.fire({ phase: 'end', at: { x: 500, y: 70 }, id: 1 })                   // released on the bar: nobody gets it
      await flush()
      expect(s.cancel).toHaveBeenCalledTimes(1)
      expect(s.end).not.toHaveBeenCalled()
      expect(f.send).not.toHaveBeenCalled()
      expect(drag.active).toBe(false)
      // a drag that starts on the surface
      l.fire({ phase: 'start', at: { x: 500, y: 70 }, id: 2 })
      expect(s.start).toHaveBeenLastCalledWith({ x: 400, y: 20 }, { mode: 'move', aim: false })
      l.fire({ phase: 'end', cancelled: true, id: 2 })
      drag.dispose()
    })
    it('released elsewhere: nothing goes to a chip, the spatial controller decides', async () => {
      const { f, s, l, drag } = setup()
      l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
      l.fire({ phase: 'end', at: { x: 895, y: 300 }, id: 1 })
      await flush()
      expect(f.send).not.toHaveBeenCalled()
      expect(s.end).toHaveBeenCalledWith({ x: 795, y: 250 })
      expect(s.cancel).not.toHaveBeenCalled()
      expect(drag.active).toBe(false)
      drag.dispose()
    })
    it('the band is fed before the spatial controller on every move (the edges read `drag.over` from the aim)', () => {
      const { s, l, drag } = setup()
      const order: string[] = []
      const move = drag.move.bind(drag)
      drag.move = (...a) => { order.push('band'); move(...a) }
      s.move.mockImplementation(() => { order.push('spatial') })
      l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
      l.fire({ phase: 'move', at: { x: 310, y: 300 }, id: 1 })
      expect(order).toEqual(['band', 'spatial'])
      drag.dispose()
    })
    it('a refused spatial start still leaves the chips; with neither, the stream is not taken', () => {
      const { s, l, drag } = setup()
      s.start.mockReturnValue(false)
      expect(l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })).toEqual([true])
      l.fire({ phase: 'move', at: { x: 310, y: 300 }, id: 1 })
      expect(s.move).not.toHaveBeenCalled()
      drag.dispose()
      const s2 = fakeSpatial(), l2 = stubLayout()
      s2.start.mockReturnValue(false)
      bindLayoutSpatial(l2.layout, 'send', s2.spatial, hostEl())
      expect(l2.fire({ phase: 'start', at: { x: 1, y: 1 }, id: 1 })).toEqual([false])
    })
  })
})

// ---- the wrapper ---------------------------------------------------------------------------------------------------

describe('MHandoffSpatial', () => {
  beforeEach(() => {
    FakeAudio.made = []
    vi.stubGlobal('AudioContext', FakeAudio)
    setNavigator('vibrate', vi.fn(() => true))
  })
  const make = (props: Record<string, unknown> = {}) => {
    const f = fakeHandoff(), s = fakeSpatial([N('right', 'p1')])
    const w = mountIn(MHandoffSpatial, { handoff: f.handoff, spatial: s.spatial, reduced: false, ...props }, { default: () => h('p', { class: 'view' }, 'vue') })
    return { f, s, w }
  }

  it('composes the view, the edges, the card and the ripple layer', () => {
    const { w } = make()
    expect(w.find('.mh-sp__view .view').exists()).toBe(true)
    expect(w.find('.mh-edges').exists()).toBe(true)
    expect(w.find('.mh-card').exists()).toBe(true)
    expect(w.find('.mh-ripple-layer').exists()).toBe(true)
  })

  it('a whole transfer: card, edge, ripple on both screens, arrival', async () => {
    const { w, s, f } = make()
    s.aim(aimOf())
    s.aim(aimedAt())
    await nextTick()
    expect((w.find('.mh-card').element as HTMLElement).dataset.state).toBe('drag')
    expect(w.find('.mh-edge--right .mh-glow').classes()).toContain('is-on')
    s.release(OK, aimedAt())
    expect(w.find('.mh-ripple').exists()).toBe(true)
    await tick(1200)
    expect(w.find('.mh-ripple').exists()).toBe(false)
    f.received({ edge: 'left', pos: 0.5 })
    expect((w.find('.mh-sp__view').element as HTMLElement).classList.contains('mh-arriving')).toBe(true)
    expect(w.find('.mh-ripple').exists()).toBe(true)
  })

  it('ticks and chimes through the feedback, and the single `feedback` switch turns both off', async () => {
    const vibrate = navigator.vibrate as unknown as ReturnType<typeof vi.fn>
    const { s, f } = make()
    gesture()
    s.aim(aimedAt())
    expect(vibrate).toHaveBeenCalledWith(8)
    s.release(OK, aimedAt())
    expect(vibrate).toHaveBeenCalledWith(14)
    f.received()
    expect(vibrate).toHaveBeenCalledWith([16, 40, 16])
    expect(FakeAudio.made[0]!.oscillators).toHaveLength(4)
    vibrate.mockClear()
    const off = make({ feedback: false })
    off.s.aim(aimedAt())
    off.s.release(OK, aimedAt())
    off.f.received()
    expect(vibrate).not.toHaveBeenCalled()
    expect(FakeAudio.made[0]!.oscillators).toHaveLength(4)
    const quiet = make({ sound: false })
    quiet.f.received()
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(FakeAudio.made[0]!.oscillators).toHaveLength(4)
  })

  it('sits inside MHandoff: over a chip the edges do not aim and there is no tick', async () => {
    const vibrate = navigator.vibrate as unknown as ReturnType<typeof vi.fn>
    const f = fakeHandoff(), s = fakeSpatial([N('right', 'p1')])
    let drag!: ReturnType<typeof createHandoffDrag>
    const w = mountIn(MHandoff, { handoff: f.handoff, options: { hit: (p: { y: number }) => (p.y < 10 ? 'a' : null), escape: false } }, {
      default: (p: { drag: typeof drag }) => { drag = p.drag; return h(MHandoffSpatial, { handoff: f.handoff, spatial: s.spatial, reduced: false }, { default: () => h('p', 'vue') }) },
    })
    drag.start({ x: 0, y: 5 })                       // the pointer is on a chip
    s.aim(aimedAt())
    await nextTick()
    expect(w.find('.mh-edge--right .mh-glow').classes()).not.toContain('is-on')
    expect(vibrate).not.toHaveBeenCalled()
    drag.move({ x: 0, y: 300 })
    s.aim(aimedAt())
    await nextTick()
    expect(w.find('.mh-edge--right .mh-glow').classes()).toContain('is-on')
    expect(vibrate).toHaveBeenCalledWith(8)
  })

  it('unsubscribes everything on unmount', () => {
    const { w, s, f } = make()
    expect(s.listeners()).toBeGreaterThan(0)
    w.unmount()
    wrappers = []
    expect(s.listeners()).toBe(0)
    expect(f.listeners()).toBe(0)
  })
})

// ---- pairing -------------------------------------------------------------------------------------------------------

/** The composable inside a scope that the test can stop, like a component's. */
const inScope = <T>(fn: () => T) => {
  const scope = effectScope()
  const out = scope.run(fn)!
  return { out, stop: () => scope.stop() }
}
/** This screen is `a` (the party `from` of `proposalOf`) unless a test says it is `b`. */
const asA = () => fakeSpatial([], { pairing: { self: 'a' } })
const asB = () => fakeSpatial([], { pairing: { self: 'b' } })
const proposed = (extra: Partial<PairingProposalLike> = {}): PairingEventLike => ({ phase: 'proposed', ...proposalOf(extra) })

describe('useHandoffPairing', () => {
  it('starts from `spatial.pairing`, and is empty without one', () => {
    const s = asA()
    s.setPairing(proposalOf())
    const { out } = inScope(() => useHandoffPairing(s.raw as never))
    expect(out.proposal.value?.id).toBe('p1')
    expect(out.remaining.value).toBe(1)
    const e = inScope(() => useHandoffPairing(asA().raw as never)).out
    expect([e.proposal.value, e.me.value, e.other.value, e.side.value, e.moved.value, e.outcome.value, e.exit.value]).toEqual([null, null, null, null, null, null, null])
    expect(e.remaining.value).toBe(0)
  })

  it('reads a proposal from both points of view: me, other and the side of this screen where the other one sits', () => {
    const a = asA(), b = asB()
    const pa = inScope(() => useHandoffPairing(a.raw as never)).out
    const pb = inScope(() => useHandoffPairing(b.raw as never)).out
    a.pairingEvent(proposed())
    b.pairingEvent(proposed())
    expect([pa.me.value?.name, pa.other.value?.name, pa.side.value]).toEqual(['Écran A', 'Écran B', 'right'])
    expect([pb.me.value?.name, pb.other.value?.name, pb.side.value]).toEqual(['Écran B', 'Écran A', 'left'])
    const up = proposed({ edge: 'bottom', entryEdge: 'top' })
    a.pairingEvent(up)
    b.pairingEvent(up)
    expect([pa.side.value, pb.side.value]).toEqual(['bottom', 'top'])
  })

  it('names the party that would move, or none', () => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    s.pairingEvent(proposed())
    expect(p.moved.value).toBeNull()
    s.pairingEvent(proposed({ id: 'p2', moves: 'b' }))
    expect(p.moved.value?.name).toBe('Écran B')
    s.pairingEvent(proposed({ id: 'p3', moves: 'a' }))
    expect(p.moved.value?.name).toBe('Écran A')
  })

  it('accepts and declines with the id of the proposal and returns what the controller says', () => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    expect(p.accept()).toBe(false)
    expect(s.acceptPairing).not.toHaveBeenCalled()
    s.pairingEvent(proposed({ id: 'x9' }))
    expect(p.accept()).toBe(true)
    expect(s.acceptPairing).toHaveBeenCalledWith('x9')
    s.declinePairing.mockReturnValueOnce(false)
    expect(p.decline()).toBe(false)
    expect(s.declinePairing).toHaveBeenCalledWith('x9')
  })

  it.each(['accepted', 'declined', 'expired'] as const)('ends with `%s`: the proposal goes, the outcome stays about 2 s', async (phase) => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    s.pairingEvent(proposed())
    s.pairingEvent({ phase, ...proposalOf() })
    expect(p.proposal.value).toBeNull()
    expect(p.outcome.value).toBe(phase)
    expect(p.remaining.value).toBe(0)
    await tick(1900)
    expect(p.outcome.value).toBe(phase)
    await tick(200)
    expect(p.outcome.value).toBeNull()
  })

  it('clears the outcome when a new proposal arrives', () => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    s.pairingEvent({ phase: 'declined', ...proposalOf() })
    s.pairingEvent(proposed({ id: 'p2' }))
    expect(p.outcome.value).toBeNull()
    expect(p.proposal.value?.id).toBe('p2')
  })

  it('a newer proposal replaces the old one, whose end does not end the new one', () => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    s.pairingEvent(proposed({ id: 'old' }))
    s.pairingEvent(proposed({ id: 'new', edge: 'top', entryEdge: 'bottom' }))
    s.pairingEvent({ phase: 'expired', ...proposalOf({ id: 'old' }) })
    expect(p.proposal.value?.id).toBe('new')
    expect(p.side.value).toBe('top')
    expect(p.outcome.value).toBeNull()
    p.accept()
    expect(s.acceptPairing).toHaveBeenCalledWith('new')
  })

  it('shows an exit for 2.5 s, then lets go; a proposal takes it away at once', async () => {
    const s = asA()
    const p = inScope(() => useHandoffPairing(s.raw as never)).out
    s.pairingEvent({ phase: 'exit', id: 'e1', edge: 'right', pos: 0.4 })
    expect(p.exit.value).toMatchObject({ edge: 'right', pos: 0.4 })
    await tick(2400)
    expect(p.exit.value).not.toBeNull()
    await tick(200)
    expect(p.exit.value).toBeNull()
    s.pairingEvent({ phase: 'exit', id: 'e2', edge: 'left', pos: 0.1 })
    s.pairingEvent(proposed())
    expect(p.exit.value).toBeNull()
    const q = inScope(() => useHandoffPairing(s.raw as never, { window: 500 })).out
    s.pairingEvent({ phase: 'exit', id: 'e3', edge: 'top', pos: 0.9 })
    await tick(600)
    expect(q.exit.value).toBeNull()
  })

  it('counts `remaining` down from 1 to 0 over the ttl with the clock it is given', async () => {
    const s = asA()
    let t = 1000
    const p = inScope(() => useHandoffPairing(s.raw as never, { ttl: 10000, now: () => t })).out
    s.pairingEvent(proposed())
    expect(p.remaining.value).toBe(1)
    t += 2500
    await tick(100)
    expect(p.remaining.value).toBeCloseTo(0.75, 5)
    t += 5000
    await tick(100)
    expect(p.remaining.value).toBeCloseTo(0.25, 5)
    t += 9000
    await tick(100)
    expect(p.remaining.value).toBe(0)
    // a new proposal starts again from 1
    s.pairingEvent(proposed({ id: 'p2' }))
    expect(p.remaining.value).toBe(1)
  })

  it('works with an object that has no pairing members at all', () => {
    const bare = fakeSpatial()
    const p = inScope(() => useHandoffPairing(bare.spatial)).out
    expect(p.proposal.value).toBeNull()
    expect(p.accept()).toBe(false)
    expect(p.decline()).toBe(false)
    expect(inScope(() => useHandoffPairing(null)).out.proposal.value).toBeNull()
    const noOn = inScope(() => useHandoffPairing({} as never)).out
    expect(noOn.proposal.value).toBeNull()
  })

  it('follows a source that changes and cleans up with its scope', async () => {
    const a = asA(), b = asA()
    const r = inScope(() => {
      const ref = ref_<PairingSpatialLike | null>(a.raw as never)
      return { ref, p: useHandoffPairing(ref) }
    })
    a.pairingEvent(proposed({ id: 'pa' }))
    expect(r.out.p.proposal.value?.id).toBe('pa')
    r.out.ref.value = b.raw as never
    expect(r.out.p.proposal.value).toBeNull()
    expect(a.listeners()).toBe(0)
    expect(b.listeners()).toBe(1)
    b.pairingEvent(proposed({ id: 'pb' }))
    r.stop()
    expect(b.listeners()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('MHandoffPairing', () => {
  const make = (props: Record<string, unknown> = {}, self: 'a' | 'b' = 'a') => {
    const s = self === 'a' ? asA() : asB()
    const w = mountIn(MHandoffPairing, { spatial: s.raw, reduced: false, ...props })
    return { s, w }
  }
  const title = (w: VueWrapper<any>) => w.find('.mh-pair__title').text().replaceAll(' ', ' ')

  it('renders nothing but its live line while there is nothing to say', () => {
    const { w } = make()
    expect(w.find('.mh-pair__card').exists()).toBe(false)
    expect(w.find('.mh-pair__hint').exists()).toBe(false)
    expect(w.find('[role="status"]').text()).toBe('')
  })

  it.each([
    ['a', 'right', 'left', 'Placer « Écran B » à droite de cet écran ?'],
    ['a', 'left', 'right', 'Placer « Écran B » à gauche de cet écran ?'],
    ['a', 'top', 'bottom', 'Placer « Écran B » au-dessus de cet écran ?'],
    ['a', 'bottom', 'top', 'Placer « Écran B » sous cet écran ?'],
    ['b', 'right', 'left', 'Placer « Écran A » à gauche de cet écran ?'],
    ['b', 'left', 'right', 'Placer « Écran A » à droite de cet écran ?'],
    ['b', 'top', 'bottom', 'Placer « Écran A » sous cet écran ?'],
    ['b', 'bottom', 'top', 'Placer « Écran A » au-dessus de cet écran ?'],
  ] as const)('on screen %s, leaving through %s: "%s"', async (self, edge, entryEdge, expected) => {
    const { s, w } = make({}, self)
    s.pairingEvent(proposed({ edge, entryEdge }))
    await nextTick()
    expect(title(w)).toBe(expected)
    expect(w.find('.mh-pair__card').attributes('data-side')).toBe(self === 'a' ? edge : entryEdge)
  })

  it('draws both screens to scale in the mini plan, this one marked, with the seam between them', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed())
    await nextTick()
    const rects = w.findAll('.mh-pair__rect')
    expect(rects.length).toBe(2)
    const a = w.find('[data-device="a"]'), b = w.find('[data-device="b"]')
    const num = (el: typeof a, k: string) => Number(el.attributes(k))
    // 300 x 200 and 150 x 200 mm: same height, half the width
    expect(num(a, 'width') / num(b, 'width')).toBeCloseTo(2, 5)
    expect(num(a, 'height')).toBeCloseTo(num(b, 'height'), 5)
    expect(num(a, 'x') + num(a, 'width')).toBeCloseTo(num(b, 'x'), 5)
    expect(a.attributes('data-me')).toBeDefined()
    expect(b.attributes('data-me')).toBeUndefined()
    expect(a.classes()).toContain('mh-pair__rect--me')
    const seam = w.find('.mh-pair__seam')
    expect(Number(seam.attributes('x1'))).toBeCloseTo(num(b, 'x'), 5)
    expect(Number(seam.attributes('x2'))).toBeCloseTo(num(b, 'x'), 5)
    expect(Number(seam.attributes('y2')) - Number(seam.attributes('y1'))).toBeCloseTo(num(a, 'height'), 5)
    expect(w.findAll('.mh-pair__label').map((l) => l.text())).toEqual(['Écran A', 'Écran B'])
    expect(w.find('.mh-pair__plan').attributes('aria-hidden')).toBe('true')
  })

  it('draws a seam along a shared horizontal edge, none when the rectangles do not touch, and truncates long names', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({
      from: { device: 'a', peer: 'pa', name: 'Un écran au nom vraiment très long' },
      rects: { a: { x: 0, y: 0, width: 200, height: 100 }, b: { x: 0, y: 100, width: 200, height: 100 } },
    }))
    await nextTick()
    const seam = w.find('.mh-pair__seam')
    expect(seam.attributes('y1')).toBe(seam.attributes('y2'))
    const long = w.findAll('.mh-pair__label')[0]!.text()
    expect(long.endsWith('…')).toBe(true)
    expect(long.length).toBeLessThan('Un écran au nom vraiment très long'.length)
    s.pairingEvent(proposed({ id: 'p2', rects: { a: { x: 0, y: 0, width: 100, height: 100 }, b: { x: 500, y: 0, width: 100, height: 100 } } }))
    await nextTick()
    expect(w.find('.mh-pair__seam').exists()).toBe(false)
  })

  it('lists both names under the plan, and keeps the end of two names that only differ by it', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({
      from: { device: 'a', peer: 'pa', name: 'Chrome sur Mac Studio · 4F2A' },
      to: { device: 'b', peer: 'pb', name: 'Chrome sur Mac Studio · 91C7' },
    }))
    await nextTick()
    const who = w.findAll('[data-who]')
    expect(who.map((x) => x.attributes('data-who'))).toEqual(['a', 'b'])
    expect(who[0]!.classes()).toContain('mh-pair__who--me')
    const parts = who.map((x) => ({
      title: x.find('.mh-name').attributes('title'),
      head: x.find('[data-name-head]').element.textContent,
      tail: x.find('[data-name-tail]').element.textContent,
      text: x.find('.mh-name').text(),
    }))
    expect(parts).toEqual([
      { title: 'Chrome sur Mac Studio · 4F2A', head: 'Chrome sur Mac Studio · ', tail: '4F2A', text: 'Chrome sur Mac Studio · 4F2A' },
      { title: 'Chrome sur Mac Studio · 91C7', head: 'Chrome sur Mac Studio · ', tail: '91C7', text: 'Chrome sur Mac Studio · 91C7' },
    ])
    // the head is the part that can shrink, the tail never does (CSS rules the markup relies on)
    const css = readFileSync(join(process.cwd(), 'src/handoff/MHandoffName.vue'), 'utf8')
    expect(css).toMatch(/\.mh-name__head \{[^}]*text-overflow: ellipsis[^}]*white-space: pre/)
    expect(css).toMatch(/\.mh-name__tail \{[^}]*flex: none/)
    // the plan's own labels keep the end, with the ellipsis in the middle
    const labels = w.findAll('.mh-pair__label').map((l) => l.text())
    expect(labels.every((l) => l.includes('…') ? /(4F2A|91C7)$/.test(l) : true)).toBe(true)
    expect(labels[0]).not.toBe(labels[1])
    // the card names the other screen once in its title, whole
    expect(title(w)).toContain('Chrome sur Mac Studio · 91C7')
  })

  it('leaves names that differ early whole, with no tail element', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({ from: { device: 'a', peer: 'pa', name: 'Salon' }, to: { device: 'b', peer: 'pb', name: 'Mur de la cuisine' } }))
    await nextTick()
    expect(w.findAll('[data-name-tail]').length).toBe(0)
    expect(w.findAll('.mh-pair__name').map((x) => x.text())).toEqual(['Salon', 'Mur de la cuisine'])
  })

  it('says which screen would move on the plan, or nothing', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed())
    await nextTick()
    expect(w.find('.mh-pair__note').exists()).toBe(false)
    s.pairingEvent(proposed({ id: 'p2', moves: 'a' }))
    await nextTick()
    expect(w.find('.mh-pair__note').text()).toBe('Cet écran sera déplacé sur le plan')
    s.pairingEvent(proposed({ id: 'p3', moves: 'b' }))
    await nextTick()
    expect(w.find('.mh-pair__note').text()).toBe('Écran B sera déplacé sur le plan')
  })

  it('draws the countdown from `remaining`, over the ttl prop', async () => {
    const { s, w } = make({ ttl: 4000 })
    s.pairingEvent(proposed())
    await nextTick()
    const bar = () => (w.find('.mh-pair__bar').element as HTMLElement).style.transform
    expect(bar()).toBe('scaleX(1)')
    await tick(2000)
    expect(bar()).toBe('scaleX(0.5)')
    expect(w.find('.mh-pair__time').attributes('aria-hidden')).toBe('true')
  })

  it('calls the controller and emits when a button is pressed', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({ id: 'k1' }))
    await nextTick()
    expect(w.find('[data-accept]').text()).toBe('Accepter')
    expect(w.find('[data-decline]').text()).toBe('Refuser')
    expect(w.findAll('button').every((b) => b.element.tagName === 'BUTTON' && b.attributes('type') === 'button')).toBe(true)
    await w.find('[data-accept]').trigger('click')
    expect(s.acceptPairing).toHaveBeenCalledWith('k1')
    expect(w.emitted('accept')?.[0]).toEqual(['k1'])
    await w.find('[data-decline]').trigger('click')
    expect(s.declinePairing).toHaveBeenCalledWith('k1')
    expect(w.emitted('decline')?.[0]).toEqual(['k1'])
  })

  it('declines with Escape from inside the card only, and never takes the focus', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({ id: 'k2' }))
    await nextTick()
    expect(document.activeElement).toBe(document.body)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(s.declinePairing).not.toHaveBeenCalled()
    await w.find('[data-accept]').trigger('keydown', { key: 'Escape' })
    expect(s.declinePairing).toHaveBeenCalledWith('k2')
  })

  it('confirms an answer for about 2 s, then goes; an expiry says nothing; `end` carries the phase', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed())
    await nextTick()
    s.pairingEvent({ phase: 'accepted', ...proposalOf() })
    await nextTick()
    expect(w.find('.mh-pair__card').exists()).toBe(false)
    expect(w.find('.mh-pair__done').text()).toBe('Écrans placés')
    expect(w.find('[role="status"]').text()).toBe('Écrans placés')
    await tick(2100)
    expect(w.find('.mh-pair__done').exists()).toBe(false)
    s.pairingEvent(proposed({ id: 'p2' }))
    s.pairingEvent({ phase: 'declined', ...proposalOf({ id: 'p2' }) })
    await nextTick()
    expect(w.find('.mh-pair__done').text()).toBe('Placement refusé')
    await tick(2100)
    s.pairingEvent(proposed({ id: 'p3' }))
    s.pairingEvent({ phase: 'expired', ...proposalOf({ id: 'p3' }) })
    await nextTick()
    expect(w.find('.mh-pair__done').exists()).toBe(false)
    expect(w.find('.mh-pair__card').exists()).toBe(false)
    expect(w.emitted('end')?.map((e) => e[0])).toEqual(['accepted', 'declined', 'expired'])
  })

  it('shows the hint chip near the edge of an exit while no proposal is open, and `hint: false` turns it off', async () => {
    const { s, w } = make()
    s.pairingEvent({ phase: 'exit', id: 'e1', edge: 'right', pos: 0.3 })
    await nextTick()
    const chip = w.find('.mh-pair__hint')
    expect(chip.text()).toBe('Continuez sur l’autre écran pour le placer ici')
    expect(chip.classes()).toContain('mh-pair__hint--right')
    expect((chip.element as HTMLElement).style.getPropertyValue('--mh-pair-pos')).toBe('0.3')
    expect(w.find('[role="status"]').text()).toBe('Continuez sur l’autre écran pour le placer ici')
    s.pairingEvent(proposed())
    await nextTick()
    expect(w.find('.mh-pair__hint').exists()).toBe(false)
    const off = make({ hint: false })
    off.s.pairingEvent({ phase: 'exit', id: 'e1', edge: 'right', pos: 0.3 })
    await nextTick()
    expect(off.w.find('.mh-pair__hint').exists()).toBe(false)
    await tick(2600)
    expect(w.find('.mh-pair__hint').exists()).toBe(false)
  })

  it('takes its texts from the prop and the provider, and the placement from the prop', async () => {
    const { s, w } = make({ texts: { pairAccept: 'Yes', pairTitleRight: 'Put {name} right?' }, placement: 'bottom' })
    s.pairingEvent(proposed())
    await nextTick()
    expect(title(w)).toBe('Put Écran B right?')
    expect(w.find('[data-accept]').text()).toBe('Yes')
    expect(w.find('[data-decline]').text()).toBe('Refuser')
    expect(w.classes()).toContain('mh-pair--bottom')
    const auto = make()
    auto.s.pairingEvent(proposed())
    await nextTick()
    expect(auto.w.classes()).toContain('mh-pair--right')
  })

  it('is a labelled group, announced politely through a status line, without focus', async () => {
    const { s, w } = make()
    s.pairingEvent(proposed({ moves: 'b' }))
    await nextTick()
    const card = w.find('.mh-pair__card')
    expect(card.attributes('role')).toBe('group')
    expect(document.getElementById(card.attributes('aria-labelledby')!)?.textContent).toContain('Écran B')
    const live = w.find('[role="status"]')
    expect(live.attributes('aria-live')).toBe('polite')
    expect(live.attributes('aria-atomic')).toBe('true')
    expect(live.text().replaceAll(' ', ' ')).toBe('Placer « Écran B » à droite de cet écran ?. Écran B sera déplacé sur le plan')
    expect(card.element.contains(document.activeElement)).toBe(false)
  })

  it('replaces the card with the default slot, which gets the state', async () => {
    let seen: any = null
    const { s, w } = make({}, 'b')
    const w2 = mountIn(MHandoffPairing, { spatial: s.raw, reduced: false }, { default: (st: any) => { seen = st; return h('em', { class: 'mine' }, st.other?.name ?? '-') } })
    s.pairingEvent(proposed())
    await nextTick()
    expect(w2.find('.mine').text()).toBe('Écran A')
    expect(w2.find('.mh-pair__card').exists()).toBe(false)
    expect(seen.side).toBe('left')
    seen.accept()
    expect(s.acceptPairing).toHaveBeenCalledWith('p1')
    expect(w.find('.mh-pair__card').exists()).toBe(true)
  })

  it('stays empty and quiet with an object that has no pairing', async () => {
    const w = mountIn(MHandoffPairing, { spatial: fakeSpatial().spatial })
    await nextTick()
    expect(w.find('.mh-pair__card').exists()).toBe(false)
  })
})

describe('MHandoffSpatial: entries and pairing', () => {
  const make = (props: Record<string, unknown> = {}, slots: Record<string, any> = {}) => {
    const f = fakeHandoff(), s = fakeSpatial([N('right', 'p1')], { pairing: { self: 'a' } })
    const w = mountIn(MHandoffSpatial, { handoff: f.handoff, spatial: s.raw, reduced: false, ...props }, { default: () => h('p', 'vue'), ...slots })
    return { f, s, w }
  }
  beforeEach(() => {
    FakeAudio.made = []
    vi.stubGlobal('AudioContext', FakeAudio)
    setNavigator('vibrate', vi.fn(() => true))
  })

  it('calls `entries` with the host element and the spatial object, then its cleanup on unmount', () => {
    const cleanup = vi.fn()
    const entries = vi.fn((_el: HTMLElement, _sp: unknown) => cleanup)
    const { w, s } = make({ entries })
    expect(entries).toHaveBeenCalledTimes(1)
    expect(entries.mock.calls[0]![0]).toBe(w.element)
    expect(entries.mock.calls[0]![1]).toBe(s.raw)
    expect(cleanup).not.toHaveBeenCalled()
    w.unmount()
    wrappers = []
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('cleans up and calls again when `spatial` changes, and accepts an `entries` that returns nothing', async () => {
    const cleanup = vi.fn()
    const entries = vi.fn((_el: HTMLElement, _sp: unknown) => cleanup)
    const { w } = make({ entries })
    const s2 = fakeSpatial([], { pairing: { self: 'a' } })
    await w.setProps({ spatial: s2.raw })
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(entries).toHaveBeenCalledTimes(2)
    expect(entries.mock.calls[1]![1]).toBe(s2.raw)
    const bare = make({ entries: () => undefined })
    expect(() => bare.w.unmount()).not.toThrow()
    wrappers = wrappers.filter((x) => x !== bare.w)
  })

  it('does nothing without `entries`', () => {
    expect(() => make()).not.toThrow()
  })

  it('renders the pairing card inside the wrapper, bound to the same spatial', async () => {
    const { w, s } = make()
    s.pairingEvent(proposed())
    await nextTick()
    expect(w.find('.mh-sp .mh-pair__card').exists()).toBe(true)
    await w.find('[data-accept]').trigger('click')
    expect(s.acceptPairing).toHaveBeenCalledWith('p1')
  })

  it('`pairing: false` renders no card, and a spatial with no pairing renders nothing of it', async () => {
    const { w, s } = make({ pairing: false })
    s.pairingEvent(proposed())
    await nextTick()
    expect(w.find('.mh-pair').exists()).toBe(false)
    expect(s.pairingListeners()).toBe(0)
    const f = fakeHandoff()
    const old = mountIn(MHandoffSpatial, { handoff: f.handoff, spatial: fakeSpatial().spatial, reduced: false })
    expect(old.find('.mh-pair').exists()).toBe(false)
  })

  it('replaces the card with the `pairing` slot', async () => {
    const { w, s } = make({}, { pairing: (st: any) => h('b', { class: 'own' }, `${st.other?.name}|${st.side}`) })
    s.pairingEvent(proposed())
    await nextTick()
    expect(w.find('.own').text()).toBe('Écran B|right')
    expect(w.find('.mh-pair__card').exists()).toBe(false)
  })
})

describe('bindLayoutSpatial: the mode at the release wins', () => {
  const hostEl = () => {
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 100, top: 50, right: 900, bottom: 650, width: 800, height: 600, x: 100, y: 50, toJSON() {} }) as DOMRect
    return el
  }

  it('Alt pressed only at the release: one more move carries the copy, then end', () => {
    const s = fakeSpatial(), l = stubLayout()
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl())
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1, mods: {} })
    l.fire({ phase: 'move', at: { x: 500, y: 350 }, id: 1, mods: {} })
    s.move.mockClear()
    const order: string[] = []
    s.move.mockImplementation(() => { order.push('move') })
    s.end.mockImplementation(async () => { order.push('end'); return null })
    l.fire({ phase: 'end', at: { x: 890, y: 350 }, id: 1, cancelled: false, mods: { alt: true } })
    expect(s.move).toHaveBeenCalledTimes(1)
    expect(s.move).toHaveBeenCalledWith({ x: 790, y: 300 }, { mode: 'copy' })
    expect(s.end).toHaveBeenCalledWith({ x: 790, y: 300 })
    expect(order).toEqual(['move', 'end'])
  })

  it('Alt let go before the end gives a move; no change of mode adds no move; no modifiers add none', () => {
    const s = fakeSpatial(), l = stubLayout()
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl())
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 1 })
    l.fire({ phase: 'move', at: { x: 500, y: 350 }, id: 1, mods: { alt: true } })
    s.move.mockClear()
    l.fire({ phase: 'end', at: { x: 890, y: 350 }, id: 1, mods: { alt: false } })
    expect(s.move).toHaveBeenCalledWith({ x: 790, y: 300 }, { mode: 'move' })
    expect(s.end).toHaveBeenCalledTimes(1)

    s.move.mockClear()
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 2 })
    l.fire({ phase: 'move', at: { x: 500, y: 350 }, id: 2, mods: { alt: true } })
    s.move.mockClear()
    l.fire({ phase: 'end', at: { x: 890, y: 350 }, id: 2, mods: { alt: true } })   // same mode: a move would flatten a throw
    l.fire({ phase: 'start', at: { x: 130, y: 90 }, id: 3 })
    l.fire({ phase: 'end', at: { x: 890, y: 350 }, id: 3 })                          // the event says nothing about modifiers
    expect(s.move).not.toHaveBeenCalled()
  })

  it('with the chips controller: Alt at the release only, on a chip, is a copy; elsewhere the spatial gets it', async () => {
    const f = fakeHandoff(), s = fakeSpatial(), l = stubLayout()
    const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.y < 40 ? 'a' : null), closeDelay: 0, escape: false })
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl(), drag)
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1, mods: {} })
    l.fire({ phase: 'end', at: { x: 300, y: 20 }, id: 1, mods: { alt: true } })
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
    await flush()

    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 2, mods: {} })
    l.fire({ phase: 'end', at: { x: 895, y: 300 }, id: 2, mods: { alt: true } })
    await flush()
    expect(s.move).toHaveBeenLastCalledWith({ x: 795, y: 250 }, { mode: 'copy' })
    expect(s.end).toHaveBeenCalledWith({ x: 795, y: 250 })
    drag.dispose()
  })
})

describe('bindLayoutSpatial: an edge drop goes in the mode of the chips controller', () => {
  const hostEl = () => {
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 100, top: 50, right: 900, bottom: 650, width: 800, height: 600, x: 100, y: 50, toJSON() {} }) as DOMRect
    return el
  }
  /** A mode chip of 100 x 40 client px at (400, 600). */
  const modeChip = () => {
    const el = document.createElement('button')
    el.getBoundingClientRect = () => ({ left: 400, top: 600, right: 500, bottom: 640, width: 100, height: 40, x: 400, y: 600, toJSON() {} }) as DOMRect
    return el
  }
  const setup = () => {
    const f = fakeHandoff(), s = fakeSpatial(), l = stubLayout()
    const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.y < 40 ? 'a' : null), closeDelay: 0, escape: false })
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl(), drag)
    return { f, s, l, drag }
  }

  it('the mode chosen on the controller (the mode chips, the switch) is the one the spatial controller gets, with no Alt', async () => {
    const { f, s, l, drag } = setup()
    drag.setMode('copy')
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1, mods: {} })
    expect(s.start).toHaveBeenCalledWith({ x: 200, y: 250 }, { mode: 'copy' })
    l.fire({ phase: 'move', at: { x: 600, y: 300 }, id: 1, mods: {} })
    expect(s.move).toHaveBeenLastCalledWith({ x: 500, y: 250 }, { mode: 'copy' })
    s.move.mockClear()
    l.fire({ phase: 'end', at: { x: 895, y: 300 }, id: 1, mods: {} })
    await flush()
    expect(s.move).not.toHaveBeenCalled()                 // same mode as the last move: no extra move
    expect(s.end).toHaveBeenCalledWith({ x: 795, y: 250 })
    expect(f.send).not.toHaveBeenCalled()

    drag.setMode('move')
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 2, mods: {} })
    expect(s.start).toHaveBeenLastCalledWith({ x: 200, y: 250 }, { mode: 'move' })
    l.fire({ phase: 'end', at: { x: 895, y: 300 }, id: 2 })
    drag.dispose()
  })

  it('Alt still makes a copy over a chosen move, and a chosen copy stays a copy without Alt', () => {
    const { s, l, drag } = setup()
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1, mods: {} })
    l.fire({ phase: 'move', at: { x: 600, y: 300 }, id: 1, mods: { alt: true } })
    expect(s.move).toHaveBeenLastCalledWith({ x: 500, y: 250 }, { mode: 'copy' })
    l.fire({ phase: 'move', at: { x: 610, y: 300 }, id: 1, mods: { alt: false } })
    expect(s.move).toHaveBeenLastCalledWith({ x: 510, y: 250 }, { mode: 'move' })
    drag.setMode('copy')
    l.fire({ phase: 'move', at: { x: 620, y: 300 }, id: 1, mods: { alt: false } })
    expect(s.move).toHaveBeenLastCalledWith({ x: 520, y: 250 }, { mode: 'copy' })
    l.fire({ phase: 'end', at: { x: 620, y: 300 }, id: 1, cancelled: true })
    drag.dispose()
  })

  it('a mode chosen during the drag after the last move is carried by one more move at the release, even with no modifiers', async () => {
    const { s, l, drag } = setup()
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
    l.fire({ phase: 'move', at: { x: 600, y: 300 }, id: 1 })
    drag.setMode('copy')                                  // a hold on the mode chip completed while the pointer was still
    s.move.mockClear()
    const order: string[] = []
    s.move.mockImplementation(() => { order.push('move') })
    s.end.mockImplementation(async () => { order.push('end'); return null })
    l.fire({ phase: 'end', at: { x: 895, y: 300 }, id: 1 })
    await flush()
    expect(s.move).toHaveBeenCalledTimes(1)
    expect(s.move).toHaveBeenCalledWith({ x: 795, y: 250 }, { mode: 'copy' })
    expect(order).toEqual(['move', 'end'])
    drag.dispose()
  })

  it('released over a mode chip: the chip wins, the mode is chosen, nothing is sent by a chip or by an edge, the band stays open', async () => {
    const { f, s, l, drag } = setup()
    drag.registerAction('copy', modeChip())
    expect(drag.hitAction({ x: 450, y: 620 })).toBe('copy')
    expect(drag.hitAction({ x: 300, y: 300 })).toBe(null)
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
    l.fire({ phase: 'move', at: { x: 450, y: 620 }, id: 1 })
    expect(drag.overAction).toBe('copy')
    l.fire({ phase: 'end', at: { x: 450, y: 620 }, id: 1 })
    await flush()
    expect(s.cancel).toHaveBeenCalledTimes(1)
    expect(s.end).not.toHaveBeenCalled()
    expect(f.send).not.toHaveBeenCalled()
    expect(drag.mode).toBe('copy')
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(false)
    drag.dispose()
  })

  it('without a controller nothing changes: Alt alone decides', () => {
    const s = fakeSpatial(), l = stubLayout()
    bindLayoutSpatial(l.layout, 'send', s.spatial, hostEl())
    l.fire({ phase: 'start', at: { x: 300, y: 300 }, id: 1 })
    expect(s.start).toHaveBeenCalledWith({ x: 200, y: 250 }, { mode: 'move' })
    l.fire({ phase: 'move', at: { x: 600, y: 300 }, id: 1, mods: { alt: true } })
    expect(s.move).toHaveBeenLastCalledWith({ x: 500, y: 250 }, { mode: 'copy' })
  })
})

describe('the pieces follow what changes', () => {
  it('MHandoffEdges does not aim while the pointer is over a mode chip (the chip wins)', async () => {
    const f = fakeHandoff()
    const drag = createHandoffDrag(f.handoff, { hit: () => null })
    const chip = document.createElement('button')
    chip.getBoundingClientRect = () => ({ left: 400, top: 600, right: 500, bottom: 640, width: 100, height: 40, x: 400, y: 600, toJSON() {} }) as DOMRect
    drag.registerAction('copy', chip)
    const s = fakeSpatial([N('right', 'p1')])
    const w = mountIn(MHandoffEdges, { spatial: s.spatial, drag })
    drag.start({ x: 10, y: 10 })
    s.aim(aimedAt())
    await nextTick()
    expect(edgeEl(w, 'right').find('.mh-glow:not(.mh-glow--in)').classes()).toContain('is-on')
    drag.move({ x: 450, y: 620 })                           // onto the mode chip
    await nextTick()
    expect(edgeEl(w, 'right').find('.mh-glow:not(.mh-glow--in)').classes()).not.toContain('is-on')
    drag.move({ x: 10, y: 10 })
    await nextTick()
    expect(edgeEl(w, 'right').find('.mh-glow:not(.mh-glow--in)').classes()).toContain('is-on')
    drag.dispose()
  })

  it('MHandoffEdges follows its `drag` prop (the chips under the pointer silence the aim of the new controller)', async () => {
    const f = fakeHandoff()
    const d1 = createHandoffDrag(f.handoff, { hit: () => null })
    const d2 = createHandoffDrag(f.handoff, { hit: () => 'a' })
    const s = fakeSpatial([N('right', 'p1')])
    const w = mountIn(MHandoffEdges, { spatial: s.spatial, drag: d1 })
    s.aim(aimedAt())
    await nextTick()
    expect(edgeEl(w, 'right').find('.mh-glow:not(.mh-glow--in)').classes()).toContain('is-on')
    await w.setProps({ drag: d2 })
    d2.start({ x: 0, y: 0 })                                // over a chip of d2
    await nextTick()
    expect(edgeEl(w, 'right').find('.mh-glow:not(.mh-glow--in)').classes()).not.toContain('is-on')
    d1.dispose()
    d2.dispose()
  })

  it('MHandoffSpatial and MHandoffArrive accept no handoff yet, then follow it', async () => {
    const f = fakeHandoff()
    const s = fakeSpatial()
    const w = mountIn(MHandoffSpatial, { handoff: null, spatial: s.spatial }, { default: () => h('p', 'vue') })
    expect(w.find('.mh-sp').exists()).toBe(true)
    expect(f.listeners()).toBe(0)
    await w.setProps({ handoff: f.handoff })
    expect(f.listeners()).toBeGreaterThan(0)
    await w.setProps({ handoff: null })
    expect(f.listeners()).toBe(0)
    const a = mountIn(MHandoffArrive, {}, { default: () => h('p', 'vue') })
    await a.setProps({ handoff: f.handoff })
    expect(f.listeners()).toBe(1)
    await a.setProps({ handoff: null })
    expect(f.listeners()).toBe(0)
  })
})
