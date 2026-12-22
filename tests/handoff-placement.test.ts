import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MHandoffPlacement,
  MPLACEMENT_DEFAULT_TEXTS,
  builtinSnap,
  provideMPlacementTexts,
  type ArrangementLike,
  type PlacedScreenLike,
  type SpatialLike,
  type SpatialScreenLike,
} from '../src/handoff'

const P = MPLACEMENT_DEFAULT_TEXTS

const dev = (device: string, extra: Partial<SpatialScreenLike> = {}): SpatialScreenLike => ({
  device,
  peer: `peer-${device}`,
  name: `Écran ${device}`,
  placed: null,
  self: false,
  ...extra,
})

/** A spatial of plain objects: a mutable list, spies on place / unplace, and events you emit by hand. */
function fakeSpatial(initial: SpatialScreenLike[]) {
  let list = initial.map((s) => ({ ...s }))
  const sets = { arrangement: new Set<(a: ArrangementLike) => void>(), screens: new Set<(l: SpatialScreenLike[]) => void>() }
  const arrangement = (): ArrangementLike => ({
    v: 1,
    t: 1,
    screens: Object.fromEntries(list.filter((s) => s.placed).map((s) => [s.device, { ...s.placed! }])),
  })
  const spatial = {
    arrangement,
    place: vi.fn((rect: PlacedScreenLike, device?: string) => {
      const id = device ?? list.find((s) => s.self)!.device
      list = list.map((s) => (s.device === id ? { ...s, placed: { ...rect } } : s))
    }),
    unplace: vi.fn((device?: string) => {
      const id = device ?? list.find((s) => s.self)!.device
      list = list.map((s) => (s.device === id ? { ...s, placed: null } : s))
    }),
    screens: () => list.map((s) => ({ ...s })),
    on(type: 'arrangement' | 'screens', fn: never) {
      ;(sets[type] as Set<unknown>).add(fn)
      return () => { (sets[type] as Set<unknown>).delete(fn) }
    },
  }
  return {
    spatial: spatial as unknown as SpatialLike,
    raw: spatial,
    /** Another screen changes the plan. */
    remote(device: string, placed: PlacedScreenLike | null) {
      list = list.map((s) => (s.device === device ? { ...s, placed: placed ? { ...placed } : null } : s))
      sets.arrangement.forEach((f) => f(arrangement()))
    },
    setOnline(device: string, online: boolean) {
      list = list.map((s) => (s.device === device ? { ...s, peer: online ? `peer-${device}` : null } : s))
      sets.screens.forEach((f) => f(list.map((s) => ({ ...s }))))
    },
    listeners: () => sets.arrangement.size + sets.screens.size,
  }
}
type Fake = ReturnType<typeof fakeSpatial>

// The plan is 600 x 340 px, the tray sits under it. With the default 1000 x 560 mm world the scale is 0.55 px/mm.
const PLAN = { left: 0, top: 0, width: 600, height: 340 }
const TRAY = { left: 0, top: 400, width: 400, height: 90 }
const asRect = (r: { left: number; top: number; width: number; height: number }) => ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON() {} }) as DOMRect

let wrappers: VueWrapper[] = []
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.matches('[data-plan]')) return asRect(PLAN)
    if (this.matches('[data-tray]')) return asRect(TRAY)
    if (this.matches('.mhpl-chip')) return asRect({ left: 10, top: 430, width: 120, height: 44 })
    if (this.style.left) return asRect({ left: parseFloat(this.style.left), top: parseFloat(this.style.top), width: parseFloat(this.style.width), height: parseFloat(this.style.height) })
    return asRect({ left: 0, top: 0, width: 0, height: 0 })
  })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
