import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createPages } from 'gesture-os/pages'
import { MPresence, MPresenceAvatars, MPresenceCursors, MPresencePings, isSubSpace, spaceMatches, type CursorLike, type ParticipantLike, type PingLike, type PingsLike, type PlaceCanvasLike, type PresenceLike } from '../src/presence'
import { MAppStage, MAppSwitcher, MAppIcon } from '../src/apps'
import { MPagesNav } from '../src/pages'
import { MHome } from '../src/home'
import { MHandsHud } from '../src/hands'
import { DEFAULT_EASE, bezier, findIcon, lerpRect, parseEase, startZoom, zoomPose, isVisibleRect } from '../src/apps/zoom'
import { readFileSync } from 'node:fs'

let wrappers: VueWrapper[] = []
const track = <T extends VueWrapper>(w: T): T => { wrappers.push(w); return w }
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 800 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  vi.useRealTimers()
  delete (HTMLElement.prototype as any).clientWidth
  delete (HTMLElement.prototype as any).clientHeight
  delete (HTMLElement.prototype as any).offsetWidth
  delete (HTMLElement.prototype as any).offsetHeight
})

const P = (id: string, extra: Partial<ParticipantLike> = {}): ParticipantLike => ({
  id, name: `Nom ${id}`, color: '#3366cc', role: 'full', owner: false, self: false, cursor: null, following: null, kind: 'own', ...extra,
})
function fakePresence(list: ParticipantLike[]) {
  const cursorSubs = new Set<(e: { id: string; cursor: CursorLike | null }) => void>()
  const partSubs = new Set<(l: readonly ParticipantLike[]) => void>()
  const presence = {
    get self() { return list.find((p) => p.self)! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor: vi.fn(), follow: vi.fn(), setRole: vi.fn(),
    on(type: string, fn: never) {
      const set = (type === 'cursor' ? cursorSubs : type === 'participants' ? partSubs : new Set()) as Set<unknown>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as PresenceLike
  return {
    presence,
    emit(id: string, c: CursorLike | null) {
      const p = list.find((x) => x.id === id)
      if (p) p.cursor = c
      cursorSubs.forEach((f) => f({ id, cursor: c }))
    },
  }
}
const team = () => [P('me', { self: true, kind: 'self', color: '#16a34a', cursor: { x: 0.2, y: 0.2 } }), P('ada', { name: 'Ada', color: '#d4143c' })]
const frame = async () => { await new Promise((r) => setTimeout(r, 40)); await nextTick() }

describe('spaces and sub-spaces', () => {
  it('spaceMatches takes the space itself and its sub-spaces, nothing else', () => {
    expect(spaceMatches(undefined, 'canvas:a')).toBe(true)
    expect(spaceMatches('canvas:a', undefined)).toBe(true)
    expect(spaceMatches('canvas:a', 'canvas:a')).toBe(true)
    expect(spaceMatches('canvas:a', 'canvas:a/room-1')).toBe(true)
    expect(spaceMatches('canvas:a', 'canvas:a/room-1/desk')).toBe(true)
    expect(spaceMatches('canvas:a', 'canvas:ab')).toBe(false)
    expect(spaceMatches('canvas:a', 'canvas:a/')).toBe(false)
    expect(spaceMatches('canvas:a', 'canvas:b/x')).toBe(false)
    expect(spaceMatches('canvas:a/x', 'canvas:a')).toBe(false)
  })
  it('isSubSpace is strict', () => {
    expect(isSubSpace('canvas:a', 'canvas:a/x')).toBe(true)
    expect(isSubSpace('canvas:a', 'canvas:a')).toBe(false)
    expect(isSubSpace('canvas:a', undefined)).toBe(false)
  })

  it('cursors of a sub-space are drawn on the canvas surface, and only those of its own tree', async () => {
    const f = fakePresence(team().concat(P('bob', { name: 'Bob' }), P('cy', { name: 'Cy' })))
    const w = track(mount(MPresenceCursors, { props: { presence: f.presence, space: 'canvas:a' }, attachTo: document.body }))
    f.emit('ada', { x: 0.1, y: 0.1, space: 'canvas:a' })
    f.emit('bob', { x: 0.1, y: 0.1, space: 'canvas:a/kitchen' })
    f.emit('cy', { x: 0.1, y: 0.1, space: 'canvas:ab' })
    await frame()
    expect(w.findAll('.mp-cursor').map((c) => c.attributes('data-participant')).sort()).toEqual(['ada', 'bob'])
  })

  it('MPresence with a canvas shows the cursors of its sub-spaces', async () => {
    const f = fakePresence(team().concat(P('bob', { name: 'Bob' })))
    const canvas = { id: 'a', space: 'canvas:a', shown: true, here: () => [], on: () => () => {} } as unknown as PlaceCanvasLike
    const w = track(mount(MPresence, { props: { presence: f.presence, canvas }, attachTo: document.body }))
    f.emit('bob', { x: 0.5, y: 0.5, space: 'canvas:a/room' })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
  })

  it('pings of a sub-space are marked too', async () => {
    const now = Date.now()
    const items: PingLike[] = [
      { id: '1', from: 'ada', at: { x: 0.5, y: 0.5, space: 'canvas:a/room' }, time: now, until: now + 5000 },
      { id: '2', from: 'ada', at: { x: 0.5, y: 0.5, space: 'canvas:ab' }, time: now, until: now + 5000 },
    ]
    const pings = { ping: vi.fn(), list: () => items, on: () => () => {} } as unknown as PingsLike
    const f = fakePresence(team())
    const w = track(mount(MPresencePings, { props: { presence: f.presence, pings, space: 'canvas:a' }, attachTo: document.body }))
    await nextTick(); await nextTick()
    expect(w.findAll('.mp-ping').map((m) => m.attributes('data-ping'))).toEqual(['1'])
  })

  it('avatars with a canvas also list those aiming at one of its sub-spaces', async () => {
    const f = fakePresence(team().concat(P('bob', { name: 'Bob', cursor: { x: 0, y: 0, space: 'canvas:a/room' } }), P('cy', { name: 'Cy', cursor: { x: 0, y: 0, space: 'canvas:b' } })))
    const canvas = { id: 'a', space: 'canvas:a', shown: true, here: () => [f.presence.get('ada')!], on: () => () => {} } as unknown as PlaceCanvasLike
    const w = track(mount(MPresenceAvatars, { props: { presence: f.presence, canvas }, attachTo: document.body }))
    await nextTick()
    const ids = w.findAll('[data-participant]').map((a) => a.attributes('data-participant')).sort()
    expect(ids).toEqual(['ada', 'bob'])
  })
})

describe('a dimmed cursor and ping', () => {
  it('keeps the cursor in place with data-dim, and takes it off again', async () => {
    const f = fakePresence(team())
    const map = vi.fn((c: CursorLike, b: { width: number; height: number }) => ({ x: c.x * b.width, y: c.y * b.height, dim: c.x > 0.5 }))
    const w = track(mount(MPresenceCursors, { props: { presence: f.presence, map }, attachTo: document.body }))
    f.emit('ada', { x: 0.75, y: 0.5 })
    await frame()
    const el = w.find<HTMLElement>('[data-participant="ada"]').element
    expect(el.hasAttribute('data-dim')).toBe(true)
    expect(el.style.transform).toBe('translate3d(600px, 200px, 0)')
    f.emit('ada', { x: 0.25, y: 0.5 })
    await frame()
    expect(w.find<HTMLElement>('[data-participant="ada"]').element).toBe(el)
    expect(el.hasAttribute('data-dim')).toBe(false)
  })

  it('a null map still hides it, a plain {x, y} is never dim, refresh follows the map', async () => {
    const f = fakePresence(team())
    let dim: boolean | undefined = true
    const w = track(mount(MPresenceCursors, { props: { presence: f.presence, map: () => ({ x: 10, y: 10, dim }) }, attachTo: document.body }))
    f.emit('ada', { x: 0.5, y: 0.5 })
    await frame()
    const el = w.find<HTMLElement>('[data-participant="ada"]').element
    expect(el.hasAttribute('data-dim')).toBe(true)
    dim = undefined
    ;(w.vm as any).refresh()
    await frame()
    expect(el.hasAttribute('data-dim')).toBe(false)
    await w.setProps({ map: () => null })
    await frame()
    expect(w.find('.mp-cursor').exists()).toBe(false)
  })

  it('has the dim styles for the arrow and label, in both themes, with no motion under reduced motion', () => {
    const src = readFileSync('src/presence/MPresenceCursors.vue', 'utf8')
    expect(src).toMatch(/\.mp-cursor\[data-dim\] \.mp-cursor__arrow \{\s*opacity: 0\.55/)
    expect(src).toMatch(/stroke-dasharray/)
    expect(src).toMatch(/fill: none/)
    expect(src).toMatch(/\.mp-cursor\[data-dim\] \.mp-cursor__label,[\s\S]*?opacity: 0\.7/)
    expect(src).toMatch(/border-color: var\(--mp-color/)
    expect(src).toMatch(/var\(--foreground/)       // a token, so the text follows the theme
    expect(src).toMatch(/opacity 150ms ease/)
    const reduced = src.slice(src.indexOf('@media (prefers-reduced-motion'))
    expect(reduced).toMatch(/\.mp-cursor__label[\s\S]*transition: none/)
  })

  it('marks a dimmed ping with data-dim and keeps it on screen', async () => {
    const now = Date.now()
    const items: PingLike[] = [{ id: '1', from: 'ada', at: { x: 0.25, y: 0.5 }, time: now, until: now + 5000 }]
    const pings = { ping: vi.fn(), list: () => items, on: () => () => {} } as unknown as PingsLike
    const f = fakePresence(team())
    const w = track(mount(MPresencePings, { props: { presence: f.presence, pings, map: (c: CursorLike, b: { width: number; height: number }) => ({ x: c.x * b.width, y: c.y * b.height, dim: true }) }, attachTo: document.body }))
    await nextTick(); await nextTick()
    const m = w.find<HTMLElement>('.mp-ping')
    expect(m.element.hasAttribute('data-dim')).toBe(true)
    expect(m.element.style.transform).toBe('translate3d(200px, 200px, 0)')
    expect(w.findAll('.mp-ping-chip')).toHaveLength(0)
    const src = readFileSync('src/presence/MPresencePings.vue', 'utf8')
    expect(src).toMatch(/\.mp-ping\[data-dim\] \.mp-ping__ring \{\s*border-style: dashed/)
  })
})

describe('the zoom maths', () => {
  const stage = { left: 0, top: 0, width: 800, height: 600 }
  it('puts the stage back when e = 1 and draws the icon rectangle when e = 0', () => {
    const end = zoomPose(stage, stage, 12, 1)
    expect(end.transform).toBe('translate(0px, 0px) scale(1)')
    expect(end.clipPath).toBe('inset(0px 0px 0px 0px round 0px)')
    expect(end.opacity).toBe('1')
    const icon = { left: 100, top: 500, width: 60, height: 60 }
    const start = zoomPose(icon, stage, 14, 0)
    expect(start.opacity).toBe('0')
    // one uniform scale: the larger of the two ratios, so the clip is the icon's proportions
    expect(start.transform).toContain('scale(0.1)')
    expect(start.clipPath).toContain('round 140px')   // 14 px on screen = 140 px before the scale
  })
  it('maps the visible part exactly onto the rectangle', () => {
    const rect = { left: 100, top: 500, width: 60, height: 40 }
    const pose = zoomPose(rect, stage, 0, 0.5)
    const [, tx, ty, s] = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(pose.transform)!.map(Number) as number[]
    const [, iy, ix] = /inset\(([-\d.]+)px ([-\d.]+)px/.exec(pose.clipPath)!.map(Number) as number[]
    expect(tx! + s! * ix!).toBeCloseTo(100, 1)
    expect(ty! + s! * iy!).toBeCloseTo(500, 1)
    expect(s! * (800 - 2 * ix!)).toBeCloseTo(60, 0)
    expect(s! * (600 - 2 * iy!)).toBeCloseTo(40, 0)
  })
  it('interpolates rectangles, parses the ease token, and has a curve that starts and ends where it should', () => {
    expect(lerpRect({ left: 0, top: 0, width: 10, height: 10 }, { left: 10, top: 20, width: 30, height: 30 }, 0.5)).toEqual({ left: 5, top: 10, width: 20, height: 20 })
    const e = parseEase('cubic-bezier(0.65, 0, 0.35, 1)')
    expect(e(0)).toBe(0)
    expect(e(1)).toBe(1)
    expect(e(0.5)).toBeCloseTo(0.5, 2)
    expect(e(0.1)).toBeLessThan(0.1)
    expect(parseEase('')(0.3)).toBeCloseTo(DEFAULT_EASE(0.3), 6)
    expect(parseEase('ease')(0.3)).toBeCloseTo(DEFAULT_EASE(0.3), 6)
    expect(bezier(0, 0, 1, 1)(0.4)).toBeCloseTo(0.4, 3)
  })
  it('only sees an icon that is on screen', () => {
    const view = { width: 1000, height: 800 }
    expect(isVisibleRect({ left: 10, top: 10, width: 50, height: 50 }, view)).toBe(true)
    expect(isVisibleRect({ left: 10, top: 10, width: 0, height: 50 }, view)).toBe(false)
    expect(isVisibleRect({ left: 1200, top: 10, width: 50, height: 50 }, view)).toBe(false)
    expect(isVisibleRect({ left: -80, top: 10, width: 50, height: 50 }, view)).toBe(false)
  })
})

/** An element whose rectangle we choose. */
function withRect(el: Element, r: { left: number; top: number; width: number; height: number }) {
  el.getBoundingClientRect = () => ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top, toJSON() {} }) as DOMRect
}
function sized(w = 800, h = 600) {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => w })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => h })
}

describe('startZoom', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }); sized() })
  const box = () => {
    const stage = document.createElement('div')
    const el = document.createElement('div')
    stage.appendChild(el)
    document.body.appendChild(stage)
    const icon = document.createElement('div')
    document.body.appendChild(icon)
    withRect(icon, { left: 100, top: 500, width: 60, height: 60 })
    return { stage, el, icon }
  }

  it('opens from the icon to the stage, draws the first frame at once and leaves no style behind', async () => {
    const { stage, el, icon } = box()
    const z = startZoom({ el, stage, origin: () => icon, direction: 'open', ms: 450 })
    expect(el.getAttribute('data-ma-zoom')).toBe('open')
    expect(el.style.transform).toContain('scale(0.1')        // already on the icon, no frame at the final place
    expect(el.style.opacity).toBe('0')
    vi.advanceTimersByTime(225)
    expect(z.e()).toBeGreaterThan(0.3)
    expect(z.e()).toBeLessThan(0.7)
    vi.advanceTimersByTime(300)
    expect(await z.done).toBe(true)
    expect(el.getAttribute('data-ma-zoom')).toBeNull()
    expect(el.style.transform).toBe('')
    expect(el.style.clipPath).toBe('')
    expect(el.style.opacity).toBe('')
  })

  it('reads the icon again at every frame', () => {
    const { stage, el, icon } = box()
    startZoom({ el, stage, origin: () => icon, direction: 'open', ms: 450 })
    const before = el.style.transform
    withRect(icon, { left: 400, top: 500, width: 60, height: 60 })
    vi.advanceTimersByTime(32)
    expect(el.style.transform).not.toBe(before)
  })

  it('measures the stage by its layout box, not by the host rectangle that carries the transform', () => {
    const { stage, el, icon } = box()
    const spy = vi.fn(() => ({ left: 0, top: 0, width: 5, height: 5 }) as DOMRect)
    el.getBoundingClientRect = spy
    startZoom({ el, stage, origin: () => icon, direction: 'open', ms: 450 })
    vi.advanceTimersByTime(100)
    expect(spy).not.toHaveBeenCalled()
  })

  it('closes back to the icon along the same curve, and a reversal continues from where it was', async () => {
    const { stage, el, icon } = box()
    const closing = startZoom({ el, stage, origin: () => icon, direction: 'close', ms: 380 })
    expect(closing.e()).toBe(1)
    vi.advanceTimersByTime(190)
    const mid = closing.e()
    expect(mid).toBeGreaterThan(0.3)
    expect(mid).toBeLessThan(0.7)
    closing.cancel()
    expect(await closing.done).toBe(false)
    expect(el.style.transform).not.toBe('')           // the next one takes over without a gap
    const opening = startZoom({ el, stage, origin: () => icon, direction: 'open', from: mid, ms: 450 })
    expect(opening.e()).toBeCloseTo(mid, 5)
    vi.advanceTimersByTime(500)
    expect(await opening.done).toBe(true)
    expect(el.style.transform).toBe('')
  })

  it('ends at once when there is no icon and nothing was ever read', async () => {
    const { stage, el } = box()
    const z = startZoom({ el, stage, origin: () => null, direction: 'open' })
    expect(await z.done).toBe(true)
    expect(el.style.transform).toBe('')
  })

  it('finds the visible tile of an icon by its id', () => {
    const a = document.createElement('button')
    a.setAttribute('data-ma-icon', 'paint')
    const tile = document.createElement('span')
    tile.className = 'ma-icon__tile'
    a.appendChild(tile)
    document.body.appendChild(a)
    expect(findIcon(document, 'paint')).toBeNull()          // no layout in jsdom: an icon with no rectangle is not visible
    withRect(tile, { left: 10, top: 10, width: 56, height: 56 })
    expect(findIcon(document, 'paint')).toBe(tile)
    expect(findIcon(document, 'other')).toBeNull()
  })
})

