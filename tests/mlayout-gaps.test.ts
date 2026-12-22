import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MLayout } from '../src/layout'
import { useRetainedEntries } from '../src/layout/shared'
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

describe('retained entries: nothing is swapped through an empty content', () => {
  it('useRetainedEntries keeps the last non-empty list', async () => {
    const { ref } = await import('vue')
    const source = ref<number[]>([1, 2])
    const kept = useRetainedEntries((() => source.value) as never) as unknown as { value: number[] }
    expect(kept.value).toEqual([1, 2])
    source.value = []
    await nextTick()
    expect(kept.value).toEqual([1, 2])
    source.value = [3]
    await nextTick()
    expect(kept.value).toEqual([3])
  })

  it('the dock keeps its row while a mode hides it, and has no empty row when it comes back', async () => {
    const spec = clone(teardown) as any
    spec.modes.calm = { bottom: null }
    const l = make(spec, { mode: 'vue3d' })
    const w = draw()
    const rows = () => w.findAll('.ml-dock__row')
    expect(rows().length).toBe(1)
    l.setMode('calm')
    await nextTick()
    expect(rows().length).toBe(1) // the old row stays, inert, while the zone folds
    expect(w.find('.ml-dock-wrap').classes()).not.toContain('is-open')
    l.setMode('vue3d')
    await nextTick()
    expect(rows().length).toBe(1) // never an empty row in between
    expect(w.find('.ml-dock-wrap').classes()).toContain('is-open')
  })
})

describe('items: labels, ARIA, colours', () => {
  it('title, aria-label and label all follow the active state (activeTitle)', async () => {
    const spec = clone(teardown) as any
    spec.items.shell.title = 'Hide the box'
    spec.items.shell.activeTitle = 'Show the box'
    spec.items.shell.activeLabel = 'Box hidden'
    state.shellHidden = false
    const l = make(spec, { mode: 'vue3d' })
    const w = draw()
    expect(item(w, 'shell').attributes('title')).toBe('Hide the box')
    state.shellHidden = true
    l.refresh()
    await nextTick()
    expect(item(w, 'shell').attributes('title')).toBe('Show the box')
    expect(item(w, 'shell').attributes('aria-label')).toBe('Box hidden')
    expect(item(w, 'shell').text()).toContain('Box hidden')
  })

  it('aria-expanded: automatic for a tool with a strip, opt-in with expands, never with aria-pressed', async () => {
    const spec = clone(teardown) as any
    spec.items.multi.expands = true
    const l = make(spec, { mode: 'vue3d' })
    const w = draw()
    expect(item(w, 'views').attributes('aria-expanded')).toBe('false')
    expect(item(w, 'views').attributes('aria-pressed')).toBeUndefined()
    expect(item(w, 'multi').attributes('aria-expanded')).toBe('false')
    expect(item(w, 'multi').attributes('aria-pressed')).toBeUndefined()
    expect(item(w, 'xray').attributes('aria-pressed')).toBe('false')
    expect(item(w, 'xray').attributes('aria-expanded')).toBeUndefined()
    l.setTool('bottom', 'views')
    await nextTick()
    expect(item(w, 'views').attributes('aria-expanded')).toBe('true')
  })

  it('badgeColor tints the badge like color tints the fill', () => {
    const spec = clone(teardown) as any
    spec.items.multi.badgeColor = 'success'
    make(spec, { mode: 'vue3d' })
    const w = draw()
    const badge = item(w, 'multi').find('.ml-item__badge')
    expect(badge.exists()).toBe(true)
    expect(badge.attributes('style')).toContain('--ml-badge-fill')
    expect(badge.attributes('style')).toContain('--chart-2')
    // without it, the default badge has no inline colours
    const plain = item(w, 'layers')
    expect(plain.find('.ml-item__badge').exists()).toBe(false)
  })

  it('tint: always colours an inactive item at rest; without it the item stays neutral', () => {
    const spec = clone(teardown) as any
    spec.items.xray.color = 'success'
    spec.items.xray.tint = 'always'
    spec.items.wires.color = 'success'
    make(spec, { mode: 'vue3d' })
    const w = draw()
    expect(item(w, 'xray').classes()).toContain('ml-item--tinted')
    expect(item(w, 'xray').classes()).not.toContain('is-active')
    expect(item(w, 'wires').classes()).not.toContain('ml-item--tinted')
  })
})

describe('hideBelow', () => {
  it('hides an item when the view is shorter than its threshold (rail: height), and brings it back', async () => {
    const spec = clone(teardown) as any
    spec.items.fit.hideBelow = 700
    const l = make(spec, { mode: 'vue3d' })
    const w = draw()
    l.setHostSize(1000, 800)
    await nextTick()
    expect(item(w, 'fit').exists()).toBe(true)
    l.setHostSize(1000, 600)
    await nextTick()
    expect(item(w, 'fit').exists()).toBe(false)
    l.setHostSize(1000, 800)
    await nextTick()
    expect(item(w, 'fit').exists()).toBe(true)
  })
})

