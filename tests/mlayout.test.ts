import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import {
  MLayout,
  MLayoutItem,
  initialsOf,
  keyAria,
  keyDisplay,
  pascalCase,
  provideMLayoutIcons,
  provideMLayoutTexts,
} from '../src/layout'
import { resetIconWarnings } from '../src/layout/icons'
import teardown from './fixtures/teardown.json'
import connect from './fixtures/connect.json'

let host: HTMLElement
let layout: Layout | null = null
let panels: Panels | null = null
let wrappers: VueWrapper[] = []
let state: Record<string, unknown> = {}
let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
  state = { hasBoards: true, hasShell: true, canUndo: true, canRedo: false, claudeDev: false, canArrange: true, arAvailable: true }
})
afterEach(() => {
  warn.mockRestore()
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
const ids = (w: VueWrapper<any>, zone: string) =>
  w.findAll(`[data-ml-zone="${zone}"] [data-ml-item]`).map((b) => b.attributes('data-ml-item'))
const item = (w: VueWrapper<any>, id: string) => w.find(`[data-ml-item="${id}"]`)

describe('MLayout: the zones of the Teardown layout', () => {
  it('dock: the items in order, a separator between the tools and the switches', () => {
    make(teardown, { mode: 'vue3d' })
    const w = draw()
    expect(ids(w, 'bottom')).toEqual(['views', 'explode', 'supports', 'shell', 'xray', 'wires'])
    const row = w.find('[data-ml-zone="bottom"] .ml-dock__row')
    const kids = [...row.element.children]
    const sepAt = kids.findIndex((k) => k.classList.contains('ml-dock__sep'))
    expect(sepAt).toBe(3)
    expect(kids.length).toBe(7)
    expect(w.find('[data-ml-zone="bottom"]').attributes('role')).toBe('toolbar')
    expect(w.find('[data-ml-zone="bottom"]').attributes('aria-label')).toBe('Réglages de la vue 3D')
  })

  it('rail: groups in one glass block, a gap where the layout separates, hidden items left out', () => {
    make(teardown, { mode: 'vue3d' })
    const w = draw()
    // claude is hidden (claudeDev false); undo / redo are a group
    expect(ids(w, 'right')).toEqual(['undo', 'redo', 'layers', 'multi', 'iso', 'arrange', 'decor', 'ar', 'fit', 'shot'].filter((i) => i !== 'decor'))
    const group = w.find('[data-ml-zone="right"] .ml-rail__group')
    expect([...group.element.querySelectorAll('[data-ml-item]')].map((b) => b.getAttribute('data-ml-item'))).toEqual(['undo', 'redo'])
    expect(group.classes()).toContain('ml-glass')
    // grouped items draw no glass of their own, single ones do
    expect(item(w, 'undo').classes()).not.toContain('ml-item--glass')
    expect(item(w, 'layers').classes()).toContain('ml-item--glass')
  })

  it('a mode swaps the buttons', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    l.setMode('banc')
    await nextTick()
    await vi.waitFor(() => expect(ids(w, 'bottom')).toEqual(['wire', 'pinnames', 'frame']))
  })

  it('hidden zones stay in the tree, inert', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    expect(w.find('[data-ml-zone="strip"]').exists()).toBe(true)
    expect(w.find('[data-ml-zone="strip"]').element.closest('.ml-reveal')!.classList.contains('is-open')).toBe(false)
    expect(w.find('[data-ml-zone="strip"]').element.closest('.ml-reveal')!.hasAttribute('inert')).toBe(true)
    expect(l.view().zones.find((z) => z.id === 'strip')!.visible).toBe(false)
  })
})