const mountIt = (f: Fake, props: Record<string, unknown> = {}) => {
  const w = mount(MHandoffPlacement, { props: { spatial: f.spatial, ...props }, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const px = (el: Element, k: 'left' | 'top' | 'width' | 'height') => parseFloat((el as HTMLElement).style[k])
const byDevice = (w: VueWrapper<any>, id: string) => w.find(`[data-device="${id}"]`)
const ptr = (type: string, x: number, y: number, extra: Record<string, unknown> = {}) =>
  new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, ...extra })
/** pointerdown, moves, pointerup on one element (a pointer event with pointerId 1). */
async function drag(el: Element, from: [number, number], moves: [number, number][], release = true) {
  const send = (type: string, [x, y]: [number, number]) => {
    const e = ptr(type, x, y) as MouseEvent & { pointerId?: number; pointerType?: string }
    Object.defineProperty(e, 'pointerId', { value: 1 })
    Object.defineProperty(e, 'pointerType', { value: 'mouse' })
    el.dispatchEvent(e)
  }
  send('pointerdown', from)
  await nextTick()
  for (const m of moves) { send('pointermove', m); await nextTick() }
  if (release) { send('pointerup', moves.at(-1) ?? from); await nextTick() }
}
/** The plan with A (self) and B side by side: A at 0..300, B at 300..600 mm. */
const twoPlaced = () => fakeSpatial([
  dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }),
  dev('b', { placed: { x: 300, y: 0, width: 300, height: 190 } }),
])
// With A and B placed the world is 1000 x 560 mm starting at (-200, -185): left(mm) = 25 + (x + 200) * 0.55, top(mm) = 16 + (y + 185) * 0.55.
const toPxX = (mm: number) => 25 + (mm + 200) * 0.55
const toPxY = (mm: number) => 16 + (mm + 185) * 0.55
const roundSnap = (_a: ArrangementLike, _d: string, r: PlacedScreenLike, _o?: { within?: number }) => ({ x: Math.round(r.x), y: Math.round(r.y), width: r.width, height: r.height })

