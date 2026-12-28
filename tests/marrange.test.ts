/*
 * Arranging a layout: `<MLayout arrange>`, the pin of a menu row, MLayoutArrangements. The drags go through the real
 * `createDrag`; happy-dom lays nothing out, so the tiles get rects from the test and `elementFromPoint` answers with the
 * element the test points at.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createArrangements, createLayout, type Layout } from 'gesture-os/layout'
import { arrangeOf, MContextMenu, MLayout, MLayoutArrangements, useLayoutArrange, createMastok } from '../src/layout'
import { slotAt, without } from '../src/layout/arrange'

const spec = {
  version: 1,
  narrow: 640,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['a', 'b'] },
    left: { kind: 'rail', side: 'left', accepts: ['action'], items: [] as string[] },
    right: { kind: 'rail', side: 'right', items: ['r'] },
  },
  items: {
    a: { type: 'action', icon: 'a', label: 'Alpha' },
    b: { type: 'toggle', icon: 'b', label: 'Beta' },
    c: { type: 'action', icon: 'c', label: 'Gamma' },
    d: { type: 'action', icon: 'd', label: 'Delta' },
    e: { type: 'action', label: 'Epsilon' },
    r: { type: 'action', icon: 'r', label: 'Right' },
    head: { type: 'header', label: 'Head' },
    size: { type: 'action', label: 'Size', input: 'color' },
  },
  menus: { '*': { items: ['c', 'e', 'a', 'r', 'head'] } },
}

let host: HTMLElement
let layout: Layout
let wrappers: VueWrapper[] = []
let under: Element | null = null
const rects: Record<string, [number, number, number, number]> = {}
const icons = (name: string) => defineComponent({ name: `I-${name}`, setup: () => () => h('svg', { 'data-name': name }) })

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.appendChild(host)
  layout = createLayout(host, structuredClone(spec) as never, { narrow: false })
  Object.assign(rects, { a: [0, 700, 100, 50], b: [100, 700, 100, 50], r: [900, 100, 50, 50] })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const [x, y, width, height] = rects[this.dataset.mlItem ?? ''] ?? [0, 0, 0, 0]
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => ({}) } as DOMRect
  })
  document.elementFromPoint = () => under
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout.destroy()
  document.body.innerHTML = ''
  under = null
  localStorage.clear()
  vi.restoreAllMocks()
})

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await nextTick()
}
async function draw(props: Record<string, unknown> = { arrange: true }, component: unknown = MLayout, options: Record<string, unknown> = {}) {
  const w = mount(component as never, { props: { layout, icons, ...props } as never, attachTo: host, ...options }) as VueWrapper<never>
  wrappers.push(w)
  await settle()
  return w
}
const $ = <T extends Element = HTMLElement>(q: string): T => document.querySelector<HTMLElement>(q) as unknown as T
const tile = (id: string) => $(`[data-ml-item="${id}"]`)
const zone = (id: string) => $(`[data-ml-zone="${id}"]:not([data-ml-item])`)
const row = (id: string) => $(`[data-mcm-id="${id}"]`)
const ids = (id: string) => [...zone(id).querySelectorAll<HTMLElement>('[data-ml-item]')].filter((e) => !e.closest('[class*="leave-active"]')).map((e) => e.dataset.mlItem)
const entries = (id: string) => layout.view().zones.find((z) => z.id === id)!.entries.map((e) => (e.type === 'item' ? e.item.id : e.type))
const places = () => document.querySelectorAll('.mla-place:not(.mla-leave-active)')
const ghost = () => $('.mla-ghost')

const event = (type: string, x: number, y: number, pointerType = 'mouse') =>
  new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, isPrimary: true })
async function down(el: Element, x: number, y: number, pointerType = 'mouse') {
  el.dispatchEvent(event('pointerdown', x, y, pointerType))
  await settle()
}
async function move(x: number, y: number, over: Element | null, pointerType = 'mouse') {
  under = over
  window.dispatchEvent(event('pointermove', x, y, pointerType))
  await settle()
}
async function up(x: number, y: number, over: Element | null, pointerType = 'mouse') {
  under = over
  window.dispatchEvent(event('pointerup', x, y, pointerType))
  await settle()
}
/** Press, move past the threshold, move to (x, y) over `over`. */
async function carry(el: Element, x: number, y: number, over: () => Element | null) {
  await down(el, 5, 5)
  await move(40, 40, null)
  await move(x, y, over())
}