describe('MAppStage zoom', () => {
  let apps: Apps<any>
  beforeEach(() => {
    apps = createApps()
    apps.register({ id: 'paint', name: 'Paint' })
    apps.register({ id: 'notes', name: 'Notes' })
    sized()
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  })
  afterEach(() => apps.destroy())
  const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }
  const icon = (id: string, rect = { left: 100, top: 500, width: 56, height: 56 }) => {
    const b = document.createElement('button')
    b.setAttribute('data-ma-icon', id)
    const tile = document.createElement('span')
    tile.className = 'ma-icon__tile'
    b.appendChild(tile)
    document.body.appendChild(b)
    withRect(tile, rect)
    return tile
  }
  const hostEl = (w: VueWrapper<any>, run: string) => w.find<HTMLElement>(`[data-ma-app="${run}"]`).element

  it('does not zoom what is on the stage at the start, nor without a visible icon', async () => {
    const w = track(mount(MAppStage as any, { props: { apps }, attachTo: document.body })) as VueWrapper<any>
    void apps.open('paint')
    await settle()
    expect(hostEl(w, apps.runs()[0]!.run).hasAttribute('data-ma-zoom')).toBe(false)
    void apps.open('notes')
    await settle()
    expect(w.findAll('[data-ma-zoom]')).toHaveLength(0)   // no icon in the page: the plain fade
  })

  it('opens from the icon tile, then shrinks back to it when the application leaves the front', async () => {
    icon('paint')
    icon('notes', { left: 300, top: 500, width: 56, height: 56 })
    const w = track(mount(MAppStage as any, { props: { apps }, attachTo: document.body })) as VueWrapper<any>
    void apps.open('paint')
    await settle()
    const paint = apps.runs().find((r) => r.app === 'paint')!.run
    const el = hostEl(w, paint)
    expect(el.getAttribute('data-ma-zoom')).toBe('open')
    expect(el.style.transform).toMatch(/scale\(0\.0/)
    expect(el.style.transformOrigin).toBe('0 0')
    vi.advanceTimersByTime(500)
    expect(el.hasAttribute('data-ma-zoom')).toBe(false)
    expect(el.style.transform).toBe('')
    void apps.open('notes')
    await settle()
    expect(el.getAttribute('data-ma-zoom')).toBe('close')       // paint leaves, notes opens: both at once
    const notes = hostEl(w, apps.runs().find((r) => r.app === 'notes')!.run)
    expect(notes.getAttribute('data-ma-zoom')).toBe('open')
    vi.advanceTimersByTime(500)
    expect(el.hasAttribute('data-ma-zoom')).toBe(false)
    expect(notes.hasAttribute('data-ma-zoom')).toBe(false)
  })

  it('is turned off by zoom=false, and by prefers-reduced-motion (the 200 ms fade stays)', async () => {
    icon('paint')
    const w = track(mount(MAppStage as any, { props: { apps, zoom: false }, attachTo: document.body })) as VueWrapper<any>
    void apps.open('paint')
    await settle()
    expect(w.findAll('[data-ma-zoom]')).toHaveLength(0)
    await w.setProps({ zoom: true })
    const real = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never
    try {
      void apps.open('notes')
      await settle()
      icon('notes')
      void apps.open('paint')
      await settle()
      expect(w.findAll('[data-ma-zoom]')).toHaveLength(0)
    } finally { window.matchMedia = real }
  })

  it('takes another origin from zoom-origin: a rectangle, an element or a function', async () => {
    icon('paint')
    const w = track(mount(MAppStage as any, { props: { apps, zoomOrigin: { left: 0, top: 0, width: 80, height: 80 } }, attachTo: document.body })) as VueWrapper<any>
    void apps.open('paint')
    await settle()
    const el = hostEl(w, apps.runs()[0]!.run)
    expect(el.getAttribute('data-ma-zoom')).toBe('open')
    expect(el.style.transform).toContain('translate(')
    expect(el.style.transform).toMatch(/translate\(-?[\d.]+px, -?[\d.]+px\) scale\(0\.1/)
    vi.advanceTimersByTime(500)
    const spot = document.createElement('div'); document.body.appendChild(spot); withRect(spot, { left: 600, top: 100, width: 40, height: 40 })
    const fn = vi.fn(() => spot)
    await w.setProps({ zoomOrigin: fn })
    void apps.open('notes')
    await settle()
    expect(fn).toHaveBeenCalled()
  })

  it('has the css: transitions stand aside, nothing but transform, clip-path and opacity', () => {
    const src = readFileSync('src/apps/MAppStage.vue', 'utf8')
    expect(src).toMatch(/\.ma-app\[data-ma-zoom\] \{[^}]*transition: none/)
    expect(src).not.toMatch(/getBoundingClientRect\(\)\s*\n?.*host/)
  })
})

describe('controls placed by the app', () => {
  it('MPagesNav gives a slot after its buttons, and no position of its own', async () => {
    const pages = createPages({ pages: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] })
    const w = track(mount(MPagesNav as any, { props: { pages }, slots: { after: '<span class="mine">+</span>' }, attachTo: document.body })) as VueWrapper<any>
    await nextTick()
    const kids = [...w.element.children].map((c) => c.className)
    expect(w.find('.mine').exists()).toBe(true)
    expect(kids[kids.length - 1]).toBe('mine')
    const src = readFileSync('src/pages/MPagesNav.vue', 'utf8')
    const rule = /\.mpg-nav \{[^}]*\}/.exec(src)![0]
    expect(rule).not.toMatch(/\b(top|bottom|left|right|inset|fixed|absolute)\b/)
  })

  it('MHome draws the app’s own bar from the slot nav, and keeps its default one placeable by variables', () => {
    const src = readFileSync('src/home/MHome.vue', 'utf8')
    expect(src).toMatch(/<slot name="nav"/)
    expect(src).toMatch(/--mhm-nav-left/)
    expect(src).toMatch(/--mhm-nav-bottom/)
    expect(src).toMatch(/--mhm-nav-room/)
    expect(MHome).toBeTruthy()
  })

  it('MAppSwitcher has no px size left but its 44 px targets, takes --ma-u, and can wrap', async () => {
    const src = readFileSync('src/apps/MAppSwitcher.vue', 'utf8')
    const css = src.slice(src.indexOf('<style>'))
    expect(css).toMatch(/--_u: var\(--ma-u, 1px\)/)
    const lengths = [...css.matchAll(/(?<![\w-])(\d+(?:\.\d+)?)px/g)].map((m) => css.slice(Math.max(0, m.index! - 40), m.index! + 6))
    // what is left: borders and hairlines (1px), the 44 px minimum, the --ma-u default itself and the reduced-motion/blur lines
    const bad = lengths.filter((l) => !/(blur\(14px\)|--glass-shadow|1px|--_target: max\(44px|--ma-u, 1px|--ma-gap, calc|--ma-card-w, calc)/.test(l) && !/outline: 1px/.test(l))
    expect(bad).toEqual([])

    const apps = createApps()
    apps.register({ id: 'paint', name: 'Paint' })
    apps.register({ id: 'notes', name: 'Notes' })
    void apps.open('paint')
    apps.setSwitcher(true)
    const w = track(mount(MAppSwitcher as any, { props: { apps }, attachTo: document.body, global: { stubs: { transition: false, 'transition-group': false } } })) as VueWrapper<any>
    await nextTick()
    expect(w.find('.ma-switcher').classes()).not.toContain('ma-switcher--wrap')
    await w.setProps({ wrap: 'wrap' })
    expect(w.find('.ma-switcher').classes()).toContain('ma-switcher--wrap')
    expect(css).toMatch(/\.ma-switcher--wrap \.ma-switcher__cards \{[^}]*flex-wrap: wrap/)
    apps.destroy()
  })

  it('no other control of pages, apps and home is placed at a fixed corner', () => {
    for (const f of ['src/pages/MPagesNav.vue', 'src/apps/MAppIcon.vue', 'src/apps/MAppSwitcher.vue']) {
      const css = readFileSync(f, 'utf8')
      expect(css).not.toMatch(/position:\s*fixed/)
    }
    const home = readFileSync('src/home/MHome.vue', 'utf8')
    expect(home).not.toMatch(/position:\s*fixed/)
  })
})