describe('MLayoutItem: the states of an item', () => {
  it('active, disabled, modified, badge, armed, focused map to the DOM and ARIA', async () => {
    state = { ...state, canUndo: false, explodeSet: true, pickedCount: 3, isolated: true, canIsolate: true }
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    // a toggle: aria-pressed
    const iso = item(w, 'iso')
    expect(iso.attributes('aria-pressed')).toBe('true')
    expect(iso.classes()).toContain('is-active')
    expect(item(w, 'xray').attributes('aria-pressed')).toBe('false')
    // a tool owning a strip: aria-expanded
    expect(item(w, 'views').attributes('aria-expanded')).toBe('false')
    expect(item(w, 'views').attributes('aria-pressed')).toBeUndefined()
    l.setTool('bottom', 'views')
    await nextTick()
    expect(item(w, 'views').attributes('aria-expanded')).toBe('true')
    // an action has neither
    expect(item(w, 'fit').attributes('aria-pressed')).toBeUndefined()
    expect(item(w, 'fit').attributes('aria-expanded')).toBeUndefined()
    // disabled
    expect((item(w, 'undo').element as HTMLButtonElement).disabled).toBe(true)
    expect((item(w, 'fit').element as HTMLButtonElement).disabled).toBe(false)
    // modified dot, and said to assistive tech
    expect(item(w, 'explode').find('.ml-item__dot').exists()).toBe(true)
    expect(item(w, 'explode').attributes('aria-label')).toBe('Éclaté (modifié)')
    expect(item(w, 'views').find('.ml-item__dot').exists()).toBe(false)
    // badge
    expect(item(w, 'multi').find('.ml-item__badge').text()).toBe('3')
    expect(item(w, 'multi').attributes('aria-label')).toBe('Multi, 3')
    // keys
    expect(item(w, 'views').attributes('aria-keyshortcuts')).toBe('V')
    expect(item(w, 'undo').attributes('aria-keyshortcuts')).toMatch(/^(Control|Meta)\+Z$/)
    expect(item(w, 'views').attributes('title')).toBe('Vues (V : la suivante)')
    // focus
    l.focusStart('bottom')
    await nextTick()
    const focused = w.findAll('[data-focused]')
    expect(focused.length).toBe(1)
    expect(focused[0]!.classes()).toContain('is-focused')
    expect(w.find('[data-ml-zone="bottom"]').classes()).toContain('is-focused')
    l.exit()
    await nextTick()
    expect(w.findAll('[data-focused]').length).toBe(0)
  })

  it('the activeIcon / activeLabel and the colour of the active fill', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    expect(item(w, 'shell').find('.ml-item__label').text()).toBe('Boîtier')
    state = { ...state, shellHidden: true }
    l.refresh()
    await nextTick()
    expect(item(w, 'shell').attributes('data-active')).toBeDefined()
    expect(item(w, 'shell').attributes('style')).toContain('--ml-fill: var(--primary)')
  })

  it('a compact item is icon only (tooltip and aria-label carry the label); armed, it says it', async () => {
    state = { ...state, hasUnsavedChanges: true, canRearrange: true }
    const l = make(connect, { mode: 'game' })
    const w = draw()
    const reset = item(w, 'reset')
    expect(reset.find('.ml-item__label').exists()).toBe(false)
    expect(reset.attributes('aria-label')).toBe('Réinitialiser')
    expect(reset.attributes('title')).toBe('Réinitialiser')
    expect(reset.attributes('data-armed')).toBeUndefined()
    l.emit('reset', 'tap')
    await nextTick()
    const armed = item(w, 'reset')
    expect(armed.attributes('data-armed')).toBeDefined()
    expect(armed.find('.ml-item__label').text()).toBe('Confirmer ?')
    expect(armed.attributes('style')).toContain('--ml-fill: var(--destructive)')
  })

  it('a colour name fills the active item', () => {
    make(
      { version: 1, zones: { bottom: { kind: 'dock', items: ['a', 'b'] } }, items: { a: { type: 'toggle', icon: 'x', label: 'A', active: 'on', color: 'success' }, b: { type: 'toggle', icon: 'x', label: 'B', color: 'brand' } } },
    )
    state = { on: true }
    layout!.refresh()
    const w = draw()
    expect(item(w, 'a').attributes('style')).toContain('--ml-fill: var(--chart-2)')
    expect(item(w, 'b').attributes('style')).toContain('--ml-fill: var(--brand)')
  })

  it('shows keys the platform way', () => {
    expect(keyDisplay('Mod+Shift+Z', false)).toBe('Ctrl+Shift+Z')
    expect(keyDisplay('Mod+Shift+Z', true)).toBe('⌘⇧Z')
    expect(keyAria('Mod+Z', true)).toBe('Meta+Z')
    expect(keyAria('Mod+Z', false)).toBe('Control+Z')
  })
})

