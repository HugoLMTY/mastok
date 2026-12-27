import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MContextMenu, MLayout, MMenuBar, createMastok, type MastokDensity } from '../src/layout'
import MFloat from '../src/MFloat.vue'
import spec from './fixtures/menubar.json'

let host: HTMLElement
let panels: Panels
let layout: Layout
let wrappers: VueWrapper[] = []
let warn: ReturnType<typeof vi.spyOn>
let rects: Record<string, [number, number, number, number]>

const icons = (name: string) => defineComponent({ name: `I-${name}`, props: { size: Number, strokeWidth: Number }, setup: () => () => h('i', { class: 'icon', 'data-name': name }) })

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  panels = createPanels({ autosave: false })
  host = document.createElement('div')
  document.body.appendChild(host)
  layout = createLayout(host, spec, { state: () => ({ never: false }), narrow: false })
  Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
  // happy-dom lays nothing out: the items and the menu panels get the rects the test says
  rects = {}
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const [x, y, width, height] = rects[this.dataset.mlItem ?? ''] ?? [0, 0, 0, 0]
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => ({}) } as DOMRect
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList.contains('mcm') ? 200 : 0 })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.classList.contains('mcm') ? 100 : 0 })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout.destroy()
  panels.destroy()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function settle() {
  for (let i = 0; i < 4; i++) await nextTick()
}
async function draw(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  const w = mount(MLayout as any, { props: { layout, icons, ...props }, attachTo: host, ...options }) as VueWrapper<any>
  wrappers.push(w)
  await settle()
  return w
}
async function menuFor(props: Record<string, unknown> = {}, slots: Record<string, (p: any) => unknown> = {}, options: Record<string, unknown> = {}) {
  const w = mount(MContextMenu as any, { props: { layout, icons, ...props }, slots: slots as never, attachTo: document.body, ...options }) as VueWrapper<any>
  wrappers.push(w)
  await settle()
  return w
}
const window_ = (density?: MastokDensity) => {
  wrappers.push(mount(MFloat, { props: { id: 'w', title: 'W', ...(density ? { density } : {}) }, global: { provide: { [panelsKey as symbol]: panels } }, attachTo: host }) as VueWrapper)
}
const button = (id: string) => document.querySelector<HTMLElement>(`[data-ml-item="${id}"]`)!
const menuRoot = () => document.querySelector<HTMLElement>('.mcm-root')
const panel = () => document.querySelector<HTMLElement>('.mcm')!
const at = () => [parseFloat(panel().style.left), parseFloat(panel().style.top)]
const openItem = () => layout.menu.view()?.item ?? null
const pointer = (el: Element, type: string, pointerType = 'mouse') =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: 5, clientY: 5, isPrimary: true }))
/** A tap as a browser sends it: gesture-os reads the pointer events; the `click` that follows has `detail` 1. */
async function tap(el: Element, pointerType = 'mouse') {
  pointer(el, 'pointerdown', pointerType)
  pointer(el, 'pointerup', pointerType)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
}
async function enter(el: Element, pointerType = 'mouse') {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType }))
  await settle()
}
async function key(el: Element, k: string) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  await settle()
}

