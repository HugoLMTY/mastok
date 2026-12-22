import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { MLayout, MLAYOUT_TEXTS_EN } from '../src/layout'
import { createMastok } from '../src/locale'

/** A place a test changes by hand, with the shape of `LayoutPlace` / `AppPlace`. */
function fakePlace() {
  const subs = new Set<() => void>()
  let allowed = true
  const p = {
    el: null as HTMLElement | null,
    out: false,
    get allowed() { return allowed },
    can: () => allowed,
    grab: vi.fn((_o: unknown) => ({}) as unknown),
    home: vi.fn(() => true),
    on(fn: () => void) { subs.add(fn); return () => { subs.delete(fn) } },
    set(el: HTMLElement | null, can = allowed) {
      p.el = el
      p.out = el !== null
      allowed = can
      subs.forEach((f) => f())
    },
  }
  return p
}
type Place = ReturnType<typeof fakePlace>

const item = (icon: string, label: string) => ({ type: 'action', icon, label })
const SPEC = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', side: 'bottom', label: 'Outils', place: 'page', items: ['a', 'b'] },
    right: { kind: 'rail', side: 'right', label: 'Colonne', place: 'view', items: ['c', 'd'] },
    top: { kind: 'strip', side: 'top', label: 'Bandeau', place: 'page', items: ['e'] },
    left: { kind: 'launcher', side: 'left', label: 'Lanceur', place: 'view', items: ['f', 'g'] },
    plain: { kind: 'dock', side: 'top', label: 'Simple', items: ['h'] },
  },
  items: {
    a: item('pencil', 'Crayon'), b: item('eraser', 'Gomme'), c: item('undo-2', 'Annuler'), d: item('redo-2', 'Rétablir'),
    e: item('eye', 'Voir'), f: item('plus', 'Ajouter'), g: item('minus', 'Retirer'), h: item('x', 'Fermer'),
  },
}

let host: HTMLElement
let layout: Layout | null = null
let wrappers: VueWrapper[] = []
let places: Record<string, Place> = {}
let warn: ReturnType<typeof vi.spyOn>
let area: HTMLElement

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
  area = document.createElement('div')
  area.id = 'page-area'
  document.body.appendChild(area)
  places = {}
})
afterEach(() => {
  warn.mockRestore()
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout?.destroy()
  layout = null
  document.body.innerHTML = ''
})