describe('the plan', () => {
  it('draws the placed screens at their scaled position and the others in the tray', async () => {
    const f = fakeSpatial([
      dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { placed: { x: 300, y: 0, width: 300, height: 190 } }),
      dev('c', { name: 'Téléphone' }),
    ])
    const w = mountIt(f)
    const a = w.find('[data-plan] [data-device="a"]').element
    const b = w.find('[data-plan] [data-device="b"]').element
    expect(px(a, 'left')).toBeCloseTo(toPxX(0), 1)
    expect(px(a, 'top')).toBeCloseTo(toPxY(0), 1)
    expect(px(a, 'width')).toBeCloseTo(300 * 0.55, 1)
    expect(px(a, 'height')).toBeCloseTo(190 * 0.55, 1)
    expect(px(b, 'left')).toBeCloseTo(toPxX(300), 1)
    expect(w.find('[data-plan] [data-device="c"]').exists()).toBe(false)
    const chip = w.find('[data-tray] [data-device="c"]')
    expect(chip.exists()).toBe(true)
    expect(chip.text()).toContain('Téléphone')
    expect(w.find('[data-tray]').attributes('aria-labelledby')).toBeTruthy()
    expect(w.find('[data-tray] h3').text()).toBe('Non placés')
  })

  it('says the tray is empty when everything is placed', () => {
    const w = mountIt(twoPlaced())
    expect(w.find('[data-tray-empty]').text()).toBe(P.trayEmpty)
  })

  it('marks this screen and dims the ones offline', () => {
    const f = fakeSpatial([
      dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { peer: null, placed: { x: 300, y: 0, width: 300, height: 190 } }),
      dev('c', { peer: null }),
    ])
    const w = mountIt(f)
    const a = byDevice(w, 'a')
    expect(a.classes()).toContain('mhpl-dev--self')
    expect(a.text()).toContain('Cet écran')
    expect(a.attributes('aria-label')).toContain('Cet écran')
    expect(byDevice(w, 'b').classes()).toContain('mhpl-dev--offline')
    expect(byDevice(w, 'b').text()).toContain('Hors ligne')
    expect(byDevice(w, 'b').attributes('aria-label')).toContain('Hors ligne')
    expect(byDevice(w, 'c').classes()).toContain('mhpl-dev--offline')
    expect(a.classes()).not.toContain('mhpl-dev--offline')
  })

  it('picks an icon by form: from `form`, `meta.form`, or from the size', () => {
    const f = fakeSpatial([
      dev('a', { form: 'tv', placed: { x: 0, y: 0, width: 1200, height: 700 } }),
      dev('b', { meta: { form: 'phone' } }),
      dev('c', { placed: null }),
    ])
    const w = mountIt(f, { formOf: (s: SpatialScreenLike) => (s.device === 'c' ? 'tablet' : (s.form as any) ?? (s.meta?.form as any)) })
    // lucide `tv` has an `m17 2-5 5-5-5` path, `smartphone` a 12x20 rect, `tablet` a 16x20 rect
    expect(byDevice(w, 'a').find('path').attributes('d')).toBe('m17 2-5 5-5-5')
    expect(byDevice(w, 'b').find('rect').attributes('width')).toBe('12')
    expect(byDevice(w, 'c').find('rect').attributes('width')).toBe('16')
  })

  it('keeps the end of names that only differ by it, in the plan and in the tray, and leaves the others whole', () => {
    const f = fakeSpatial([
      dev('a', { name: 'Chrome sur Mac Studio · 4F2A', placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { name: 'Chrome sur Mac Studio · 91C7', placed: { x: 300, y: 0, width: 300, height: 190 } }),
      dev('c', { name: 'Chrome sur Mac Studio · 5E0B' }),
      dev('d', { name: 'Téléphone de Marc', placed: { x: 0, y: 400, width: 100, height: 190 } }),
    ])
    const w = mountIt(f)
    const tails = (sel: string) => w.findAll(sel).map((x) => x.find('[data-name-tail]').exists() ? x.find('[data-name-tail]').text() : null)
    expect(tails('[data-plan] [data-device="a"] .mhpl-dev__name')).toEqual(['4F2A'])
    expect(tails('[data-plan] [data-device="b"] .mhpl-dev__name')).toEqual(['91C7'])
    expect(tails('[data-tray] .mhpl-dev__name')).toEqual(['5E0B'])
    expect(w.find('[data-device="d"] .mhpl-dev__name [data-name-tail]').exists()).toBe(false)
    expect(w.find('[data-device="a"] .mhpl-dev__name').attributes('title')).toBe('Chrome sur Mac Studio · 4F2A')
    expect(w.find('[data-device="a"] .mhpl-dev__name').text()).toBe('Chrome sur Mac Studio · 4F2A')
  })

  it('draws a seam where two edges touch, not where they do not', () => {
    const f = fakeSpatial([
      dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { placed: { x: 300, y: 50, width: 300, height: 190 } }),
      dev('c', { placed: { x: 0, y: 400, width: 300, height: 190 } }),
    ])
    const w = mountIt(f)
    const seams = w.findAll('.mhpl-seam')
    expect(seams.length).toBe(1)
    expect(seams[0]!.attributes('data-seam')).toBe('a|b')
    expect(seams[0]!.classes()).toContain('mhpl-seam--v')
    // the shared part is 50..190 mm along the edge
    expect(px(seams[0]!.element, 'height')).toBeCloseTo(140 * px(byDevice(w, 'a').element, 'width') / 300, 0)
  })

  it('follows a change made by another screen, and offline / online events', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    expect(w.findAll('.mhpl-seam').length).toBe(1)
    f.remote('b', { x: 700, y: 0, width: 300, height: 190 })
    await flush()
    expect(w.findAll('.mhpl-seam').length).toBe(0)
    f.remote('b', null)
    await flush()
    expect(w.find('[data-plan] [data-device="b"]').exists()).toBe(false)
    expect(w.find('[data-tray] [data-device="b"]').exists()).toBe(true)
    f.setOnline('b', false)
    await flush()
    expect(w.find('[data-tray] [data-device="b"]').classes()).toContain('mhpl-dev--offline')
  })

  it('unsubscribes with the scope', () => {
    const f = twoPlaced()
    const w = mountIt(f)
    expect(f.listeners()).toBe(2)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })

  it('has replaceable texts', () => {
    const f = twoPlaced()
    const Host = defineComponent({ setup() { provideMPlacementTexts({ reset: 'Reset', trayLabel: 'Unplaced' }); return () => h(MHandoffPlacement, { spatial: f.spatial }) } })
    const w = mount(Host, { attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    expect(w.find('[data-reset]').text()).toBe('Reset')
    expect(w.find('[data-tray] h3').text()).toBe('Unplaced')
  })
})