describe('MHandsHud holdsOff as a list', () => {
  const wall = (o: Record<string, unknown> = {}) => ({ engaged: true, x: 0.5, y: 0.5, pose: 'open', hold: null, drag: null, pinched: false, pinchHold: 0, ...o })
  function hudWith(w: any, holdsOff: boolean | string[]) {
    const state = { hand: w as any }
    const hands = {
      dominant: 'auto', on: () => () => {}, pose: () => null, poses: () => ({ hand: null, offhand: null }),
      wall: (r: string) => (r === 'hand' ? state.hand : null), finder: { active: false, x: 0, y: 0, two: false },
    } as any
    const wrapper = track(mount(MHandsHud as any, { props: { hands, holdsOff }, attachTo: document.body })) as VueWrapper<any>
    return { wrapper, state }
  }
  const wait = async (ms = 80) => { await new Promise((r) => setTimeout(r, ms)); await nextTick() }

  it('switches off only the listed gestures', async () => {
    const { wrapper, state } = hudWith(wall({ hold: { kind: 'thumbsUp', progress: 0.5 } }), ['victory'])
    await wait()
    expect(wrapper.find('.m-hands-hud__hold').attributes('data-ring')).toBe('thumbsUp')
    state.hand = wall({ hold: { kind: 'victory', progress: 0.5 } })
    await wait(320)
    expect(wrapper.find('.m-hands-hud__hold').exists()).toBe(false)
    state.hand = wall({ hold: null, pinchHold: 0.6 })
    await wait(320)
    expect(wrapper.find('.m-hands-hud__hold').attributes('data-ring')).toBe('press')
  })

  it('["fist", "palm"] hides the fist drag and its hint, keeps the pinch drag and the rings', async () => {
    const { wrapper, state } = hudWith(wall({ drag: { by: 'fist', axis: null, offset: 0 } }), ['fist', 'palm'])
    await wait(320)
    expect(wrapper.findAll('.m-hands-hud__chev')).toHaveLength(0)
    expect(wrapper.find('.m-hands-hud__hint').exists()).toBe(false)
    state.hand = wall({ drag: { by: 'pinch', axis: null, offset: 0 }, hold: { kind: 'victory', progress: 0.4 } })
    await wait(320)
    expect(wrapper.findAll('.m-hands-hud__chev')).toHaveLength(2)
    expect(wrapper.find('.m-hands-hud__hold').attributes('data-ring')).toBe('victory')
  })

  it('["pinch"] hides the pinch drag, and an empty list hides nothing; the boolean keeps its meaning', async () => {
    const { wrapper, state } = hudWith(wall({ drag: { by: 'pinch', axis: null, offset: 0 } }), ['pinch'])
    await wait(320)
    expect(wrapper.findAll('.m-hands-hud__chev')).toHaveLength(0)
    state.hand = wall({ drag: { by: 'fist', axis: null, offset: 0 }, hold: { kind: 'thumbsUp', progress: 0.5 } })
    await wait(320)
    expect(wrapper.findAll('.m-hands-hud__chev')).toHaveLength(4)
    await wrapper.setProps({ holdsOff: [] })
    await wait(320)
    expect(wrapper.find('.m-hands-hud__hold').exists()).toBe(true)
    await wrapper.setProps({ holdsOff: true })
    await wait(320)
    expect(wrapper.findAll('.m-hands-hud__chev')).toHaveLength(0)
    expect(wrapper.find('.m-hands-hud__hold').exists()).toBe(false)
  })
})

void defineComponent; void h; void MAppIcon
