import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MLayout } from '../src/layout'
import teardown from './fixtures/teardown.json'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

let host: HTMLElement
let layout: Layout | null = null
let panels: Panels | null = null
let wrappers: VueWrapper[] = []

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout?.destroy()
  panels?.destroy()
  layout = null
  panels = null
  document.body.innerHTML = ''
})

function make(spec: unknown, opts: { hostSize?: { width: number; height: number }; mode?: string; panels?: boolean; narrow?: boolean } = {}) {
  if (opts.panels) panels = createPanels({ autosave: false })
  layout = createLayout(host, spec, {
    state: () => ({ hasBoards: true, hasShell: true, canUndo: true, canArrange: true, arAvailable: true, pickedCount: 2 }),
    narrow: opts.narrow ?? false,
    ...(opts.hostSize ? { hostSize: opts.hostSize } : {}),
    ...(opts.mode ? { mode: opts.mode } : {}),
    ...(panels ? { panels } : {}),
  })
  return layout
}
function draw(props: Record<string, unknown> = {}, slots: Record<string, (p: any) => unknown> = {}) {
  const w = mount(MLayout as any, {
    props: { layout, ...props },
    slots: slots as never,
    global: { provide: panels ? { [panelsKey as symbol]: panels } : {} },
    attachTo: host,
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const shown = (w: VueWrapper<any>, zone: string) => w.findAll(`[data-ml-zone="${zone}"] [data-ml-item]`).map((e) => e.attributes('data-ml-item'))

describe('a rail with fit: end', () => {
  const tile = { type: 'action', icon: 'circle' }
  const railSpec = (extra: Record<string, unknown> = {}, items: Record<string, unknown> = {}) => ({
    version: 1,
    zones: { rail: { kind: 'rail', fit: 'end', items: ['a', 'b', ['c', 'd'], '|', 'e', 'f'], ...extra } },
    items: { a: { ...tile, label: 'A' }, b: { ...tile, label: 'B' }, c: { ...tile, label: 'C' }, d: { ...tile, label: 'D' }, e: { ...tile, label: 'E' }, f: { ...tile, label: 'F' }, ...items },
  })
  beforeEach(() => {
    // happy-dom has no layout: every tile is 50 px long
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.hasAttribute('data-ml-item') ? 50 : 0 })
  })

  it('reports what it measured, and drops the last tiles when an obstacle takes the room', async () => {
    const l = make(railSpec(), { hostSize: { width: 400, height: 700 } })
    const w = draw()
    await nextTick()
    await nextTick()
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])   // 6 x 50 + the group's 3 + the separator's 2 + gaps: well under 700
    // a band over the bottom 450 px: 250 of room left, 8 of them the rail's own margin (the rows have no CSS gap here)
    l.setObstacle('band', { x: 0, y: 250, width: 400, height: 450 })
    await nextTick()
    await nextTick()
    // a 50, b 50, the group 102 (2 x 50, 1 between, 2 of border) = 202; the separator (2) and e would make 254 > 242
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd'])
    expect(w.findAll('[data-ml-zone="rail"] .ml-rail__gap').length).toBe(0)   // no separator at the end
    l.setObstacle('band', null)
    await nextTick()
    await nextTick()
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('a keep tile stays, and a rail without fit is untouched by the room', async () => {
    const l = make(railSpec({}, { f: { ...tile, label: 'F', keep: true } }), { hostSize: { width: 400, height: 700 } })
    const w = draw()
    await nextTick()
    l.setObstacle('band', { x: 0, y: 300, width: 400, height: 400 })
    await nextTick()
    await nextTick()
    expect(shown(w, 'rail')).toContain('f')
    expect(shown(w, 'rail')).not.toContain('e')
    wrappers.forEach((x) => x.unmount())
    wrappers = []
    layout!.destroy()
    const plain = make(railSpec({ fit: undefined }), { hostSize: { width: 400, height: 700 } })
    const w2 = draw()
    await nextTick()
    plain.setObstacle('band', { x: 0, y: 300, width: 400, height: 400 })
    await nextTick()
    expect(shown(w2, 'rail')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })
})

describe('a sheet header of the app\'s own', () => {
  const sizes = { root: 800, grab: 50, content: 300, revealTop: 700, revealH: 100 }
  let observers: (() => void)[] = []
  beforeEach(() => {
    Object.assign(sizes, { root: 800, grab: 50, content: 300, revealTop: 700, revealH: 100 })
    observers = []
    vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { observers.push(cb) } observe() {} unobserve() {} disconnect() {} })
    const cls = (el: Element, name: string) => el.classList.contains(name)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return cls(this, 'ml') ? sizes.root : 0 })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      if (cls(this, 'ml-sheet__grab')) return sizes.grab
      if (cls(this, 'ml-swapbox')) return sizes.content
      if (cls(this, 'ml-reveal')) return sizes.revealH
      return 0
    })
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return cls(this, 'ml-reveal') ? sizes.revealTop : 0 })
  })
  const refresh = async () => { observers.forEach((cb) => cb()); await nextTick() }
  const styleOf = (w: VueWrapper<any>) => w.find('.ml-sheet').attributes('style') ?? ''

  async function open(stops: unknown[] | null, slots: Record<string, (p: any) => unknown> = {}, at = 0) {
    const spec = clone(teardown) as any
    if (stops) { spec.zones.float.detents = stops; spec.zones.float.detent = at }
    const l = make(spec, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', 'the layers'), ...slots })
    await nextTick()
    panels!.get('layers')!.show()
    await nextTick()
    await nextTick()
    await refresh()
    return { l, w }
  }

  it('replaces the icon, title and close row; the dialog is named by the app\'s title', async () => {
    let args: any = null
    const { w } = await open(null, {
      'sheet-header-layers': (a: any) => { args = a; return h('div', { class: 'mine' }, [h('span', { id: a.titleId }, 'Mes calques'), h('button', { class: 'mine-close', onClick: a.close }, 'x')]) },
    })
    expect(w.find('.ml-sheet__head').exists()).toBe(false)
    expect(w.find('.ml-sheet__custom .mine').exists()).toBe(true)
    expect(w.find('.ml-sheet__grab .ml-sheet__handle').exists()).toBe(true)   // the grab bar stays
    const dialog = w.find('[role="dialog"]')
    expect(dialog.attributes('aria-label')).toBeUndefined()
    expect(dialog.attributes('aria-labelledby')).toBe(args.titleId)
    expect(w.find(`[id="${args.titleId}"]`).text()).toBe('Mes calques')
    expect(args.id).toBe('layers')
    expect(args.item.id).toBe('layers')
    expect(typeof args.setDetent).toBe('function')
    expect(args.detent).toBe(0)
    await w.find('.mine-close').trigger('click')
    expect(panels!.get('layers')!.state.visible).toBe(false)
  })

  it('without the slot the sheet keeps its own header and aria-label', async () => {
    const { w } = await open(null)
    expect(w.find('.ml-sheet__head').exists()).toBe(true)
    expect(w.find('.ml-sheet__custom').exists()).toBe(false)
    expect(w.find('[role="dialog"]').attributes('aria-label')).toBeTruthy()
    expect(w.find('[role="dialog"]').attributes('aria-labelledby')).toBeUndefined()
  })

  it('is a drag area, except on buttons, inputs, links and NO_DRAG elements', async () => {
    const { w } = await open(null, {
      'sheet-header-layers': () => h('div', { class: 'mine' }, [
        h('span', { class: 't' }, 'titre'), h('button', { class: 'b' }, 'b'), h('input', { class: 'i' }), h('a', { class: 'a', href: '#' }, 'a'),
        h('span', { class: 'n', 'data-gos-no-drag': '' }, 'n'),
      ]),
    })
    const drag = async (sel: string) => {
      const target = w.find(sel)
      await target.trigger('pointerdown', { clientY: 100, pointerId: 1 })
      await w.find('.ml-sheet__grab').trigger('pointermove', { clientY: 160, pointerId: 1 })
      const dragging = w.find('.ml-sheet').classes().includes('is-dragging')
      await w.find('.ml-sheet__grab').trigger('pointerup', { clientY: 160, pointerId: 1 })
      return dragging
    }
    expect(await drag('.t')).toBe(true)
    for (const sel of ['.b', '.i', '.a', '.n']) expect(await drag(sel)).toBe(false)
  })

  it('the header stop shows the grab bar and the custom header, and follows its height', async () => {
    const { w } = await open(['header', 0.5], { 'sheet-header-layers': () => h('div', 'mine') })
    expect(styleOf(w)).toContain('height: 50px')
    sizes.grab = 110                      // the app's header grew (a second line)
    await refresh()
    expect(styleOf(w)).toContain('height: 110px')   // the sheet's own height transition glides to it
  })

  it('a { share, header } stop is the larger of the share and the header stop plus some px', async () => {
    const stops = ['header', { share: 0.52, header: 90 }, 'content']
    const { l, w } = await open(stops, {}, 1)
    expect(styleOf(w)).toContain('height: 416px')                 // 0.52 x 800 above 50 + 90
    expect(w.find('.ml-sheet__handle').attributes('aria-valuetext')).toBe('52 %')
    sizes.root = 300                                              // a small screen: 156 against 140
    await refresh()
    expect(styleOf(w)).toContain('height: 156px')
    sizes.root = 240                                              // 124.8 -> the 120 px floor of a share, then 140 wins
    await refresh()
    expect(styleOf(w)).toContain('height: 140px')
    sizes.grab = 80                                               // a taller custom header lifts the stop with it
    await refresh()
    expect(styleOf(w)).toContain('height: 170px')
    l.setDetent('float', 2)
    await nextTick()
    expect(styleOf(w)).toContain('height: 220.8px')               // 80 + 300 of content, capped by 0.92 x 240
  })

  it('{ px } and { header } alone, never above what the view leaves and never under the stop before', async () => {
    const { w } = await open([{ header: 120 }, { px: 5000 }], {}, 0)
    expect(styleOf(w)).toContain('height: 170px')
    await w.find('.ml-sheet__handle').trigger('keydown', { key: 'ArrowUp' })
    await nextTick()
    expect(styleOf(w)).toContain('height: 800px')                 // capped by the view (nothing under the sheet)
    sizes.revealTop = 640                                         // 60 px under it
    await refresh()
    expect(styleOf(w)).toContain('height: 740px')
  })
})
