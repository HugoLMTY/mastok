import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createHome, type Home, type HomeDoc, type HomeRules } from 'gesture-os/home'
import { MGridView, MHome } from '../src/home'
import type { HomeTileChoice } from '../src/home'

let home: Home | null = null
let wrappers: VueWrapper[] = []
beforeEach(() => {
  home = null
  document.body.innerHTML = '<div id="host"></div>'
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  home?.destroy()
})

const settle = async () => {
  await flushPromises()
  await nextTick()
  await flushPromises()
}
const RULES: HomeRules = {
  limits: { columns: 4, rows: 6, sizeOf: (id: string) => (id === 'wide' ? { min: { w: 2, h: 1 }, max: { w: 3, h: 2 } } : undefined) },
  uniqueRef: true,
}
const DOC: HomeDoc = { v: 1, pages: [{ id: 'main', name: 'Main', kind: 'grid', tiles: [{ id: 'clock', type: 'widget', ref: 'clock', col: 0, row: 0, width: 1, height: 1 }] }] }
const choice = (ref: string, group?: string, extra: Partial<HomeTileChoice> = {}): HomeTileChoice => ({ type: 'widget', ref, name: `The ${ref}`, ...(group ? { group } : {}), ...extra })

function view(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  home = createHome({ rules: RULES, doc: DOC })
  home.on('commit', (e) => home!.setDoc(e.doc))
  const w = mount(MHome as any, {
    props: { home, editing: true, ...props },
    slots,
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: false, 'transition-group': false } },
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const openTray = async (w: VueWrapper<any>) => {
  await settle()
  await w.findAll('.mhm__edit-btn').find((b) => b.attributes('aria-expanded') !== undefined)!.trigger('click')
  await settle()
}
const tiles = () => home!.doc.pages[0]!.tiles.map((t) => t.ref)

describe('MHome: the list of what can be added', () => {
  it('without groups or a preview, is the flat list of pills', async () => {
    const w = view({ choices: [choice('clock'), choice('a'), choice('b')] })
    await openTray(w)
    const pills = w.findAll('button.mhm__choice')
    expect(pills.map((b) => b.text())).toEqual(['The a', 'The b'])   // the clock is already there
    expect(w.findAll('.mhm__group')).toHaveLength(1)
    expect(w.find('.mhm__group-title').exists()).toBe(false)
    expect(w.find('.mhm__choice--card').exists()).toBe(false)
    await pills[0]!.trigger('click')
    await settle()
    expect(tiles()).toEqual(['clock', 'a'])
  })

  it('lists the groups under their headings, in order of first appearance, the ungrouped first', async () => {
    const w = view({ choices: [choice('a', 'Home'), choice('b', 'Info'), choice('c'), choice('d', 'Home')] })
    await openTray(w)
    const groups = w.findAll('.mhm__group')
    expect(groups.map((g) => g.attributes('role'))).toEqual(['group', 'group', 'group'])
    expect(groups.map((g) => g.attributes('aria-label'))).toEqual([undefined, 'Home', 'Info'])
    expect(groups.map((g) => g.findAll('.mhm__choice').map((c) => c.text()))).toEqual([['The c'], ['The a', 'The d'], ['The b']])
    const title = groups[1]!.find('.mhm__group-title')
    expect(title.text()).toBe('Home')
    expect(title.attributes('aria-hidden')).toBe('true')
  })

  it('with a preview slot, draws cards, the pictures only once the list has opened', async () => {
    const seen: any[] = []
    const w = view(
      { choices: [choice('wide', undefined, { width: 4, height: 4 }), choice('a')] },
      { preview: (p: any) => { seen.push(p); return h('i', { class: 'pic' }, `${p.choice.ref} ${p.cols}x${p.rows}`) } },
    )
    await settle()
    expect(seen).toHaveLength(0)
    await openTray(w)
    const cards = w.findAll('.mhm__choice--card')
    expect(cards).toHaveLength(2)
    expect(w.findAll('.pic').map((p) => p.text())).toEqual(['wide 3x2', 'a 1x1'])   // the size asked, brought into the allowed ones
    expect(seen.at(-1)).toMatchObject({ cols: 1, rows: 1, width: expect.any(Number), height: expect.any(Number) })
    const pic = cards[0]!.find('.mhm__pic-in')
    expect(pic.attributes('inert')).toBeDefined()
    expect(cards[0]!.find('.mhm__pic').attributes('aria-hidden')).toBe('true')
    expect(cards[0]!.find('.mhm__choice-text').text()).toBe('The wide')
    const hit = cards[1]!.find('button.mhm__choice-hit')
    expect(hit.attributes('aria-label')).toBe('The a')
    expect(cards[1]!.findAll('button')).toHaveLength(1)
    await hit.trigger('click')
    await settle()
    expect(tiles()).toEqual(['clock', 'a'])
    expect(w.findAll('.mhm__choice--card')).toHaveLength(1)
  })

  it('the choice slot replaces the caption of a card', async () => {
    const w = view({ choices: [choice('a')] }, { preview: () => h('i'), choice: (p: any) => h('b', `own ${p.choice.ref}`) })
    await openTray(w)
    expect(w.find('.mhm__choice-text').text()).toBe('own a')
    expect(w.find('.mhm__choice-hit').attributes('aria-label')).toBe('The a')
  })

  it('follows a preview slot given later', async () => {
    const w = view({ choices: [choice('a')] })
    await openTray(w)
    expect(w.find('.mhm__choice--card').exists()).toBe(false)
    const Host = { props: ['on'], render(this: any) { return h(MHome as any, { home, editing: true, choices: [choice('a')] }, this.on ? { preview: () => h('i') } : {}) } }
    const hw = mount(Host as any, { props: { on: false }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(hw)
    await settle()
    expect(hw.find('.mhm__choice--card').exists()).toBe(false)
    await hw.setProps({ on: true })
    await settle()
    expect(hw.find('.mhm__choice--card').exists()).toBe(true)
  })
})

describe('the settings button of a tile', () => {
  const two: HomeDoc = { v: 1, pages: [{ id: 'main', name: 'Main', kind: 'grid', tiles: [
    { id: 'clock', type: 'widget', ref: 'clock', col: 0, row: 0, width: 1, height: 1 },
    { id: 'note', type: 'widget', ref: 'note', col: 1, row: 0, width: 2, height: 2 },
  ] }] }
  const options = (w: VueWrapper<any>) => w.findAll('.mhm-edit__options')

  it('is not there without tileOptions, nor when not editing', async () => {
    const w = view()
    await settle()
    home!.setDoc(two)
    await settle()
    expect(options(w)).toHaveLength(0)
    await w.setProps({ tileOptions: () => true })
    await settle()
    expect(options(w)).toHaveLength(2)
    await w.setProps({ editing: false })
    await settle()
    expect(options(w)).toHaveLength(0)
  })

  it('is on the tiles tileOptions accepts, labelled, and only emits', async () => {
    const w = view({ tileOptions: (tile: any, page: any) => page.id === 'main' && tile.ref === 'note', texts: { home: { optionsTile: 'Set {name}' } }, tileName: (t: any) => t.ref.toUpperCase() })
    await settle()
    home!.setDoc(two)
    await settle()
    const doc = home!.doc
    expect(options(w)).toHaveLength(1)
    const button = w.find('[data-mhm-tile="note"] .mhm-edit__options')
    expect(button.attributes('aria-label')).toBe('Set NOTE')
    expect(button.attributes('type')).toBe('button')
    await button.trigger('pointerdown', { button: 0, pointerId: 1, isPrimary: true })
    await button.trigger('pointerup', { pointerId: 1 })
    await button.trigger('click')
    await settle()
    const sent = w.emitted('tile-options')!
    expect(sent).toHaveLength(1)
    expect((sent[0]![0] as any).id).toBe('note')
    expect((sent[0]![1] as any).id).toBe('main')
    expect(home!.doc).toBe(doc)
    expect(w.emitted('update:editing')).toBeUndefined()
  })

  it('MGridView draws the button on the tiles editOptions accepts, with the slot options-icon', async () => {
    const w = mount(MGridView as any, {
      props: { tiles: two.pages[0]!.tiles, limits: { columns: 4, rows: 6 }, edit: true, editOptions: (t: any) => t.id === 'clock', editLabel: (part: string, t: any) => `${part} ${t.id}` },
      slots: { 'options-icon': () => h('em', 'o') },
    }) as VueWrapper<any>
    wrappers.push(w)
    const buttons = w.findAll('.mhm-edit__options')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]!.attributes('aria-label')).toBe('options clock')
    expect(buttons[0]!.find('em').exists()).toBe(true)
    await buttons[0]!.trigger('click')
    expect((w.emitted('options')![0]![0] as any).id).toBe('clock')
    expect(w.emitted('remove')).toBeUndefined()
  })
})