describe('insets', () => {
  it('MLayout emits the insets the zones cover and writes them as CSS variables', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    const dock = l.view().zones.find((z) => z.id === 'bottom')!
    expect(dock).toBeDefined()
    l.setZoneRect('bottom', { x: 0, y: 700, width: 1000, height: 60 })
    l.setHostSize(1000, 800)
    await nextTick()
    const emitted = w.emitted('insets') as unknown[][] | undefined
    expect(emitted && emitted.length).toBeGreaterThan(0)
    const last = emitted![emitted!.length - 1]![0] as { bottom: number }
    expect(last.bottom).toBeGreaterThan(0)
    expect(w.find('.ml').attributes('style')).toContain('--ml-covered-bottom')
  })
})

describe('launcher', () => {
  it('collapsing the zone cancels a pending confirmation', async () => {
    state = { ...state, hasUnsavedChanges: true, canRearrange: true }
    const l = make(connect, { mode: 'game', panels: true })
    l.setCollapsed('stack', false)
    const w = draw()
    await nextTick()
    l.emit('reset', 'tap')
    await nextTick()
    expect(item(w, 'reset').attributes('data-armed')).toBeDefined()
    l.setCollapsed('stack', true)
    await nextTick()
    expect(item(w, 'reset').attributes('data-armed')).toBeUndefined()
  })

  it('a long label is cut by CSS and the full text stays in the title', async () => {
    const spec = clone(connect) as any
    spec.items['game-timer'].label = 'A very long label that would widen the launcher'
    make(spec, { mode: 'game', panels: true }).setCollapsed('stack', false)
    const w = draw()
    await nextTick()
    const btn = item(w, 'game-timer')
    expect(btn.find('.ml-item__label').text()).toContain('A very long label')
    expect((btn.attributes('title') ?? btn.attributes('aria-label')) as string).toContain('A very long label')
  })

  it('launcherActive="glass" draws the shown window with a coloured dot instead of the fill', async () => {
    state = { ...state, hasUnsavedChanges: true }
    const l = make(connect, { mode: 'game', panels: true })
    panels!.define({ id: 'game-timer' })
    l.refresh()
    l.setCollapsed('stack', false)
    const w = draw({ launcherActive: 'glass' })
    await nextTick()
    panels!.get('game-timer')!.show()
    await nextTick()
    await nextTick()
    const btn = item(w, 'game-timer')
    expect(btn.classes()).toContain('is-active')
    expect(btn.classes()).not.toContain('is-solid')
    const fill = draw({ launcherActive: 'fill' })
    await nextTick()
    expect(fill.findAll('[data-ml-item="game-timer"]').some((b) => b.classes().includes('is-solid'))).toBe(true)
  })

  it('collapsed, the toggle shows a badge summing the items\' badges and the zone\'s modified dot', async () => {
    const spec = clone(connect) as any
    spec.items.save.badge = 'pendingCount'
    state = { ...state, hasUnsavedChanges: true, pendingCount: 3 }
    make(spec, { mode: 'game', panels: true })
    const w = draw()
    await nextTick()
    expect(w.find('.ml-launcher__badge').exists()).toBe(true)
    expect(w.find('.ml-launcher__badge').text()).toBe('3')
  })
})

describe('MLayoutSheet: stops', () => {
  async function sheet() {
    const spec = clone(teardown) as any
    spec.zones.float.detents = [0.4, 0.8]
    const l = make(spec, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', 'the layers') })
    await nextTick()
    l.setHostSize(400, 800)
    panels!.get('layers')!.show()
    await nextTick()
    await nextTick()
    return { l, w }
  }

  it('the grab bar is a slider on the stops, and the keyboard moves one stop', async () => {
    const { l, w } = await sheet()
    const handle = w.find('.ml-sheet__handle')
    expect(handle.attributes('role')).toBe('slider')
    expect(handle.attributes('tabindex')).toBe('0')
    expect(handle.attributes('aria-valuemin')).toBe('1')
    expect(handle.attributes('aria-valuemax')).toBe('2')
    expect(handle.attributes('aria-valuenow')).toBe('1')
    await handle.trigger('keydown', { key: 'ArrowUp' })
    expect(l.view().zones.find((z) => z.id === 'float')!.detent).toBe(1)
    await nextTick()
    expect(handle.attributes('aria-valuenow')).toBe('2')
    await handle.trigger('keydown', { key: 'Home' })
    expect(l.view().zones.find((z) => z.id === 'float')!.detent).toBe(0)
    await handle.trigger('keydown', { key: 'End' })
    expect(l.view().zones.find((z) => z.id === 'float')!.detent).toBe(1)
    await handle.trigger('keydown', { key: 'ArrowDown' })
    expect(l.view().zones.find((z) => z.id === 'float')!.detent).toBe(0)
  })

  it('without detents the grab bar is not a slider (today\'s behaviour)', async () => {
    const l = make(teardown, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', 'x') })
    await nextTick()
    panels!.get('layers')!.show()
    await nextTick()
    await nextTick()
    expect(l.view().zones.find((z) => z.id === 'float')!.detents).toEqual([])
    expect(w.find('.ml-sheet__handle').attributes('role')).not.toBe('slider')
  })
})