describe('dragging', () => {
  it('shows a ghost for a device dragged in from the tray, and commits nothing while it moves', async () => {
    const f = fakeSpatial([dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }), dev('c')])
    const w = mountIt(f, { snap: roundSnap })
    const chip = w.find('[data-tray] [data-device="c"]').element
    await drag(chip, [50, 450], [[300, 200], [420, 150]], false)
    expect(w.find('[data-ghost]').exists()).toBe(true)
    expect(w.find('[data-tray] [data-device="c"]').classes()).toContain('mhpl-chip--dragging')
    expect(f.raw.place).not.toHaveBeenCalled()
  })

  it('commits the drop of a tray device with the default 300 x 190 mm', async () => {
    const f = fakeSpatial([dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }), dev('c')])
    const w = mountIt(f, { snap: roundSnap })
    await drag(w.find('[data-tray] [data-device="c"]').element, [50, 450], [[300, 200], [420, 150]])
    expect(f.raw.place).toHaveBeenCalledTimes(1)
    const [rect, device] = f.raw.place.mock.calls[0]!
    expect(device).toBe('c')
    expect(rect.width).toBe(300)
    expect(rect.height).toBe(190)
    // the pointer holds the centre of the ghost: 420 px -> mm, minus half the width
    const mmX = -350 + (420 - 25) / 0.55 - 150
    const mmY = -185 + (150 - 16) / 0.55 - 95
    expect(rect.x).toBe(Math.round(mmX))
    expect(rect.y).toBe(Math.round(mmY))
    await flush()
    expect(w.find('[data-plan] [data-device="c"]').exists()).toBe(true)
    expect(w.find('[data-ghost]').exists()).toBe(false)
  })

  it('uses `selfSize` for this device and `defaultSize` when given', async () => {
    const f = fakeSpatial([dev('a', { self: true }), dev('c')])
    const w = mountIt(f, { snap: roundSnap, selfSize: { width: 340, height: 210 }, defaultSize: (s: SpatialScreenLike) => (s.device === 'c' ? { width: 70, height: 150 } : { width: 1, height: 1 }) })
    // defaultSize wins over selfSize
    await drag(w.find('[data-tray] [data-device="a"]').element, [50, 450], [[300, 200]])
    expect(f.raw.place.mock.calls[0]![0]).toMatchObject({ width: 1, height: 1 })
    await drag(w.find('[data-tray] [data-device="c"]').element, [50, 450], [[200, 200]])
    expect(f.raw.place.mock.calls[1]![0]).toMatchObject({ width: 70, height: 150 })
    const g = fakeSpatial([dev('a', { self: true })])
    const w2 = mountIt(g, { snap: roundSnap, selfSize: { width: 340, height: 210 } })
    await drag(w2.find('[data-tray] [data-device="a"]').element, [50, 450], [[300, 200]])
    expect(g.raw.place.mock.calls[0]![0]).toMatchObject({ width: 340, height: 210 })
  })

  it('moves a placed device, applies the snap, and commits once on release (not per move)', async () => {
    const f = twoPlaced()
    const snap = vi.fn(roundSnap)
    const w = mountIt(f, { snap })
    const el = byDevice(w, 'b').element
    const x0 = toPxX(300) + 20
    const y0 = toPxY(0) + 20
    await drag(el, [x0, y0], [[x0 + 30, y0 + 10], [x0 + 60, y0 + 20], [x0 + 55, y0 + 22]], false)
    expect(snap).toHaveBeenCalled()
    expect(snap.mock.calls[0]![1]).toBe('b')
    expect(snap.mock.calls[0]![3]?.within).toBeGreaterThan(0)
    expect(f.raw.place).not.toHaveBeenCalled()
    // the rectangle follows the pointer while dragging
    expect(px(el, 'left')).toBeCloseTo(toPxX(300) + 55, 0)
    expect(byDevice(w, 'b').classes()).toContain('mhpl-dev--dragging')
    const up = ptr('pointerup', x0 + 55, y0 + 22)
    Object.defineProperty(up, 'pointerId', { value: 1 })
    el.dispatchEvent(up)
    await nextTick()
    expect(f.raw.place).toHaveBeenCalledTimes(1)
    const [rect, device] = f.raw.place.mock.calls[0]!
    expect(device).toBe('b')
    expect(rect.x).toBe(Math.round(300 + 55 / 0.55))
    expect(rect.y).toBe(Math.round(22 / 0.55))
    expect(rect.width).toBe(300)
  })

  it('does not move anything for a click, only selects', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    const el = byDevice(w, 'b').element
    await drag(el, [toPxX(300) + 5, toPxY(0) + 5], [[toPxX(300) + 6, toPxY(0) + 6]])
    expect(f.raw.place).not.toHaveBeenCalled()
    expect(f.raw.unplace).not.toHaveBeenCalled()
    expect(byDevice(w, 'b').attributes('aria-pressed')).toBe('true')
  })

  it('snaps edges together with the built-in snap, and never overlaps', async () => {
    const f = fakeSpatial([
      dev('a', { self: true, placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { placed: { x: 600, y: 0, width: 300, height: 190 } }),
    ])
    const w = mountIt(f)
    const el = byDevice(w, 'b').element
    // drag B (at 600) left to 308 mm: within the snap distance of A's right edge
    const startX = toPxX(600) + 10
    const y = toPxY(0) + 10
    const dxPx = -(292 * 0.55)
    await drag(el, [startX, y], [[startX + dxPx / 2, y], [startX + dxPx, y]])
    expect(f.raw.place).toHaveBeenCalledTimes(1)
    expect(f.raw.place.mock.calls[0]![0]).toMatchObject({ x: 300, y: 0 })
    // and far onto A: pushed out, never overlapping
    await flush()
    const el2 = byDevice(w, 'b').element
    const sx = px(el2, 'left') + 10
    const sy = px(el2, 'top') + 10
    await drag(el2, [sx, sy], [[sx - 150 * 0.55, sy], [sx - 160 * 0.55, sy]])
    const rect = f.raw.place.mock.calls[1]![0] as PlacedScreenLike
    expect(rect.x >= 300 || rect.x + rect.width <= 0).toBe(true)
  })

  it('unplaces a device dropped back on the tray', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    const el = byDevice(w, 'b').element
    const x0 = toPxX(300) + 10
    const y0 = toPxY(0) + 10
    await drag(el, [x0, y0], [[x0, y0 + 100], [100, 440]], false)
    expect(w.find('[data-tray]').classes()).toContain('mhpl-tray--hot')
    expect(f.raw.unplace).not.toHaveBeenCalled()
    const up = ptr('pointerup', 100, 440)
    Object.defineProperty(up, 'pointerId', { value: 1 })
    el.dispatchEvent(up)
    await flush()
    expect(f.raw.unplace).toHaveBeenCalledTimes(1)
    expect(f.raw.unplace).toHaveBeenCalledWith('b')
    expect(f.raw.place).not.toHaveBeenCalled()
    expect(w.find('[data-tray] [data-device="b"]').exists()).toBe(true)
  })

  it('a device taken from the tray and put back on it places nothing', async () => {
    const f = fakeSpatial([dev('a', { self: true }), dev('c')])
    const w = mountIt(f)
    await drag(w.find('[data-tray] [data-device="c"]').element, [50, 450], [[300, 200], [60, 440]])
    expect(f.raw.place).not.toHaveBeenCalled()
    expect(f.raw.unplace).not.toHaveBeenCalled()
  })

  it('keeps the view still while dragging, and lets a remote change in without fighting the drag', async () => {
    const f = twoPlaced()
    const w = mountIt(f, { snap: roundSnap })
    const a = byDevice(w, 'a').element
    const left = px(a, 'left')
    const el = byDevice(w, 'b').element
    const x0 = toPxX(300) + 10
    await drag(el, [x0, toPxY(0) + 10], [[x0 + 40, toPxY(0) + 10]], false)
    f.remote('a', { x: -400, y: 0, width: 300, height: 190 })
    await flush()
    // the dragged rectangle is where the pointer holds it; the scale did not change
    expect(px(byDevice(w, 'b').element, 'left')).toBeCloseTo(toPxX(300) + 40, 0)
    expect(px(byDevice(w, 'a').element, 'width')).toBeCloseTo(300 * 0.55, 1)
    expect(px(byDevice(w, 'a').element, 'left')).not.toBeCloseTo(left, 0)
  })

  it('cancels a drag with Escape', async () => {
    const f = twoPlaced()
    const w = mountIt(f, { snap: roundSnap })
    const el = byDevice(w, 'b').element
    const x0 = toPxX(300) + 10
    await drag(el, [x0, toPxY(0) + 10], [[x0 + 40, toPxY(0) + 10]], false)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    const up = ptr('pointerup', x0 + 40, toPxY(0) + 10)
    Object.defineProperty(up, 'pointerId', { value: 1 })
    el.dispatchEvent(up)
    await nextTick()
    expect(f.raw.place).not.toHaveBeenCalled()
    expect(px(byDevice(w, 'b').element, 'left')).toBeCloseTo(toPxX(300), 0)
  })
})

