import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MLayout } from '../src/layout'
import teardown from './fixtures/teardown.json'
import connect from './fixtures/connect.json'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

let host: HTMLElement
let layout: Layout | null = null
let panels: Panels | null = null
let wrappers: VueWrapper[] = []
let state: Record<string, unknown> = {}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
  state = { hasBoards: true, hasShell: true, shellHidden: false, canUndo: true, canArrange: true, arAvailable: true, pickedCount: 2 }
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

function make(spec: unknown, opts: { narrow?: boolean; mode?: string; panels?: boolean } = {}) {
  if (opts.panels) panels = createPanels({ autosave: false })
  layout = createLayout(host, spec, {
    state: () => state,
    narrow: opts.narrow ?? false,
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
const item = (w: VueWrapper<any>, id: string) => w.find(`[data-ml-item="${id}"]`)

describe('a spoken name distinct from the visible label', () => {
  it('the aria-label is the item\'s ariaLabel, the label stays what is drawn; the modified dot and the badge still follow', async () => {
    const spec = clone(teardown) as any
    spec.items.multi.ariaLabel = { fr: 'Choix multiple', en: 'Multiple choice' }
    spec.items.multi.activeAriaLabel = 'Choix multiple activé'
    spec.items.multi.modified = 'multiSet'
    make(spec, { mode: 'vue3d' })
    state.multi = false
    state.multiSet = false
    const w = draw()
    await nextTick()
    const multi = item(w, 'multi')
    expect(multi.find('.ml-item__label').text()).toBe('Multi')
    expect(multi.attributes('aria-label')).toBe('Choix multiple, 2')
    state.multi = true
    state.multiSet = true
    layout!.refresh()
    await nextTick()
    expect(multi.attributes('aria-label')).toBe('Choix multiple activé (modifié), 2')
    expect(multi.find('.ml-item__label').text()).toBe('Multi')
    // an item with no ariaLabel keeps saying its label
    expect(item(w, 'iso').attributes('aria-label')?.startsWith('Isoler')).toBe(true)
  })
})

describe('a zone that is modified without any item being so', () => {
  it('the folded launcher shows the dot and describes the toggle; the items\' own aria-labels do not change', async () => {
    const spec = clone(connect) as any
    spec.zones.stack.modified = 'zoneDirty'
    state = { ...state, zoneDirty: false, hasUnsavedChanges: false }
    make(spec, { mode: 'game', panels: true })
    const w = draw()
    await nextTick()
    expect(w.find('.ml-launcher__modified').exists()).toBe(false)
    expect(w.find('.ml-launcher__toggle').attributes('aria-describedby')).toBeUndefined()
    const saveLabel = item(w, 'save').attributes('aria-label')
    state.zoneDirty = true
    layout!.refresh()
    await nextTick()
    expect(w.find('.ml-launcher__modified').exists()).toBe(true)
    const toggle = w.find('.ml-launcher__toggle')
    const id = toggle.attributes('aria-describedby')
    expect(id).toBeTruthy()
    expect(w.find(`[id="${id}"]`).text()).toBe('modifié')
    expect(item(w, 'save').attributes('aria-label')).toBe(saveLabel)
    expect(saveLabel).not.toContain('modifié')
    // unfolded, the dot and the description go
    await toggle.trigger('click')
    await nextTick()
    expect(w.find('.ml-launcher__modified').exists()).toBe(false)
    expect(toggle.attributes('aria-describedby')).toBeUndefined()
  })
})

describe('the width of the tiles in a rail group', () => {
  it('is a CSS variable whose default is the rail tile width', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/layout/MLayoutRail.vue'), 'utf8')
    expect(src).toMatch(/\.ml-rail__group > \.ml-item \{[^}]*width: var\(--ml-rail-group-w, var\(--ml-rail-w, 56px\)\)/)
  })
})

describe('MLayoutSheet: header and content stops', () => {
  // happy-dom has no layout: the sizes the sheet reads are given by element.
  const sizes = { root: 800, grab: 50, content: 300, revealTop: 700, revealH: 100 }
  let observers: (() => void)[] = []
  beforeEach(() => {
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
  const heightOf = (w: VueWrapper<any>) => w.find('.ml-sheet').attributes('style') ?? ''

  async function open(stops: unknown[], extra: Record<string, unknown> = {}, at = 0) {
    const spec = clone(teardown) as any
    spec.zones.float.detents = stops
    spec.zones.float.detent = at
    Object.assign(spec.zones.float, extra)
    const l = make(spec, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', 'the layers') })
    await nextTick()
    panels!.get('layers')!.show()
    await nextTick()
    await nextTick()
    await refresh()
    return { l, w }
  }

  it('a "header" stop is the grab bar and the title row only', async () => {
    const { w } = await open(['header', 0.5, 'content'])
    expect(heightOf(w)).toContain('height: 50px')
    expect(w.find('.ml-sheet__handle').attributes('aria-valuetext')).toBe('Titre seul')
  })

  it('a "content" stop is the content\'s height plus the sheet around it, and follows it while it changes', async () => {
    const { l, w } = await open(['header', 0.3, 'content'], {}, 2)
    expect(heightOf(w)).toContain('height: 350px')       // 50 + 300: above the 240 of the stop before it
    expect(w.find('.ml-sheet__handle').attributes('aria-valuetext')).toBe('Taille du contenu')
    sizes.content = 420
    await refresh()
    expect(heightOf(w)).toContain('height: 470px')
    sizes.content = 100
    await refresh()
    expect(heightOf(w)).toContain('height: 240px')       // never under the stop before it
    sizes.content = 300
    await refresh()
    // the share stops are unchanged by the content
    l.setDetent('float', 1)
    await nextTick()
    expect(heightOf(w)).toContain('height: 240px')
    l.setDetent('float', 0)
    await nextTick()
    expect(heightOf(w)).toContain('height: 50px')
  })

  it('the content stop is capped by detentMax of the view (0.92 by default), minus the room under the sheet', async () => {
    sizes.content = 2000
    const { w } = await open(['header', 'content'], {}, 1)
    expect(heightOf(w)).toContain('height: 736px')       // 0.92 × 800
    const { w: w2 } = await open(['content'], { detentMax: 0.5 })
    expect(heightOf(w2)).toContain('height: 400px')
    sizes.revealTop = 640                                // 60 px under the sheet
    await refresh()
    expect(heightOf(w2)).toContain('height: 340px')
  })

  it('numbers behave as before: a share of the view, counted to the sheet\'s top, never under 120 px', async () => {
    sizes.revealTop = 640
    const { w } = await open([0.4, 0.8])
    expect(heightOf(w)).toContain('height: 260px')       // 0.4 × 800 - 60
    expect(w.find('.ml-sheet__handle').attributes('aria-valuetext')).toBe('40 %')
  })
})