function make(spec: unknown = SPEC) {
  layout = createLayout(host, spec, {
    narrow: false,
    place: (zone: string) => (places[zone] ??= fakePlace()),
  } as never)
  return layout
}
function draw(props: Record<string, unknown> = {}, global: Record<string, unknown> = {}) {
  const w = mount(MLayout as any, { props: { layout, ...props }, attachTo: host, global }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const zoneEl = (zone: string) => document.querySelector(`[data-ml-zone="${zone}"]`) as HTMLElement | null
const grip = (zone: string) => zoneEl(zone)?.querySelector('[data-ml-grip]') as HTMLButtonElement | null
const pointer = (el: Element, init: Record<string, unknown> = {}) => {
  const e = new Event('pointerdown', { bubbles: true, cancelable: true })
  Object.assign(e, { button: 0, pointerId: 7, pointerType: 'mouse', clientX: 30, clientY: 40, ...init })
  el.dispatchEvent(e)
  return e
}
const view = (zone: string) => layout!.view().zones.find((z) => z.id === zone)!
const KINDS = [['bottom', 'dock'], ['right', 'rail'], ['top', 'strip'], ['left', 'launcher']] as const

describe('MLayout: a zone without `place`', () => {
  it('has no wrapper, no Teleport and no handle: the same DOM as before', async () => {
    make()
    const w = draw()
    await nextTick()
    const plain = zoneEl('plain')!
    expect(plain.closest('.ml-place')).toBeNull()
    expect(plain.querySelector('[data-ml-grip]')).toBeNull()
    expect(plain.parentElement!.parentElement!.parentElement!.classList.contains('ml-lane')).toBe(true)
    expect(w.find('[data-ml-zone="plain"]').exists()).toBe(true)
    // no `place` option at all: the zones that have the key are inert (no handle, nothing out)
    layout!.destroy()
    w.unmount()
    layout = createLayout(host, SPEC, { narrow: false })
    const bare = draw()
    await nextTick()
    expect(bare.find('[data-ml-grip]').exists()).toBe(false)
    expect(bare.findAll('.ml-place--out')).toHaveLength(0)
    expect(bare.find('[data-ml-zone="bottom"]').exists()).toBe(true)
  })
})

describe('MLayout: the handle of a zone that may leave', () => {
  it.each(KINDS)('is drawn in the %s (%s) while the page can take it, with a label naming the zone', async (zone, kind) => {
    make()
    draw()
    await nextTick()
    const g = grip(zone)!
    expect(g.tagName).toBe('BUTTON')
    expect(g.getAttribute('type')).toBe('button')
    expect(g.getAttribute('title')).toBe('Sortir de la fenêtre')
    const label = view(zone).label!
    expect(g.getAttribute('aria-label')).toBe(`Sortir ${label.charAt(0).toLowerCase()}${label.slice(1)} de la fenêtre`)
    expect(g.querySelectorAll('svg circle')).toHaveLength(6)
    expect(g.className).toContain(kind === 'dock' || kind === 'strip' ? 'ml-grip--x' : 'ml-grip--y')
  })

  it('says its name in English, and falls back to the generic zone name', async () => {
    make({ ...SPEC, zones: { bottom: { ...SPEC.zones.bottom, label: undefined }, top: SPEC.zones.top }, items: SPEC.items })
    draw({}, { plugins: [createMastok({ locale: 'en' })] })
    await nextTick()
    expect(grip('bottom')!.getAttribute('aria-label')).toBe('Take the menu out of the window')
    expect(grip('top')!.getAttribute('aria-label')).toBe('Take bandeau out of the window')
    expect(grip('top')!.getAttribute('title')).toBe(MLAYOUT_TEXTS_EN.detach)
  })

  it('is not drawn while the page would not take the zone, and comes back with it', async () => {
    make()
    draw()
    await nextTick()
    places.bottom!.set(null, false)
    await nextTick()
    expect(grip('bottom')).toBeNull()
    expect(zoneEl('bottom')).not.toBeNull()
    places.bottom!.set(null, true)
    await nextTick()
    expect(grip('bottom')).not.toBeNull()
  })

  it('starts the grab at the press with the point, the rectangle, the pointer and the layer of the zone', async () => {
    make()
    draw()
    await nextTick()
    const e = pointer(grip('bottom')!, { clientX: 31, clientY: 12, pointerId: 5 })
    expect(places.bottom!.grab).toHaveBeenCalledTimes(1)
    const o = places.bottom!.grab.mock.calls[0]![0] as any
    expect(o.at).toEqual({ x: 31, y: 12 })
    expect(o.rect).toEqual({ x: 0, y: 0, width: 0, height: 0 })
    expect(o.pointerId).toBe(5)
    expect(o.pointer).toBe('5')
    expect(o.layer).toBe('page')
    expect(e.defaultPrevented).toBe(true)
    pointer(grip('right')!)
    expect((places.right!.grab.mock.calls[0]![0] as any).layer).toBe('view')
  })

  it('does not start it for a secondary mouse button, and leaves the press alone when the page refuses', async () => {
    make()
    draw()
    await nextTick()
    pointer(grip('bottom')!, { button: 2 })
    pointer(grip('bottom')!, { button: 1 })
    expect(places.bottom!.grab).not.toHaveBeenCalled()
    places.bottom!.grab.mockReturnValueOnce(null)
    const e = pointer(grip('bottom')!)
    expect(places.bottom!.grab).toHaveBeenCalledTimes(1)
    expect(e.defaultPrevented).toBe(false)
    // a touch has `button` 0
    pointer(grip('bottom')!, { pointerType: 'touch' })
    expect(places.bottom!.grab).toHaveBeenCalledTimes(2)
  })

  it('does nothing on a click that does not move, and not at the keyboard', async () => {
    make()
    draw()
    await nextTick()
    grip('bottom')!.click()
    grip('bottom')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(places.bottom!.grab).not.toHaveBeenCalled()
    expect(places.bottom!.home).not.toHaveBeenCalled()
  })
})

describe('MLayout: a zone that is out', () => {
  it.each(KINDS)('is drawn in the element the page gives (%s: %s), is the same node, and comes back', async (zone) => {
    make()
    const w = draw()
    await nextTick()
    const before = zoneEl(zone)!
    ;(before as any).__mark = zone
    const home = before.closest('.ml-place') as HTMLElement
    expect(home.className).toBe('ml-place')
    expect(view(zone).out).toBe(false)

    const frame = document.createElement('div')
    area.appendChild(frame)
    places[zone]!.set(frame)
    await nextTick()
    const out = zoneEl(zone)!
    expect(out).toBe(before)
    expect((out as any).__mark).toBe(zone)
    expect(frame.contains(out)).toBe(true)
    expect(out.closest('.ml-place')!.classList.contains('ml-place--out')).toBe(true)
    expect(view(zone).out).toBe(true)
    expect(grip(zone)).toBeNull()
    expect(w.element.contains(out)).toBe(false)
    // its buttons are drawn there (a strip's content is the app's slot)
    if (zone !== 'top') expect(out.querySelectorAll('[data-ml-item]').length).toBeGreaterThan(0)

    places[zone]!.set(null)
    await nextTick()
    const back = zoneEl(zone)!
    expect(back).toBe(before)
    expect(w.element.contains(back)).toBe(true)
    expect(frame.contains(back)).toBe(false)
    expect(back.closest('.ml-place')!.classList.contains('ml-place--out')).toBe(false)
    expect(view(zone).out).toBe(false)
    expect(grip(zone)).not.toBeNull()
  })

  it('keeps its buttons as they were (the same nodes)', async () => {
    make()
    draw()
    await nextTick()
    const button = zoneEl('bottom')!.querySelector('[data-ml-item="a"]')!
    const frame = document.createElement('div')
    area.appendChild(frame)
    places.bottom!.set(frame)
    await nextTick()
    expect(frame.querySelector('[data-ml-item="a"]')).toBe(button)
  })

  it('is told gone while its zone is hidden (the page then hides its frame), and not otherwise', async () => {
    make({ ...SPEC, zones: { bottom: { ...SPEC.zones.bottom, narrow: false } } })
    draw()
    await nextTick()
    const frame = document.createElement('div')
    area.appendChild(frame)
    places.bottom!.set(frame)
    await nextTick()
    const wrap = () => frame.querySelector('.ml-place') as HTMLElement
    expect(wrap().getAttribute('data-ml-place-at')).toBe('out')
    expect(wrap().hasAttribute('data-ml-place-gone')).toBe(false)
    layout!.setNarrow(true)
    await nextTick()
    expect(view('bottom').visible).toBe(false)
    expect(wrap().hasAttribute('data-ml-place-gone')).toBe(true)
    expect(zoneEl('bottom')!.closest('.ml-reveal')!.classList.contains('is-open')).toBe(false)
    layout!.setNarrow(false)
    await nextTick()
    expect(wrap().hasAttribute('data-ml-place-gone')).toBe(false)
  })

  it('draws no warning from Vue through all of this', async () => {
    make()
    draw()
    await nextTick()
    for (const zone of ['bottom', 'right', 'top', 'left']) {
      const frame = document.createElement('div')
      area.appendChild(frame)
      places[zone]!.set(frame)
      await nextTick()
      places[zone]!.set(null, false)
      await nextTick()
      places[zone]!.set(null, true)
      await nextTick()
    }
    expect(warn).not.toHaveBeenCalled()
  })
})