describe('MMenuBar: drawn by MLayout', () => {
  it('a menubar with one text button per menu, its short name when it has one', async () => {
    await draw({}, { global: { plugins: [createMastok({ locale: 'en' })] } })
    const bar = document.querySelector('[role="menubar"]')!
    expect(bar.getAttribute('data-ml-zone')).toBe('bar')
    expect(bar.getAttribute('aria-label')).toBe('Menu bar')
    const items = [...bar.querySelectorAll('[role="menuitem"]')]
    expect(items.map((b) => b.textContent)).toEqual(['File', 'Edit', 'Locked', 'View'])
    expect(items.map((b) => b.getAttribute('aria-haspopup'))).toEqual(['menu', 'menu', 'menu', 'menu'])
    expect(items.map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'false'])
    expect(button('edit').getAttribute('aria-label')).toBe('Edit the model')
    expect((button('locked') as HTMLButtonElement).disabled).toBe(true)
    expect(document.querySelector('.ml-lane--top > .mmb-wrap')).not.toBeNull()
    expect(document.querySelector('.ml')!.classList.contains('ml--menubar-top')).toBe(true)
  })

  it('has its French label', async () => {
    await draw({}, { global: { plugins: [createMastok({ locale: 'fr' })] } })
    expect(document.querySelector('[role="menubar"]')!.getAttribute('aria-label')).toBe('Barre de menus')
  })

  it(':menubar="false" draws none; MMenuBar placed by the app draws it from its zone id', async () => {
    await draw({ menubar: false })
    expect(document.querySelector('[role="menubar"]')).toBeNull()
    expect(document.querySelector('.ml')!.classList.contains('ml--menubar-top')).toBe(false)
    const header = document.body.appendChild(document.createElement('header'))
    const zone = vi.spyOn(layout, 'zone')
    wrappers.push(mount(MMenuBar, { props: { layout, zone: 'bar' }, attachTo: header }) as VueWrapper)
    await settle()
    expect(header.querySelectorAll('[role="menuitem"]')).toHaveLength(4)
    expect(zone).toHaveBeenCalledWith(header.querySelector('[role="menubar"]'), 'bar')
    await tap(button('file'))
    expect(openItem()).toBe('file')
  })

  it('a tap opens the menu against the button, a second tap closes it, without MContextMenu closing it first', async () => {
    await draw()
    await menuFor()
    rects.file = [10, 0, 60, 44]
    await tap(button('file'))
    expect(openItem()).toBe('file')
    expect(layout.menu.view()!.anchor).toEqual({ x: 10, y: 0, width: 60, height: 44 })
    expect(button('file').getAttribute('aria-expanded')).toBe('true')
    await tap(button('file'))
    expect(openItem()).toBeNull()
    expect(button('file').getAttribute('aria-expanded')).toBe('false')
  })

  it('with a mouse and a menu open, entering another title opens it; never by touch or pen, never with nothing open', async () => {
    await draw()
    await menuFor()
    await enter(button('edit'))
    expect(openItem()).toBeNull()
    await tap(button('file'))
    await enter(button('edit'), 'touch')
    await enter(button('edit'), 'pen')
    expect(openItem()).toBe('file')
    await enter(button('locked'))
    expect(openItem()).toBe('file')
    rects.edit = [70, 0, 60, 44]
    await enter(button('edit'))
    expect(openItem()).toBe('edit')
    expect(layout.menu.view()!.anchor).toEqual({ x: 70, y: 0, width: 60, height: 44 })
    expect(layout.menu.view()!.focus).toBeNull()
  })

  it('a menu opened elsewhere (the rail) is not one of the bar: entering a title does nothing', async () => {
    await draw()
    await menuFor()
    await tap(button('add'))
    await enter(button('edit'))
    expect(openItem()).toBe('add')
  })

  it.each([['Enter or Space (a click with no pointer)', null], ['ArrowDown', 'ArrowDown']])('%s opens with the first entry focused', async (_, k) => {
    await draw()
    await menuFor()
    button('file').focus()
    if (k) await key(button('file'), k)
    else { button('file').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); await settle() }
    expect(openItem()).toBe('file')
    expect(layout.menu.view()!.focus).toBe('save')
    expect(layout.menu.view()!.source).toBe('key')
  })

  it('← / → in an open menu move to the next title, wrap, skip a disabled one, and the DOM focus follows', async () => {
    await draw()
    await menuFor()
    button('file').focus()
    await key(button('file'), 'ArrowDown')
    await key(button('file'), 'ArrowRight')
    expect(openItem()).toBe('edit')
    expect(document.activeElement).toBe(button('edit'))
    await key(button('edit'), 'ArrowRight')
    expect(openItem()).toBe('view')
    await key(button('view'), 'ArrowRight')
    expect(openItem()).toBe('file')
    await key(button('file'), 'ArrowLeft')
    expect(openItem()).toBe('view')
    await key(button('view'), 'Escape')
    expect(openItem()).toBeNull()
  })

  it('with no menu open it is one tab stop: ← / → / Home / End walk the enabled titles', async () => {
    await draw()
    const tabs = () => ['file', 'edit', 'locked', 'view'].map((id) => button(id).getAttribute('tabindex'))
    expect(tabs()).toEqual(['0', '-1', '-1', '-1'])
    button('file').focus()
    await key(button('file'), 'ArrowLeft')
    expect(document.activeElement).toBe(button('view'))
    await key(button('view'), 'ArrowRight')
    expect(document.activeElement).toBe(button('file'))
    await key(button('file'), 'End')
    expect(document.activeElement).toBe(button('view'))
    expect(tabs()).toEqual(['-1', '-1', '-1', '0'])
    await key(button('view'), 'Home')
    expect(document.activeElement).toBe(button('file'))
    expect(openItem()).toBeNull()
  })
})