describe('sources and targets', () => {
  it('nothing is marked without arranging', async () => {
    await draw({})
    expect($('[data-mla-source]')).toBeNull()
    expect($('[data-mla-target]')).toBeNull()
    expect(arrangeOf(layout)).toBeUndefined()
  })
  it('marks every tile as a source and the accepting zones as targets', async () => {
    await draw()
    expect([...document.querySelectorAll<HTMLElement>('[data-mla-source]')].map((e) => e.dataset.mlaItem).sort()).toEqual(['a', 'b', 'r'])
    expect(zone('bottom').hasAttribute('data-mla-target')).toBe(true)
    expect(zone('left').hasAttribute('data-mla-target')).toBe(true)
    expect(zone('right').hasAttribute('data-mla-target')).toBe(false)
  })
  it('`sources` leaves some out; menu rows of items that cannot be placed are never sources', async () => {
    await draw({ arrange: { sources: (item: { id: string }) => item.id !== 'b' } })
    expect(tile('b').hasAttribute('data-mla-source')).toBe(false)
    await draw({}, MContextMenu)
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    expect(row('c').hasAttribute('data-mla-source')).toBe(true)
    expect(row('head')?.hasAttribute('data-mla-source') ?? false).toBe(false)
  })
})

describe('the drag', () => {
  it('only the zones that can take it react; an empty one shows a dashed band', async () => {
    await draw()
    await draw({}, MContextMenu)
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    expect(zone('left').classList.contains('is-hidden')).toBe(true)
    await carry(row('c'), 300, 300, () => null)
    expect(zone('left').classList.contains('is-hidden')).toBe(false)
    expect(zone('left').querySelector('.mla-place')).not.toBeNull()
    expect(zone('bottom').classList.contains('is-mla-taking')).toBe(true)
    expect(zone('right').classList.contains('is-mla-taking')).toBe(false)
    expect($('.mcm-root').hasAttribute('data-mla-dragging')).toBe(true)
    expect(ghost().querySelector('svg')).not.toBeNull()
    expect(ghost().classList.contains('is-out')).toBe(false)   // from no zone: nothing to remove
    await up(300, 300, null)
    expect(zone('left').classList.contains('is-hidden')).toBe(true)
    expect($('.mcm-root')).not.toBeNull()                       // nothing happened: the menu stays
    expect(layout.zoneOf('c')).toBeNull()
  })
  it('an item a zone refuses does not light it', async () => {
    await draw()
    await carry(tile('b'), 300, 300, () => null)
    expect(zone('left').classList.contains('is-mla-taking')).toBe(false)
    await up(300, 300, null)
  })
  it('opens the place at the pointed index and drops a menu item there (add)', async () => {
    const w = await draw()
    await draw({}, MContextMenu)
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    await carry(row('c'), 120, 720, () => zone('bottom'))
    const dock = zone('bottom').querySelector('.ml-dock__row')!
    // an accepting zone wraps each entry in its piece of glass
    expect([...dock.children].map((e) => (e.querySelector('.mla-place') ? '·' : e.querySelector<HTMLElement>('[data-ml-item]')?.dataset.mlItem))).toEqual(['a', '·', 'b'])
    expect($('.mla-place.is-over')).not.toBeNull()
    await up(120, 720, zone('bottom'))
    expect(entries('bottom')).toEqual(['a', 'c', 'b'])
    expect(ids('bottom')).toEqual(['a', 'c', 'b'])
    expect(places()).toHaveLength(0)
    expect((w.emitted() as Record<string, unknown[][]>).arranged).toEqual([[{ item: 'c', from: null, to: 'bottom', index: 1 }]])
    expect(layout.menu.view()).toBeNull()
  })
  it('counts the index without the item itself, in both directions (move)', async () => {
    layout.addItem('c', 'bottom')
    rects.c = [200, 700, 100, 50]
    await draw()
    await carry(tile('a'), 260, 720, () => zone('bottom'))   // after c's middle
    await up(260, 720, zone('bottom'))
    expect(entries('bottom')).toEqual(['b', 'c', 'a'])
    Object.assign(rects, { b: [0, 700, 100, 50], c: [100, 700, 100, 50], a: [200, 700, 100, 50] })
    await carry(tile('a'), 20, 720, () => zone('bottom'))
    await up(20, 720, zone('bottom'))
    expect(entries('bottom')).toEqual(['a', 'b', 'c'])
  })
  it('does not click the tile it moved, and still runs one that is only clicked', async () => {
    const run = vi.fn()
    layout.on('a:tap', run)
    await draw()
    await down(tile('a'), 5, 5)
    tile('a').dispatchEvent(event('pointerup', 5, 5))
    await settle()
    expect(run).toHaveBeenCalledTimes(1)
    await carry(tile('a'), 260, 720, () => zone('bottom'))
    await up(260, 720, zone('bottom'))
    expect(run).toHaveBeenCalledTimes(1)
    // the tile's own press engine was let go: the next click runs it again
    await down(tile('a'), 5, 5)
    tile('a').dispatchEvent(event('pointerup', 5, 5))
    await settle()
    expect(run).toHaveBeenCalledTimes(2)
  })
  it('removes a tile taken out of an accepting zone, with the badge while it is out', async () => {
    await draw()
    await carry(tile('a'), 500, 300, () => null)
    expect(ghost().classList.contains('is-out')).toBe(true)
    expect(ids('bottom')).toEqual(['b'])
    await up(500, 300, null)
    expect(layout.zoneOf('a')).toBeNull()
  })
  it('leaves a tile of a zone that does not accept where it is', async () => {
    await draw()
    await carry(tile('r'), 500, 300, () => null)
    expect(ghost().classList.contains('is-out')).toBe(false)
    expect(ids('right')).toEqual(['r'])
    await up(500, 300, null)
    expect(layout.zoneOf('r')).toBe('right')
  })
  it('Escape puts everything back', async () => {
    await draw()
    await carry(tile('a'), 500, 300, () => null)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    expect(ids('bottom')).toEqual(['a', 'b'])
    expect(layout.zoneOf('a')).toBe('bottom')
    expect(places()).toHaveLength(0)
    await up(500, 300, null)
    expect(layout.zoneOf('a')).toBe('bottom')
  })
  it('`place` returning false: Mastok changes nothing, and says nothing', async () => {
    const seen: unknown[] = []
    const w = await draw({ arrange: { place: (m: unknown) => { seen.push(m); return false } } })
    await carry(tile('a'), 500, 300, () => null)
    await up(500, 300, null)
    expect(seen).toEqual([{ item: 'a', from: 'bottom', to: null, index: -1 }])
    expect(layout.zoneOf('a')).toBe('bottom')
    await carry(tile('a'), 260, 720, () => zone('bottom'))
    await up(260, 720, zone('bottom'))
    expect(seen[1]).toEqual({ item: 'a', from: 'bottom', to: 'bottom', index: 1 })
    expect(entries('bottom')).toEqual(['a', 'b'])
    expect((w.emitted() as Record<string, unknown>).arranged).toBeUndefined()
  })
  it('a finger held and released keeps the item\'s hold and arranges nothing; held and moved, it drags', async () => {
    const hold = vi.fn()
    layout.on('a:hold', hold)
    await draw()
    await down(tile('a'), 5, 5, 'touch')
    await new Promise((r) => setTimeout(r, 450))
    await settle()
    expect(ghost()).not.toBeNull()
    expect(ids('bottom')).toEqual(['a', 'b'])
    under = zone('bottom')
    tile('a').dispatchEvent(event('pointerup', 5, 5, 'touch'))
    await settle()
    expect(hold).toHaveBeenCalledTimes(1)
    expect(entries('bottom')).toEqual(['a', 'b'])
    await down(tile('a'), 5, 5, 'touch')
    await new Promise((r) => setTimeout(r, 450))
    await move(260, 720, zone('bottom'), 'touch')
    await up(260, 720, zone('bottom'), 'touch')
    expect(entries('bottom')).toEqual(['b', 'a'])
    expect(hold).toHaveBeenCalledTimes(1)
  })
  it('turned off, the marks go', async () => {
    const w = await draw()
    await w.setProps({ arrange: false } as never)
    await settle()
    expect($('[data-mla-source]')).toBeNull()
  })
  it('useLayoutArrange serves an app that does not use the prop', async () => {
    const arranged = vi.fn()
    const arrange = useLayoutArrange(layout, { arranged })
    const w = await draw({})
    expect(tile('a').hasAttribute('data-mla-source')).toBe(true)
    arrange.apply({ item: 'c', from: null, to: 'left', index: 0 })
    expect(arranged).toHaveBeenCalledWith({ item: 'c', from: null, to: 'left', index: 0 })
    expect((w.emitted() as Record<string, unknown[]>).arranged).toHaveLength(1)
    arrange.stop()
    expect(arrangeOf(layout)).toBeUndefined()
  })
})

