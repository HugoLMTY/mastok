import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MLayout } from '../src/layout'
import teardown from './fixtures/teardown.json'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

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
  document.head.innerHTML = ''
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
function draw(props: Record<string, unknown> = {}, slots: Record<string, (p: any) => unknown> = {}, stubs: Record<string, boolean> = {}) {
  const w = mount(MLayout as any, {
    props: { layout, ...props },
    slots: slots as never,
    global: { provide: panels ? { [panelsKey as symbol]: panels } : {}, stubs },
    attachTo: host,
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const shown = (w: VueWrapper<any>, zone: string) => w.findAll(`[data-ml-zone="${zone}"] [data-ml-item]`).map((e) => e.attributes('data-ml-item'))

describe('a tap on the folded sheet opens it', () => {
  const sizes = { root: 800, grab: 50, content: 300, revealTop: 700, revealH: 100 }
  beforeEach(() => {
    Object.assign(sizes, { root: 800, grab: 50, content: 300, revealTop: 700, revealH: 100 })
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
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

  async function open(stops: unknown[], slots: Record<string, (p: any) => unknown> = {}, at = 0) {
    const spec = clone(teardown) as any
    spec.zones.float.detents = stops
    spec.zones.float.detent = at
    make(spec, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', 'the layers'), ...slots })
    await nextTick()
    panels!.get('layers')!.show()
    await nextTick()
    await nextTick()
    return w
  }
  const stopOf = (w: VueWrapper<any>) => Number(w.find('.ml-sheet__handle').attributes('aria-valuenow')) - 1
  const tap = async (w: VueWrapper<any>, sel: string, dy = 0) => {
    await w.find(sel).trigger('pointerdown', { clientY: 100, pointerId: 1 })
    if (dy) await w.find('.ml-sheet__grab').trigger('pointermove', { clientY: 100 + dy, pointerId: 1 })
    await w.find('.ml-sheet__grab').trigger('pointerup', { clientY: 100 + dy, pointerId: 1 })
    await nextTick()
  }

  it('goes to the next stop from the grab bar, the default header and the app\'s own header', async () => {
    const w = await open(['header', 0.5, 'content'])
    expect(stopOf(w)).toBe(0)
    await tap(w, '.ml-sheet__handle')
    expect(stopOf(w)).toBe(1)
    layout!.setDetent('float', 0)
    await nextTick()
    await tap(w, '.ml-sheet__title')
    expect(stopOf(w)).toBe(1)

    const mine = await open(['header', 0.5], { 'sheet-header-layers': () => h('div', { class: 'mine' }, [h('span', { class: 't' }, 'titre'), h('button', { class: 'b' }, 'b')]) })
    expect(stopOf(mine)).toBe(0)
    await tap(mine, '.t')
    expect(stopOf(mine)).toBe(1)
  })

  it('does nothing at the other stops, after a drag, or from a button', async () => {
    const w = await open(['header', 0.5, 'content'], {}, 1)
    await tap(w, '.ml-sheet__handle')
    expect(stopOf(w)).toBe(1)                              // not the lowest stop: a tap does nothing

    layout!.setDetent('float', 0)
    await nextTick()
    await tap(w, '.ml-sheet__title', -8)                   // pulled 8 px up and let go: a drag that snaps back to the lowest stop
    expect(stopOf(w)).toBe(0)
    await tap(w, '.ml-sheet__close')                       // a button is not a tap on the header
    expect(stopOf(w)).toBe(0)
  })

  it('a cancelled press is not a tap, and the keyboard is unchanged', async () => {
    const w = await open(['header', 0.5, 'content'])
    await w.find('.ml-sheet__title').trigger('pointerdown', { clientY: 100, pointerId: 1 })
    await w.find('.ml-sheet__grab').trigger('pointercancel', { pointerId: 1 })
    expect(stopOf(w)).toBe(0)
    await w.find('.ml-sheet__handle').trigger('keydown', { key: 'ArrowUp' })
    expect(stopOf(w)).toBe(1)
    await w.find('.ml-sheet__handle').trigger('keydown', { key: 'End' })
    expect(stopOf(w)).toBe(2)
  })

  it('a sheet with one stop has nowhere to go', async () => {
    const w = await open(['header'])
    await tap(w, '.ml-sheet__title')
    expect(stopOf(w)).toBe(0)
  })
})

describe('the sheet\'s measures are CSS variables', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/layout/MLayoutSheet.vue'), 'utf8')
  it('the bar, the header row and the content padding read them, with the old values as defaults', () => {
    for (const rule of [
      'padding-top: var(--ml-sheet-pad-top, 8px)',
      'height: var(--ml-sheet-grab-h, 5px)',
      'margin: 0 auto var(--ml-sheet-grab-gap, 2px)',
      'min-height: var(--ml-sheet-head-h, 48px)',
      'padding-top: var(--ml-sheet-content-pad, 12px)',
    ]) expect(src).toContain(rule)
  })
  it('the header stop is measured from the bar in the page, so it follows them', () => {
    expect(src).toContain('headerH.value = bar.offsetHeight + own')
    expect(readFileSync(resolve(process.cwd(), 'docs/layout.md'), 'utf8')).toContain('--ml-sheet-head-h')
  })
})

describe('the rail opens and closes its tiles one by one', () => {
  const tile = { type: 'action', icon: 'circle' }
  const railSpec = () => ({
    version: 1,
    zones: { rail: { kind: 'rail', fit: 'end', items: ['a', 'b', ['c', 'd'], '|', 'e', 'f'] } },
    items: Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => [id, { ...tile, label: id.toUpperCase() }])),
  })
  const real = { transition: false, 'transition-group': false }
  beforeEach(() => {
    // happy-dom has no layout: a tile is 50 px long, a slot would measure 0 (as one that has just closed does)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.hasAttribute('data-ml-item') ? 50 : 0 })
    // the transitions of the slots last 300 ms (the component's CSS is not loaded here: Vue reads the durations from the computed style)
    const computed = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
      const style = computed(el, pseudo)
      if (!el.classList?.contains('ml-rail__slot')) return style
      return new Proxy(style, {
        get: (t, k) => (k === 'transitionDuration' ? '0.3s' : k === 'transitionDelay' ? '0s' : k === 'transitionProperty' ? 'all' : Reflect.get(t, k)),
      })
    })
  })

  it('a tile that goes keeps its slot while it closes, then leaves; the others stay put', async () => {
    const l = make(railSpec(), { hostSize: { width: 400, height: 700 } })
    const w = draw({}, {}, real)
    await nextTick()
    await nextTick()
    const slots = () => w.findAll('.ml-rail__slot')
    expect(slots().length).toBe(6)                        // a, b, the group, the separator, e, f
    l.setObstacle('band', { x: 0, y: 250, width: 400, height: 450 })
    await nextTick()
    await nextTick()
    // the core dropped e and f (and the separator): their slots are still there, closing
    const closing = w.findAll('.ml-rail__slot').filter((s) => /ml-slot-leave/.test(s.classes().join(' ')))
    expect(closing.length).toBeGreaterThan(0)
    expect(closing.some((s) => s.find('[data-ml-item="e"]').exists())).toBe(true)
    await sleep(60)
    expect(w.find('[data-ml-item="e"]').exists()).toBe(true)   // still drawn mid-way
    await sleep(450)
    expect(w.find('[data-ml-item="e"]').exists()).toBe(false)
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd'])
  })

  it('reports each tile\'s natural length while slots open and close, so the core never brings one back', async () => {
    const l = make(railSpec(), { hostSize: { width: 400, height: 700 } })
    const spy = vi.spyOn(l, 'setItemExtents')
    const w = draw({}, {}, real)
    await nextTick()
    await nextTick()
    l.setObstacle('band', { x: 0, y: 250, width: 400, height: 450 })
    await nextTick()
    await nextTick()
    await sleep(60)                                       // mid-way through the closing
    l.setObstacle('band', { x: 0, y: 250, width: 400, height: 450 })
    expect(spy).toHaveBeenCalled()
    for (const [, extents] of spy.mock.calls) for (const v of Object.values(extents as Record<string, number>)) expect(v).toBe(50)
    await sleep(450)
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd'])     // nothing flickered back
    l.setObstacle('band', null)
    await nextTick()
    await nextTick()
    expect(shown(w, 'rail')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    // the new slots start closed (enter-from) and open
    expect(w.findAll('.ml-rail__slot').some((s) => /ml-slot-enter/.test(s.classes().join(' ')))).toBe(true)
    for (const [, extents] of spy.mock.calls) for (const v of Object.values(extents as Record<string, number>)) expect(v).toBe(50)
  })

  it('the slots open with grid rows and take their gap with them, and are instant under reduced motion', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/layout/MLayoutRail.vue'), 'utf8')
    expect(css).toContain('grid-template-rows var(--ml-motion, 0.3s) var(--ml-ease')
    expect(css).toMatch(/\.ml-slot-enter-from,\s*\.ml-slot-leave-to\s*\{\s*grid-template-rows: 0fr;\s*margin-bottom: 0;/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.ml-rail__slot \{\s*transition: none;/)
  })
})