describe('MContextMenu: hung from the button that opened it', () => {
  it.each([
    ['under a menu bar title, left edges aligned', 'file', 'menubar', [100, 0, 60, 44], [100, 50]],
    ['to the left of a right-hand rail tile, tops aligned', 'add', 'rail', [940, 200, 56, 52], [734, 200]],
    ['above a bottom dock tile', 'tools', 'dock', [400, 740, 60, 52], [400, 634]],
  ])('%s', async (_, id, kind, rect, expected) => {
    await draw()
    await menuFor()
    rects[id] = rect as [number, number, number, number]
    await tap(button(id))
    expect(at()).toEqual(expected)
    expect(menuRoot()!.hasAttribute('data-mcm-anchored')).toBe(true)
    expect(menuRoot()!.getAttribute('data-mcm-zone')).toBe(kind)
  })

  // the sides and the flip, with a rect and a zone given to `menu.open`
  it.each([
    ['right of a left-hand zone', 'stack', [8, 300, 100, 40], [114, 300]],
    ['flips right of the tile when there is no room on its left', 'side', [20, 200, 56, 52], [82, 200]],
    ['flips above when there is no room below', 'bar', [100, 740, 60, 44], [100, 634]],
    ['flips below when there is no room above', 'bottom', [100, 20, 60, 52], [100, 78]],
    ['is clamped inside the viewport', 'bar', [950, 0, 40, 44], [792, 50]],
    ['stays aligned with a button nearer to the edge than the margin', 'bar', [6, 0, 40, 44], [6, 50]],
    ['goes under when no zone is known', null, [100, 100, 60, 40], [100, 146]],
  ])('%s', async (_, zone, [x, y, width, height], expected) => {
    await menuFor()
    layout.menu.open({ item: 'file', ...(zone ? { zone } : {}), anchor: { x: x!, y: y!, width: width!, height: height! }, at: { x: 0, y: 0 } })
    await settle()
    expect(at()).toEqual(expected)
  })

  it('takes --mcm-anchor-gap', async () => {
    await menuFor()
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = '.mcm { --mcm-anchor-gap: 20px; }'
    layout.menu.open({ item: 'file', zone: 'bar', anchor: { x: 100, y: 0, width: 60, height: 44 }, at: { x: 0, y: 0 } })
    await settle()
    expect(at()).toEqual([100, 64])
    style.remove()
  })

  it('takes the drawn button when the view has no anchor (← / → in a bar), and moves when the anchor does', async () => {
    await draw()
    await menuFor()
    rects.file = [10, 0, 60, 44]
    rects.edit = [70, 0, 60, 44]
    button('file').focus()
    await key(button('file'), 'ArrowDown')
    expect(at()).toEqual([10, 50])
    const first = panel()
    await key(button('file'), 'ArrowRight')
    expect(layout.menu.view()!.anchor).toBeNull()
    expect(panel()).toBe(first)
    expect(at()).toEqual([70, 50])
  })

  it('a press on the opener does not close it here; a press elsewhere does, on another item too', async () => {
    await draw()
    await menuFor()
    await tap(button('file'))
    pointer(button('file').querySelector('.mmb__label')!, 'pointerdown')
    expect(openItem()).toBe('file')
    pointer(button('cube'), 'pointerdown')
    expect(openItem()).toBeNull()
    await tap(button('file'))
    pointer(document.body, 'pointerdown')
    expect(openItem()).toBeNull()
  })

  it('a context menu stays at its point, with no anchor attributes', async () => {
    await draw()
    await menuFor()
    layout.menu.open({ at: { x: 300, y: 200 }, source: 'mouse' })
    await settle()
    expect(menuRoot()).not.toBeNull()
    expect(menuRoot()!.hasAttribute('data-mcm-anchored')).toBe(false)
    expect(menuRoot()!.hasAttribute('data-mcm-zone')).toBe(false)
    const panel = menuRoot()!.querySelector<HTMLElement>('.mcm')!
    expect([panel.style.left, panel.style.top]).toEqual(['300px', '200px'])
  })
})