describe('the drop index', () => {
  const item = (id: string) => ({ type: 'item', item: { id } }) as never
  it('leaves a separator on the side of the half pointed at', () => {
    const target = document.createElement('div')
    for (const id of ['a', 'b']) target.insertAdjacentHTML('beforeend', `<i data-ml-item="${id}"></i>`)
    rects.b = [140, 700, 100, 50]
    const list = [item('a'), { type: 'separator' } as never, item('b')]
    expect(slotAt(target, 'dock', list, 80, 720)).toBe(1)
    expect(slotAt(target, 'dock', list, 130, 720)).toBe(2)
    expect(slotAt(target, 'dock', list, 300, 720)).toBe(3)
  })
  it('takes the item out of a group, and the group with its last one', () => {
    expect(without([{ type: 'group', items: [{ id: 'a' }] } as never, item('b')], 'a')).toHaveLength(1)
  })
})

describe('the pin of a menu row', () => {
  async function menu(props: Record<string, unknown> = { pin: true }, slots = {}) {
    await draw({ arrange: false })
    await draw(props, MContextMenu, { slots, global: { plugins: [createMastok({ locale: 'en' })] } })
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
  }
  const pin = (id: string) => row(id).querySelector<HTMLButtonElement>('.ml-pin')

  it('pins into the first zone that takes the item, keeps the menu open and does not run the row; then unpins', async () => {
    const run = vi.spyOn(layout.menu, 'activate')
    await menu()
    expect(pin('c')!.getAttribute('aria-pressed')).toBe('false')
    expect(pin('c')!.getAttribute('aria-label')).toBe('Pin Gamma')
    expect(pin('r')).toBeNull()       // held by a zone that does not accept
    pin('c')!.click()
    await settle()
    expect(layout.zoneOf('c')).toBe('bottom')
    expect(layout.menu.view()).not.toBeNull()
    expect(run).not.toHaveBeenCalled()
    expect(pin('c')!.getAttribute('aria-pressed')).toBe('true')
    expect(pin('c')!.hasAttribute('data-keep')).toBe(true)
    pin('c')!.click()
    await settle()
    expect(layout.zoneOf('c')).toBeNull()
  })
  it('takes a zone id, or a function; no zone, no button', async () => {
    await menu({ pin: 'left' })
    expect(pin('e')).not.toBeNull()
    pin('e')!.click()
    expect(layout.zoneOf('e')).toBe('left')
    wrappers.pop()!.unmount()
    await draw({ pin: (i: { id: string }) => (i.id === 'c' ? null : 'left') }, MContextMenu)
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    expect(pin('c')).toBeNull()
    expect(pin('a')).not.toBeNull()
  })
  it('Shift+Enter presses the pin of the focused row', async () => {
    const run = vi.spyOn(layout.menu, 'activate')
    await menu()
    layout.menu.key('ArrowDown')
    await settle()
    expect(layout.menu.view()!.focus).toBe('c')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }))
    await settle()
    expect(layout.zoneOf('c')).toBe('bottom')
    expect(run).not.toHaveBeenCalled()
    expect(layout.menu.view()).not.toBeNull()
  })
  it('sits beside the app\'s row-end content, and goes through `place`', async () => {
    const place = vi.fn(() => false)
    await draw({ arrange: { place } })
    await draw({ pin: true }, MContextMenu, { slots: { 'row-end': () => h('b', 'x') } })
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    expect(row('c').querySelector('.mcm-row__end b')).not.toBeNull()
    pin('c')!.click()
    expect(place).toHaveBeenCalledWith({ item: 'c', from: null, to: 'bottom', index: 2 })
    expect(layout.zoneOf('c')).toBeNull()
  })
  it('a row that is only clicked is still activated', async () => {
    await draw()
    await draw({}, MContextMenu)
    layout.menu.open({ at: { x: 10, y: 10 } })
    await settle()
    const run = vi.spyOn(layout.menu, 'activate')
    await down(row('c'), 5, 5)
    row('c').dispatchEvent(event('pointerup', 5, 5))
    row('c').click()
    await settle()
    expect(run).toHaveBeenCalledWith('c')
  })
  it('no pin without the prop', async () => {
    await menu({})
    expect($('.ml-pin')).toBeNull()
    expect($('.mcm-row__end')).toBeNull()
  })
})