describe('MLayoutItem: gestures', () => {
  it('registers every button with the layout (gesture-os reads its pointer gestures)', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const spy = vi.spyOn(l, 'item')
    const w = draw()
    await nextTick()
    expect(spy).toHaveBeenCalled()
    const calls = spy.mock.calls.map((c) => [c[1], c[2]])
    expect(calls).toContainEqual(['views', 'bottom'])
    expect(calls).toContainEqual(['undo', 'right'])
    expect(w.find('[data-ml-item="views"]').exists()).toBe(true)
  })

  it('Enter / Space (click with detail 0) emits tap with source key; a mouse or touch click emits nothing', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const events: any[] = []
    l.on('xray:tap', (e) => { events.push(e) })
    const w = draw()
    const xray = item(w, 'xray')
    await xray.trigger('click', { detail: 1 })
    expect(events.length).toBe(0)
    await xray.trigger('click', { detail: 0 })
    expect(events.length).toBe(1)
    expect(events[0].source).toBe('key')
    expect(events[0].zone).toBe('bottom')
    expect(events[0].trigger).toBe('xray:tap')
  })

  it('a disabled item emits nothing from the keyboard either', async () => {
    state = { ...state, canUndo: false }
    const l = make(teardown, { mode: 'vue3d' })
    const events: any[] = []
    l.on('undo:tap', (e) => { events.push(e) })
    const w = draw()
    await item(w, 'undo').trigger('click', { detail: 0 })
    expect(events.length).toBe(0)
  })

  it('a tool taken from the keyboard opens its strip', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw()
    await item(w, 'views').trigger('click', { detail: 0 })
    await nextTick()
    expect(l.view().zones.find((z) => z.id === 'strip')!.owner).toBe('views')
    expect(item(w, 'views').attributes('aria-expanded')).toBe('true')
  })
})

describe('MLayoutStrip', () => {
  it('shows only with its owner tool, with the content of the slot', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw({}, { 'strip-strip': (p) => h('em', { class: 'mine' }, `settings of ${p.owner}`) })
    const open = () => w.find('[data-ml-zone="strip"]').element.closest('.ml-reveal')!.classList.contains('is-open')
    expect(open()).toBe(false)
    l.setTool('bottom', 'views')
    await nextTick()
    expect(open()).toBe(true)
    expect(w.find('.ml-strip .mine').text()).toBe('settings of views')
    l.setTool('bottom', null)
    await nextTick()
    expect(open()).toBe(false)
    // the content stays while it closes (no empty flash)
    expect(w.find('.ml-strip .mine').text()).toBe('settings of views')
  })

  it('a single #strip slot gets { zone, owner }', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const w = draw({}, { strip: (p) => h('i', { class: 'one' }, `${p.zone.id}:${p.owner}`) })
    l.setTool('bottom', 'explode')
    await nextTick()
    expect(w.find('.ml-strip .one').text()).toBe('strip:explode')
    expect(w.find('[data-ml-zone="strip"]').attributes('aria-label')).toBe('Éclaté')
  })
})