describe('keyboard', () => {
  it('moves a rectangle by 10 mm with the arrows and by 1 mm with Shift, committing each time', async () => {
    const f = fakeSpatial([dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } })])
    const w = mountIt(f)
    expect(byDevice(w, 'a').element.tagName).toBe('BUTTON')
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowRight' })
    expect(f.raw.place).toHaveBeenLastCalledWith({ x: 10, y: 0, width: 300, height: 190 }, 'a')
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowDown', shiftKey: true })
    expect(f.raw.place).toHaveBeenLastCalledWith({ x: 10, y: 1, width: 300, height: 190 }, 'a')
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowLeft' })
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowUp' })
    expect(f.raw.place).toHaveBeenLastCalledWith({ x: 0, y: -9, width: 300, height: 190 }, 'a')
    expect(f.raw.place).toHaveBeenCalledTimes(4)
  })

  it('does not move through a neighbour', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowRight' })
    // A already touches B: the step is pushed back, nothing to place
    expect(f.raw.place).not.toHaveBeenCalled()
  })

  it('unplaces with Delete', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    await byDevice(w, 'b').trigger('keydown', { key: 'Delete' })
    expect(f.raw.unplace).toHaveBeenCalledWith('b')
    await flush()
    expect(w.find('[data-tray] [data-device="b"]').exists()).toBe(true)
    expect(w.find('[data-live]').text()).toBe('Écran b : retiré du plan')
  })

  it('places a device of the tray with Enter, to the right of the others', async () => {
    const f = fakeSpatial([dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } }), dev('c')])
    const w = mountIt(f)
    await w.find('[data-tray] [data-device="c"]').trigger('keydown', { key: 'Enter' })
    expect(f.raw.place).toHaveBeenCalledWith({ x: 300, y: 0, width: 300, height: 190 }, 'c')
    await flush()
    expect(w.find('[data-live]').text()).toBe('Écran c : à droite de Écran a')
  })

  it('announces where a device ended up: each neighbour it touches, or none', async () => {
    const f = fakeSpatial([
      dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } }),
      dev('b', { placed: { x: 300, y: 0, width: 300, height: 190 } }),
      dev('c', { placed: { x: 0, y: 190, width: 300, height: 190 } }),
    ])
    const w = mountIt(f)
    const live = () => w.find('[data-live]').text()
    // c sits under a (and b only brushes its corner); one step down leaves it alone
    await byDevice(w, 'c').trigger('keydown', { key: 'ArrowDown' })
    await flush()
    expect(live()).toBe('Écran c : sans voisin')
    await byDevice(w, 'c').trigger('keydown', { key: 'ArrowUp' })
    await flush()
    expect(live()).toBe('Écran c : sous Écran a')
    // b slides 1 mm down: still right of a, and only brushing c's corner
    await byDevice(w, 'b').trigger('keydown', { key: 'ArrowDown', shiftKey: true })
    await flush()
    expect(live()).toBe('Écran b : à droite de Écran a')
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowLeft' })
    await flush()
    expect(live()).toBe('Écran a : au-dessus de Écran c')
    await byDevice(w, 'a').trigger('keydown', { key: 'ArrowRight' })
    await flush()
    expect(live()).toBe('Écran a : à gauche de Écran b, au-dessus de Écran c')
  })

  it('announces after a drop with the pointer too', async () => {
    const f = fakeSpatial([dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } }), dev('c')])
    const w = mountIt(f)
    await drag(w.find('[data-tray] [data-device="c"]').element, [50, 450], [[toPxX(300) + 40, toPxY(0) + 52], [toPxX(300) + 82, toPxY(0) + 52]])
    await flush()
    expect(w.find('[data-live]').text()).toBe('Écran c : à droite de Écran a')
  })
})

