/*
 * Separators and spacers: the places a mark is offered, its moves through `apply` and the drag, its keys, `MLayoutMark`,
 * the row of MLayoutArrangements and the capsules of a zone that accepts items. As in marrange.test.ts, happy-dom lays
 * nothing out: the tiles get rects from the test.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createArrangements, createLayout, type EntryView, type Layout } from 'gesture-os/layout'
import { arrangeOf, MLayout, MLayoutArrangements, MLayoutMark, MLAYOUT_DEFAULT_TEXTS, MLAYOUT_TEXTS_EN, useLayoutArrange, type LayoutMove } from '../src/layout'
import { markIndex, markSlotOk, newMarkMove, withoutMark } from '../src/layout/arrange'
import { capClasses, entryKeys } from '../src/layout/shared'

const spec = {
  version: 1,
  narrow: 640,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['a', 'b', '~', 'c'] },
    left: { kind: 'rail', side: 'left', accepts: ['action'], items: ['d', '|', 'e', '~', 'f'] },
    right: { kind: 'rail', side: 'right', items: ['r', '|', 's', '~', 't'] },
  },
  items: Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'r', 's', 't'].map((id) => [id, { type: 'action', icon: id, label: id.toUpperCase() }])),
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
  Object.assign(rects, { a: [0, 700, 100, 50], b: [100, 700, 100, 50], c: [220, 700, 100, 50], d: [0, 0, 50, 50], e: [0, 51, 50, 50], f: [0, 125, 50, 50] })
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
  vi.restoreAllMocks()
})

async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await nextTick()
}
async function draw(props: Record<string, unknown> = { arrange: true }, component: unknown = MLayout) {
  const w = mount(component as never, { props: { layout, icons, ...props } as never, attachTo: host }) as VueWrapper<never>
  wrappers.push(w)
  await settle()
  return w
}
const $ = <T extends Element = HTMLElement>(q: string): T => document.querySelector<HTMLElement>(q) as unknown as T
const zone = (id: string) => $(`[data-ml-zone="${id}"]:not([data-ml-item])`)
const entries = (id: string) => layout.view().zones.find((z) => z.id === id)!.entries.map((e) => (e.type === 'item' ? e.item.id : e.type === 'separator' ? '|' : e.type === 'spacer' ? '~' : 'g'))
const mark = (id: string, type: 'separator' | 'spacer') => zone(id).querySelector<HTMLElement>(`[data-mla-mark="${type}"]`)!
const places = () => document.querySelectorAll('.mla-place:not(.mla-leave-active)')

const event = (type: string, x: number, y: number) =>
  new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, isPrimary: true })
async function carry(el: Element, x: number, y: number, over: () => Element | null) {
  el.dispatchEvent(event('pointerdown', 5, 5))
  await settle()
  under = null
  window.dispatchEvent(event('pointermove', 40, 40))
  await settle()
  under = over()
  window.dispatchEvent(event('pointermove', x, y))
  await settle()
}
async function up(x: number, y: number, over: Element | null) {
  under = over
  window.dispatchEvent(event('pointerup', x, y))
  await settle()
}

const it_ = (id: string, at: number): EntryView => ({ type: 'item', item: { id } as never, at })

describe('where a mark may stand', () => {
  const list: EntryView[] = [it_('a', 0), it_('b', 1), { type: 'spacer', at: 2 }, it_('c', 3)]
  const ok = (m: 'separator' | 'spacer') => [0, 1, 2, 3, 4].filter((s) => markSlotOk(list, s, m))
  it('a separator only between two tiles, a spacer anywhere not beside a mark', () => {
    expect(ok('separator')).toEqual([1])
    expect(ok('spacer')).toEqual([0, 1, 4])
  })
  it('no mark in a zone without a tile', () => {
    expect(markSlotOk([], 0, 'spacer')).toBe(false)
    expect(markSlotOk([], 0, 'separator')).toBe(false)
  })
  it('counts the index in the list, with the moved mark taken out', () => {
    const hidden: EntryView[] = [it_('a', 0), it_('b', 3), it_('c', 4)]
    expect(markIndex(hidden, 1)).toBe(1)
    expect(markIndex(hidden, 0)).toBe(0)
    expect(markIndex(hidden, 3)).toBe(5)
    expect(markIndex(withoutMark(list, 2), 3, 2)).toBe(3)
    expect(markIndex(withoutMark(list, 2), 1, 2)).toBe(1)
  })
})

describe('keys and capsules', () => {
  it('names a mark after what follows it, so an insertion before does not renew it', () => {
    const one: EntryView[] = [it_('a', 0), { type: 'separator', at: 1 }, it_('b', 2)]
    const two: EntryView[] = [it_('x', 0), { type: 'spacer', at: 1 }, it_('a', 2), { type: 'separator', at: 3 }, it_('b', 4)]
    expect(entryKeys(one)).toEqual(['a', 'separator>b', 'b'])
    expect(entryKeys(two)).toEqual(['x', 'spacer>a', 'a', 'separator>b', 'b'])
    expect(new Set(entryKeys([it_('a', 0), { type: 'spacer', at: 1 }])).size).toBe(2)
  })
  it('rounds the two ends of each run between breaks', () => {
    const rows = [{ entry: it_('a', 0) }, { entry: it_('b', 1) }, { entry: { type: 'spacer' } as EntryView }, { entry: it_('c', 3) }]
    expect(rows.map((_, i) => capClasses(rows, i))).toEqual([
      { 'ml-cap': true, 'is-first': true, 'is-last': false },
      { 'ml-cap': true, 'is-first': false, 'is-last': true },
      null,
      { 'ml-cap': true, 'is-first': true, 'is-last': true },
    ])
  })
})

describe('what is drawn', () => {
  it('capsules in a zone that accepts items, tiles of their own glass in another, a break in both', async () => {
    await draw({})
    const left = zone('left')
    expect(left.classList.contains('ml-rail--caps')).toBe(true)
    expect(left.querySelectorAll('.ml-cap.is-first')).toHaveLength(2)
    expect(left.querySelectorAll('.ml-cap.is-last')).toHaveLength(2)
    expect(left.querySelectorAll('.ml-cap__line')).toHaveLength(1)
    expect(left.querySelectorAll('.ml-rail__break')).toHaveLength(1)
    expect(left.querySelectorAll('.ml-item--glass')).toHaveLength(0)
    const right = zone('right')
    expect(right.querySelectorAll('.ml-cap')).toHaveLength(0)
    expect(right.querySelectorAll('.ml-item--glass')).toHaveLength(3)
    expect(right.querySelectorAll('.ml-rail__break')).toHaveLength(1)
    const bottom = zone('bottom')
    expect(bottom.classList.contains('ml-glass')).toBe(false)
    expect(bottom.querySelectorAll('.ml-dock__break')).toHaveLength(1)
    expect(bottom.querySelectorAll('.ml-cap.is-first')).toHaveLength(2)
    // no handle while nothing is arranged
    expect(document.querySelectorAll('.mla-mark')).toHaveLength(0)
  })
  it('a launcher draws a spacer as a wider gap', async () => {
    layout.destroy()
    layout = createLayout(host, { version: 1, zones: { z: { kind: 'launcher', items: ['a', '~', 'b'] } }, items: spec.items } as never, { narrow: false })
    await draw({})
    expect(document.querySelectorAll('.ml-launcher__break')).toHaveLength(1)
    expect(document.querySelectorAll('[data-ml-item]')).toHaveLength(2)
  })
})

describe('arranging marks', () => {
  it('gives a handle to each mark of an accepting zone, with a name, and Delete takes it out', async () => {
    const arranged = vi.fn()
    const w = await draw({ arrange: { arranged } })
    const sep = mark('left', 'separator')
    expect(sep.getAttribute('aria-label')).toBe('Séparateur')
    expect(mark('left', 'spacer').getAttribute('aria-label')).toBe('Espace')
    expect(zone('right').querySelectorAll('.mla-mark')).toHaveLength(0)
    sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    await settle()
    expect(entries('left')).toEqual(['d', 'e', '~', 'f'])
    expect(arranged).toHaveBeenCalledWith({ mark: 'separator', at: 1, from: 'left', to: null, index: -1 })
    w.unmount()
  })
  it('drags a mark inside its zone and to another one', async () => {
    const moves: LayoutMove[] = []
    await draw({ arrange: { arranged: (m: LayoutMove) => moves.push(m) } })
    // between a and b of the dock
    await carry(mark('left', 'separator'), 100, 720, () => zone('bottom'))
    expect(places()).toHaveLength(1)
    expect($('.mla-place--mark-separator')).not.toBeNull()
    await up(100, 720, zone('bottom'))
    expect(entries('bottom')).toEqual(['a', '|', 'b', '~', 'c'])
    expect(entries('left')).toEqual(['d', 'e', '~', 'f'])
    expect(moves).toEqual([{ mark: 'separator', at: 1, from: 'left', to: 'bottom', index: 1 }])
    // the spacer of the rail, up between d and e
    await carry(mark('left', 'spacer'), 20, 40, () => zone('left'))
    await up(20, 40, zone('left'))
    expect(entries('left')).toEqual(['d', '~', 'e', 'f'])
  })
  it('offers no place that would be refused or hidden, and puts the mark back', async () => {
    await draw()
    // before the first tile: a separator would not show there
    await carry(mark('left', 'separator'), 20, 2, () => zone('left'))
    expect(places()).toHaveLength(0)
    expect($('.mla-ghost').classList.contains('is-out')).toBe(false)
    await up(20, 2, zone('left'))
    expect(entries('left')).toEqual(['d', '|', 'e', '~', 'f'])
    // beside the spacer of the dock
    await carry(mark('left', 'spacer'), 210, 720, () => zone('bottom'))
    expect(places()).toHaveLength(0)
    await up(210, 720, zone('bottom'))
    expect(entries('left')).toEqual(['d', '|', 'e', '~', 'f'])
  })
  it('takes a mark out when it is dropped outside every zone', async () => {
    await draw()
    await carry(mark('left', 'spacer'), 500, 400, () => null)
    expect($('.mla-ghost').classList.contains('is-out')).toBe(true)
    await up(500, 400, null)
    expect(entries('left')).toEqual(['d', '|', 'e', 'f'])
  })
  it('`marks: false`: no handle, and `apply` refuses', async () => {
    await draw({ arrange: { marks: false } })
    expect(document.querySelectorAll('.mla-mark')).toHaveLength(0)
    const arrange = arrangeOf(layout)!
    expect(arrange.apply({ mark: 'spacer', from: null, to: 'bottom', index: 1 })).toBe(false)
  })
  it('`place` returning false keeps the layout', async () => {
    const place = vi.fn(() => false)
    useLayoutArrange(layout, { place })
    expect(arrangeOf(layout)!.apply({ mark: 'separator', from: null, to: 'bottom', index: 1 })).toBe(false)
    expect(entries('bottom')).toEqual(['a', 'b', '~', 'c'])
    expect(place).toHaveBeenCalledWith({ mark: 'separator', from: null, to: 'bottom', index: 1 })
  })
})

describe('MLayoutMark', () => {
  it('picks the last place between two tiles, of the zone arranged last', () => {
    useLayoutArrange(layout)
    expect(newMarkMove(layout, 'separator')).toEqual({ mark: 'separator', from: null, to: 'bottom', index: 1 })
    expect(newMarkMove(layout, 'spacer')).toEqual({ mark: 'spacer', from: null, to: 'bottom', index: 1 })
    // every pair of tiles of the rail already has a mark
    expect(newMarkMove(layout, 'separator', 'left')).toBeNull()
    expect(newMarkMove(layout, 'spacer', 'right')).toBeNull()
    arrangeOf(layout)!.apply({ mark: 'separator', from: 'left', at: 1, to: null, index: -1 })
    expect(newMarkMove(layout, 'separator')!.to).toBe('left')
  })
  it('adds on a press, and is disabled when there is no place', async () => {
    useLayoutArrange(layout)
    const w = await draw({ mark: 'spacer' }, MLayoutMark)
    const button = w.element as HTMLButtonElement
    expect(button.getAttribute('aria-label')).toBe('Ajouter un espace')
    expect(button.disabled).toBe(false)
    button.click()
    await settle()
    expect(entries('bottom')).toEqual(['a', '~', 'b', '~', 'c'])
    button.click()
    button.click()
    await settle()
    expect(entries('left')).toContain('~')
    for (const id of ['a', 'b', 'c']) layout.removeItem(id, 'bottom')
    for (const id of ['d', 'e', 'f']) layout.removeItem(id, 'left')
    await settle()
    expect(button.disabled).toBe(true)
  })
  it('is in the panel of MLayoutArrangements while the layout is arranged', async () => {
    const arrangements = createArrangements(layout)
    const w = await draw({ arrangements }, MLayoutArrangements)
    ;;((w.element as HTMLElement).querySelector('.mla__open') as HTMLButtonElement).click()
    await settle()
    expect($('.mla__marks')).toBeNull()
    useLayoutArrange(layout)
    await settle()
    expect([...document.querySelectorAll('.mla__marks .ml-mark')].map((e) => e.textContent!.trim())).toEqual(['Séparateur', 'Espace'])
    await w.setProps({ marks: false } as never)
    expect($('.mla__marks')).toBeNull()
  })
  it('speaks both languages', () => {
    expect([MLAYOUT_DEFAULT_TEXTS.markSeparator, MLAYOUT_DEFAULT_TEXTS.markSpacer, MLAYOUT_DEFAULT_TEXTS.addSeparator, MLAYOUT_DEFAULT_TEXTS.addSpacer, MLAYOUT_DEFAULT_TEXTS.markRemove])
      .toEqual(['Séparateur', 'Espace', 'Ajouter un séparateur', 'Ajouter un espace', 'Retirer'])
    expect([MLAYOUT_TEXTS_EN.markSeparator, MLAYOUT_TEXTS_EN.markSpacer]).toEqual(['Separator', 'Space'])
  })
})