describe('MContextMenu: the row-end slot', () => {
  const slot = (seen: any[], clicked: () => void) => ({
    'row-end': (p: any) => {
      seen.push(p)
      return p.item.id === 'save' ? h('button', { class: 'pin', 'data-keep': '', onClick: clicked }, 'pin') : null
    },
  })
  it('draws at the end of rows, and a press or a click in it neither activates the row nor closes the menu', async () => {
    const seen: any[] = []
    const clicked = vi.fn()
    const activate = vi.spyOn(layout.menu, 'activate')
    await draw()
    await menuFor({}, slot(seen, clicked))
    await tap(button('file'))
    const pin = document.querySelector<HTMLElement>('.pin')!
    expect(pin.parentElement!.className).toBe('mcm-row__end')
    expect(pin.closest('.mcm-row')!.lastElementChild).toBe(pin.parentElement)
    expect(seen[0]).toMatchObject({ item: { id: 'save' }, entry: { type: 'item' }, menu: { item: 'file' }, focused: false })
    await tap(pin)
    pin.click()
    expect(clicked).toHaveBeenCalled()
    expect(activate).not.toHaveBeenCalled()
    expect(openItem()).toBe('file')
  })

  it('takes no element when the slot is absent', async () => {
    await draw()
    await menuFor()
    await tap(button('file'))
    expect(document.querySelector('.mcm-row')).not.toBeNull()
    expect(document.querySelector('.mcm-row__end')).toBeNull()
  })
})

describe('MLayoutItem: short names, menu tiles, tiles with no icon', () => {
  const label = (id: string) => button(id).querySelector('.ml-item__label')?.textContent
  it('dock and rail say the short name and keep the label in the tooltip and aria-label; a launcher row says the label', async () => {
    await draw()
    expect(label('grid')).toBe('Grid')
    expect(button('grid').getAttribute('aria-label')).toBe('Show the grid')
    expect(button('grid').getAttribute('title')).toBe('Show the grid')
    expect(label('add')).toBe('Add')
    expect(button('add').getAttribute('aria-label')).toBe('Add a shape')
    expect(label('grid2')).toBe('Show the other grid')
    expect(label('plain')).toBe('Plain')
  })

  it('a menu tile says it opens a menu, and looks open while it does', async () => {
    await draw()
    const add = button('add')
    expect(add.getAttribute('aria-haspopup')).toBe('menu')
    expect(add.getAttribute('aria-expanded')).toBe('false')
    expect(add.querySelector('.ml-item__menu')).not.toBeNull()
    await tap(add)
    expect(add.getAttribute('aria-expanded')).toBe('true')
    expect(add.classList.contains('is-active')).toBe(true)
    expect(button('plain').hasAttribute('aria-haspopup')).toBe(false)
    expect(button('plain').querySelector('.ml-item__menu')).toBeNull()
  })

  it('Enter on a menu tile hands the menu the tile as its anchor', async () => {
    await draw()
    rects.tools = [400, 700, 60, 52]
    button('tools').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await settle()
    expect(layout.menu.view()!.anchor).toEqual({ x: 400, y: 700, width: 60, height: 52 })
  })

  it('an item with no icon is its short name alone, with no initials', async () => {
    await draw()
    expect(layout.addItem('noicon', 'bottom')).toBeTruthy()
    await settle()
    const b = button('noicon')
    expect(b.textContent).toBe('Supports')
    expect(b.querySelector('.ml-item__icon')).toBeNull()
    expect(b.querySelector('.ml-icon-fallback')).toBeNull()
    expect(b.classList.contains('ml-item--text')).toBe(true)
  })
})

describe('density', () => {
  const open = async () => {
    await tap(button('file'))
  }
  it('without it nothing is marked', async () => {
    await draw()
    await menuFor()
    window_()
    await open()
    expect(menuRoot()).not.toBeNull()
    expect(document.documentElement.innerHTML).not.toContain('data-m-density')
  })

  it('the prop marks the layout, its bar, the menu and the window', async () => {
    await draw({ density: 'compact' })
    await menuFor({ density: 'compact' })
    window_('compact')
    await open()
    expect(document.querySelector('.ml')!.getAttribute('data-m-density')).toBe('compact')
    expect(document.querySelector('.mmb')!.getAttribute('data-m-density')).toBe('compact')
    expect(menuRoot()!.getAttribute('data-m-density')).toBe('compact')
    expect(document.querySelector('.m-float')!.getAttribute('data-m-density')).toBe('compact')
  })

  it('createMastok provides it, and a `comfortable` prop wins over it', async () => {
    const global = { plugins: [createMastok({ density: 'compact' as MastokDensity })] }
    await draw({}, { global })
    await menuFor({ density: 'comfortable' }, {}, { global })
    await open()
    expect(document.querySelector('.ml')!.getAttribute('data-m-density')).toBe('compact')
    expect(document.querySelector('.mmb')!.getAttribute('data-m-density')).toBe('compact')
    expect(menuRoot()!.hasAttribute('data-m-density')).toBe(false)
  })
})