describe('MLayoutArrangements', () => {
  const make = () => createArrangements(layout, {
    initial: { v: 1, list: [], current: null, draft: null },
  })
  const tabs = () => [...document.querySelectorAll<HTMLElement>('.mla__tab')]
  const names = () => [...document.querySelectorAll<HTMLElement>('.mla__slot:not(.mla-row-leave-active) .mla__choose .mla__name')].map((e) => e.textContent)
  const open = async () => { $<HTMLButtonElement>('.mla__open').click(); await settle() }
  const save = async (name: string) => {
    const field = $<HTMLInputElement>('.mla__new')
    field.value = name
    field.dispatchEvent(new Event('input'))
    $('.mla__save').dispatchEvent(new Event('submit', { cancelable: true }))
    await settle()
  }
  async function show(arrangements: ReturnType<typeof make>, props: Record<string, unknown> = {}, locale: 'en' | 'fr' = 'en') {
    return draw({ arrangements, ...props }, MLayoutArrangements, { global: { plugins: [createMastok({ locale })] } })
  }

  it('saves, marks the active one, dots it once changed, chooses another and comes back', async () => {
    const arrangements = make()
    await show(arrangements)
    expect(tabs()).toHaveLength(0)
    await open()
    await save('Modelling')
    layout.addItem('c', 'left')
    await settle()
    await save('')
    expect(tabs().map((b) => b.textContent)).toEqual(['Modelling', 'Arrangement 2'])
    expect(tabs().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    layout.removeItem('b')
    await settle()
    expect(tabs()[1]!.querySelector('.mla__dot.is-on')).not.toBeNull()
    expect(tabs()[1]!.getAttribute('aria-label')).toBe('Arrangement 2 (changed)')
    tabs()[0]!.click()
    await settle()
    expect(layout.zoneOf('c')).toBeNull()
    expect(layout.zoneOf('b')).toBe('bottom')
    expect($('.mla__panel')).toBeNull()
    // the screen as it was is kept aside
    await open()
    expect($('.mla__choose--draft').textContent).toBe('Unsaved arrangement')
    $<HTMLButtonElement>('.mla__choose--draft').click()
    await settle()
    expect(layout.zoneOf('b')).toBeNull()
  })
  it('gives the last tab to an active arrangement further down; `tabs: 0` names it on the button', async () => {
    const arrangements = make()
    for (const n of ['1', '2', '3', '4']) arrangements.save(n)
    await show(arrangements, { tabs: 2 })
    expect(tabs().map((b) => b.textContent)).toEqual(['1', '4'])
    wrappers.pop()!.unmount()
    await show(arrangements, { tabs: 0 })
    expect(tabs()).toHaveLength(0)
    expect($('.mla__open').textContent).toBe('4')
  })
  it('renames in place (Escape gives up), updates, removes and undoes', async () => {
    const arrangements = make()
    arrangements.save('One')
    arrangements.save('Two')
    await show(arrangements)
    await open()
    $<HTMLButtonElement>('.mla__edit').click()
    await settle()
    let field = $<HTMLInputElement>('.mla__rename')
    field.value = 'Nope'
    field.dispatchEvent(new Event('input'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect(names()).toEqual(['One', 'Two'])
    expect($('.mla__panel')).not.toBeNull()
    $<HTMLButtonElement>('.mla__edit').click()
    await settle()
    field = $<HTMLInputElement>('.mla__rename')
    field.value = 'First'
    field.dispatchEvent(new Event('input'))
    field.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await settle()
    expect(names()).toEqual(['First', 'Two'])
    expect($('.mla__update')).toBeNull()
    layout.addItem('c', 'left')
    await settle()
    $<HTMLButtonElement>('.mla__update').click()
    await settle()
    expect(arrangements.state().active).toMatchObject({ name: 'Two', changed: false })
    $<HTMLButtonElement>('.mla__remove').click()
    await settle()
    expect(arrangements.state().list.map((a) => a.name)).toEqual(['Two'])
    expect($('.mla__row--removed').textContent).toContain('Removed “First”')
    $<HTMLButtonElement>('.mla__undo').click()
    await settle()
    expect(arrangements.state().list.map((a) => a.name)).toEqual(['First', 'Two'])
  })
  it('presets come first and can only be applied', async () => {
    const withPreset = structuredClone(spec) as Record<string, unknown>
    withPreset.arrangements = { full: { label: 'Full', zones: { left: ['c', 'd'] } } }
    layout.destroy()
    layout = createLayout(host, withPreset as never, { narrow: false })
    const arrangements = make()
    if (arrangements.state().list.length === 0) return expect.fail('the preset is not listed: check the preset format')
    await show(arrangements)
    await open()
    expect(names()[0]).toBe('Full')
    expect($('.mla__edit')).toBeNull()
    expect($('.mla__remove')).toBeNull()
  })
  it('speaks French, closes on Escape and on a press outside', async () => {
    await show(make(), {}, 'fr')
    expect($('.mla__open').getAttribute('aria-label')).toBe('Dispositions')
    await open()
    expect($('.mla__save button').textContent).toBe('Enregistrer')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect($('.mla__panel')).toBeNull()
    expect(document.activeElement).toBe($('.mla__open'))
    await open()
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await settle()
    expect($('.mla__panel')).toBeNull()
  })
})