describe('size, remove, reset', () => {
  it('edits the width and height of the selected rectangle, in cm', async () => {
    const f = fakeSpatial([dev('a', { placed: { x: 0, y: 0, width: 300, height: 190 } }), dev('b')])
    const w = mountIt(f)
    expect(w.find('[data-size]').exists()).toBe(false)
    await byDevice(w, 'a').trigger('focus')
    const width = w.find('[data-width]')
    expect((width.element as HTMLInputElement).value).toBe('30')
    expect((w.find('[data-height]').element as HTMLInputElement).value).toBe('19')
    expect(w.find('[data-size] legend').text()).toBe('Taille de Écran a')
    await width.setValue('34.5')
    await width.trigger('change')
    expect(f.raw.place).toHaveBeenLastCalledWith({ x: 0, y: 0, width: 345, height: 190 }, 'a')
    await w.find('[data-height]').setValue('21')
    await w.find('[data-height]').trigger('change')
    expect(f.raw.place).toHaveBeenLastCalledWith({ x: 0, y: 0, width: 345, height: 210 }, 'a')
  })

  it('has a remove button on the selected rectangle', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    expect(w.find('[data-remove]').exists()).toBe(false)
    await byDevice(w, 'b').trigger('focus')
    const rm = w.find('[data-remove="b"]')
    expect(rm.attributes('aria-label')).toBe('Retirer Écran b du plan')
    await rm.trigger('click')
    expect(f.raw.unplace).toHaveBeenCalledWith('b')
  })

  it('resets after a confirmation, and not without it', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    expect(w.find('[data-confirm]').exists()).toBe(false)
    await w.find('[data-reset]').trigger('click')
    await flush()
    expect(w.find('[data-confirm]').text()).toContain('Retirer tous les écrans du plan ?')
    expect(f.raw.unplace).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(w.find('[data-reset-cancel]').element)
    await w.find('[data-reset-cancel]').trigger('click')
    await flush()
    expect(w.find('[data-confirm]').exists()).toBe(false)
    expect(f.raw.unplace).not.toHaveBeenCalled()
    await w.find('[data-reset]').trigger('click')
    await w.find('[data-reset-confirm]').trigger('click')
    await flush()
    expect(f.raw.unplace).toHaveBeenCalledTimes(2)
    expect(f.raw.unplace.mock.calls.map((c) => c[0]).sort()).toEqual(['a', 'b'])
    expect(w.findAll('[data-plan] [data-device]').length).toBe(0)
    expect(w.find('[data-reset]').attributes('disabled')).toBeDefined()
  })

  it('cancels the confirmation with Escape', async () => {
    const f = twoPlaced()
    const w = mountIt(f)
    await w.find('[data-reset]').trigger('click')
    await w.find('[data-confirm]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-confirm]').exists()).toBe(false)
  })
})

describe('builtinSnap', () => {
  const arr = (screens: Record<string, PlacedScreenLike>): ArrangementLike => ({ v: 1, t: 1, screens })
  it('touches the nearest edge within range, aligns, and leaves far rectangles alone', () => {
    const a = arr({ a: { x: 0, y: 0, width: 300, height: 190 } })
    expect(builtinSnap(a, 'b', { x: 310, y: 8, width: 100, height: 100 }, { within: 25 })).toEqual({ x: 300, y: 0, width: 100, height: 100 })
    expect(builtinSnap(a, 'b', { x: 400, y: 8, width: 100, height: 100 }, { within: 25 })).toEqual({ x: 400, y: 8, width: 100, height: 100 })
  })
  it('never overlaps, and ignores the device itself', () => {
    const a = arr({ a: { x: 0, y: 0, width: 300, height: 190 }, b: { x: 900, y: 900, width: 10, height: 10 } })
    const r = builtinSnap(a, 'b', { x: 100, y: 50, width: 100, height: 100 }, { within: 0 })
    const overlap = r.x < 300 && r.x + 100 > 0 && r.y < 190 && r.y + 100 > 0
    expect(overlap).toBe(false)
  })
})