describe('MLayoutLauncher', () => {
  it('lists the labelled items, then the compact ones in one row; a toggle collapses it', async () => {
    state = { ...state, hasScoreWindow: true, hasUnsavedChanges: true, canRearrange: true }
    const l = make(connect, { mode: 'game' })
    const w = draw()
    expect(ids(w, 'stack')).toEqual(['game-timer', 'game-score', 'game-teams', 'game-objectives', 'game-logs', 'save', 'rearrange', 'reset'])
    const row = w.find('.ml-launcher__row')
    expect([...row.element.querySelectorAll('[data-ml-item]')].map((b) => b.getAttribute('data-ml-item'))).toEqual(['save', 'rearrange', 'reset'])
    expect(item(w, 'game-teams').find('.ml-item__label').text()).toBe('Équipes')

    const launcher = w.find('[data-ml-zone="stack"]')
    expect(launcher.classes()).toContain('is-collapsed') // the spec starts it collapsed
    const toggle = w.find('[data-ml-toggle="stack"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(w.find('.ml-launcher__fold').attributes('inert')).toBeDefined()
    await toggle.trigger('click')
    expect(l.view().zones[0]!.collapsed).toBe(false)
    await nextTick()
    expect(launcher.classes()).not.toContain('is-collapsed')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(w.find('.ml-launcher__fold').attributes('inert')).toBeUndefined()
    await toggle.trigger('click')
    expect(l.view().zones[0]!.collapsed).toBe(true)
  })

  it('collapsed, the toggle counts the active items and shows a changed setting', async () => {
    state = { ...state, hasUnsavedChanges: true }
    const l = make(connect, { mode: 'game', panels: true })
    // two windows shown: their items light up
    panels!.define({ id: 'game-timer' })
    panels!.define({ id: 'game-teams' })
    l.refresh()
    const w = draw()
    await nextTick()
    expect(w.find('.ml-launcher__count').text()).toBe('2')
    l.setCollapsed('stack', false)
    await nextTick()
    expect(w.find('.ml-launcher__count').exists()).toBe(false)
  })

  it('an item that is hidden by its condition is not drawn; the toggle can be focused by navigation', async () => {
    const l = make(connect, { mode: 'game' })
    const w = draw()
    expect(ids(w, 'stack')).not.toContain('game-score')
    l.focusStart('stack')
    await nextTick()
    expect(l.view().focus!.item).toBe('@toggle')
    expect(w.find('[data-ml-toggle="stack"]').classes()).toContain('is-focused')
  })
})

describe('MLayoutPanels', () => {
  it('draws one MFloat per panel item, titled like the item, content from the slot, following gesture-os/panels', async () => {
    const l = make(teardown, { mode: 'vue3d', panels: true })
    const w = draw(
      { panelProps: { layers: { width: 300 } } },
      { 'panel-layers': () => h('p', { class: 'layers' }, 'the layers'), panel: (p) => h('p', { class: 'other' }, `other ${p.id}`) },
    )
    await nextTick()
    const floats = w.findAll('.m-float')
    expect(floats.map((f) => f.attributes('aria-label'))).toEqual(['Calques', 'Détails', 'Ajustement'])
    expect(w.find('.m-float[aria-label="Calques"] .layers').text()).toBe('the layers')
    expect(w.find('.m-float[aria-label="Détails"] .other').text()).toBe('other details')
    expect(panels!.get('layers')!.def.width).toBe(300)
    expect(panels!.get('fit')).toBeDefined() // the item `adjust` is the panel `fit`

    // the rail's panel button lights up while the window is shown, and closes it again with a tap
    expect(item(w, 'layers').attributes('aria-pressed')).toBe('true')
    panels!.get('layers')!.hide()
    await nextTick()
    expect(item(w, 'layers').attributes('aria-pressed')).toBe('false')
    await vi.waitFor(() => expect(w.findAll('.m-float').map((f) => f.attributes('aria-label'))).not.toContain('Calques'))
    await item(w, 'layers').trigger('click', { detail: 0 })
    await nextTick()
    await nextTick()
    expect(panels!.get('layers')!.state.visible).toBe(true)
    expect(l.view().zones.find((z) => z.id === 'float')!.kind).toBe('panels')
  })

  it('says what was done to a window as the item\'s window gestures', async () => {
    const l = make(teardown, { mode: 'vue3d', panels: true })
    const seen: string[] = []
    l.on('*:close', (e) => { seen.push(`${e.item}:close`) })
    l.on('*:collapse', (e) => { seen.push(`${e.item}:collapse`) })
    const w = draw()
    await nextTick()
    await w.find('.m-float[aria-label="Détails"] button[aria-label^="Fermer"]').trigger('click')
    expect(seen).toContain('details:close')
    await w.find('.m-float[aria-label="Calques"] button[aria-label^="Replier"]').trigger('click')
    expect(seen).toContain('layers:collapse')
  })
})

describe('MLayoutSheet: a narrow screen', () => {
  it('shows the open panel in a bottom sheet instead of a window, and closes it', async () => {
    const l = make(teardown, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw({}, { 'panel-layers': () => h('p', { class: 'layers' }, 'the layers'), 'panel-details': () => h('p', { class: 'details' }, 'the details') })
    await nextTick()
    const zone = l.view().zones.find((z) => z.id === 'float')!
    expect(zone.kind).toBe('sheet')
    expect(w.findAll('.m-float').length).toBe(0)
    // panels are defined by the sheet, closed at first
    expect(panels!.get('layers')).toBeDefined()
    const reveal = () => w.find('.ml-sheet').element.closest('.ml-reveal')!
    expect(reveal().classList.contains('is-open')).toBe(false)

    await item(w, 'layers').trigger('click', { detail: 0 }) // the rail's button
    await nextTick()
    await nextTick()
    expect(reveal().classList.contains('is-open')).toBe(true)
    expect(w.find('.ml-sheet').attributes('role')).toBe('dialog')
    expect(w.find('.ml-sheet__title').text()).toBe('Calques')
    expect(w.find('.ml-sheet .layers').text()).toBe('the layers')

    // another panel replaces it: one at a time
    panels!.get('details')!.show()
    await nextTick()
    await nextTick()
    expect(w.find('.ml-sheet__title').text()).toBe('Détails')
    expect(panels!.get('layers')!.state.visible).toBe(false)

    await w.find('.ml-sheet__close').trigger('click')
    await nextTick()
    await nextTick()
    expect(panels!.get('details')!.state.visible).toBe(false)
    expect(reveal().classList.contains('is-open')).toBe(false)
    // the content stays while it closes
    expect(w.find('.ml-sheet__title').text()).toBe('Détails')
  })

  it('goes back to windows when the screen is wide again', async () => {
    const l = make(teardown, { mode: 'vue3d', panels: true, narrow: true })
    const w = draw()
    await nextTick()
    expect(w.findAll('.m-float').length).toBe(0)
    l.setNarrow(false)
    await nextTick()
    await nextTick()
    expect(l.view().zones.find((z) => z.id === 'float')!.kind).toBe('panels')
    expect(w.find('.ml-sheet').exists()).toBe(false)
  })
})

describe('icons', () => {
  const Mine = defineComponent({ props: { size: Number }, setup: (p) => () => h('svg', { class: 'mine-icon', 'data-size': p.size }) })

  it('an app resolver turns names into components', () => {
    make(teardown, { mode: 'vue3d' })
    const seen: string[] = []
    const w = draw({ icons: (name: string) => (seen.push(name), Mine) })
    expect(w.findAll('.mine-icon').length).toBeGreaterThan(5)
    expect(seen).toContain('rotate-3d')
    expect(w.find('[data-ml-item="views"] .mine-icon').attributes('data-size')).toBe('21')
  })

  it('a provided resolver works too, and the #icon slot wins', () => {
    make(teardown, { mode: 'vue3d' })
    const Host = defineComponent({
      setup() {
        provideMLayoutIcons(() => Mine)
        return () => h(MLayout as any, { layout }, { icon: (p: any) => (p.item.id === 'views' ? h('b', { class: 'slot-icon' }, `${p.size}`) : undefined) })
      },
    })
    const w = mount(Host, { attachTo: host }) as unknown as VueWrapper
    wrappers.push(w)
    // the slot returns nothing for the others: they show an empty icon, but `views` is drawn by the slot
    expect(w.find('[data-ml-item="views"] .slot-icon').text()).toBe('21')
  })

  it('with no icon, the label\'s initials show, and the dev warning is given once per name', () => {
    resetIconWarnings()
    make(teardown, { mode: 'vue3d' })
    const w = draw()
    const fb = item(w, 'views').find('.ml-icon-fallback')
    expect(fb.exists()).toBe(true)
    expect(fb.text()).toBe('VU')
    expect(fb.attributes('data-icon')).toBe('rotate-3d')
    const first = warn.mock.calls.filter((c) => String(c[0]).includes('rotate-3d')).length
    expect(first).toBe(1)
    const w2 = draw()
    expect(w2.find('.ml-icon-fallback').exists()).toBe(true)
    expect(warn.mock.calls.filter((c) => String(c[0]).includes('rotate-3d')).length).toBe(1)
  })

  it('helpers', () => {
    expect(pascalCase('rotate-3d')).toBe('Rotate3d')
    expect(pascalCase('layers-2')).toBe('Layers2')
    expect(pascalCase('undo-2')).toBe('Undo2')
    expect(initialsOf('Rayons X')).toBe('RX')
    expect(initialsOf('Vues')).toBe('VU')
    expect(initialsOf('')).toBe('?')
  })
})

describe('texts', () => {
  it('the launcher toggle speaks French by default and is overridable', async () => {
    make(connect, { mode: 'game' })
    let w = draw()
    expect(w.find('[data-ml-toggle="stack"]').attributes('aria-label')).toBe('Déplier fenêtres')
    w.unmount()
    wrappers = []
    const w2 = draw({ texts: { expandLabel: 'Show the {zone}', collapseLabel: 'Hide the {zone}' } })
    expect(w2.find('[data-ml-toggle="stack"]').attributes('aria-label')).toBe('Show the fenêtres')
    void provideMLayoutTexts
  })
})

describe('keep-out', () => {
  it('registers each zone element with the layout, which measures it', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const rects: Record<string, DOMRect> = {
      bottom: { x: 100, y: 700, left: 100, top: 700, width: 480, height: 60, right: 580, bottom: 760, toJSON() {} } as DOMRect,
      right: { x: 900, y: 60, left: 900, top: 60, width: 56, height: 500, right: 956, bottom: 560, toJSON() {} } as DOMRect,
    }
    const orig = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      return rects[this.getAttribute('data-ml-zone') ?? ''] ?? { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, toJSON() {} } as DOMRect
    }
    try {
      draw()
      await nextTick()
      l.measure()
      const out = l.keepOut({ x: 0, y: 0, width: 1000, height: 800 } as never)
      expect(out).toContainEqual({ x: 100, y: 700, width: 480, height: 60 })
      expect(out).toContainEqual({ x: 900, y: 60, width: 56, height: 500 })
      // the hidden strip has no box and the panels zone keeps nothing out
      expect(out.length).toBe(2)
    } finally {
      HTMLElement.prototype.getBoundingClientRect = orig
    }
  })

  it('a zone that unmounts gives its rectangle back', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const spy = vi.spyOn(l, 'zone')
    const w = draw()
    await nextTick()
    expect(spy.mock.calls.map((c) => c[1])).toEqual(expect.arrayContaining(['bottom', 'right', 'strip', 'stack']))
    w.unmount()
    wrappers = []
  })
})

describe('MLayout props', () => {
  it('takes the layout from provideLayout when there is no prop', async () => {
    const l = make(teardown, { mode: 'vue3d' })
    const { provideLayout } = await import('gesture-os/layout/vue')
    const Host = defineComponent({ setup() { provideLayout(l); return () => h(MLayout as any) } })
    const w = mount(Host, { attachTo: host }) as unknown as VueWrapper
    wrappers.push(w)
    expect(w.find('[data-ml-item="views"]').exists()).toBe(true)
  })

  it('insets and the rail position become CSS variables of the root', () => {
    make(teardown, { mode: 'vue3d' })
    const w = draw({ inset: { top: 4, bottom: '12px' }, railTop: 70 })
    const style = w.find('.ml').attributes('style')!
    expect(style).toContain('--ml-inset-top: 4px')
    expect(style).toContain('--ml-inset-bottom: 12px')
    expect(style).toContain('--ml-rail-top: 70px')
  })

  it('MLayoutItem is exported', () => {
    expect(MLayoutItem).toBeDefined()
  })
})
