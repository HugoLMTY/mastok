import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { MPresence, MPresencePings, type CursorMap, type ParticipantLike, type PingLike, type PingPointLike, type PingsLike, type PresenceLike } from '../src/presence'
import * as entry from '../src/presence'
import { MNotes } from '../src/notes'
import { fakeNotes } from './notes-fake'

const P = (id: string, extra: Partial<ParticipantLike> = {}): ParticipantLike => ({
  id, name: `Nom ${id}`, color: '#3366cc', role: 'full', owner: false, self: false, cursor: null, following: null, kind: 'own', ...extra,
})

function fakePresence(list: ParticipantLike[]) {
  const presence = {
    get self() { return list.find((p) => p.self)! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor: vi.fn(), follow: vi.fn(), setRole: vi.fn(),
    on: () => () => {},
  } as unknown as PresenceLike
  return presence
}

function fakePings(initial: PingLike[] = []) {
  let items = [...initial]
  const subs = { ping: new Set<(e: { ping: PingLike }) => void>(), gone: new Set<(e: { ping: PingLike }) => void>() }
  const pings = {
    ping: vi.fn((_at?: PingPointLike) => null as PingLike | null),
    list: () => items,
    on(type: 'ping' | 'gone', fn: (e: { ping: PingLike }) => void) { subs[type].add(fn); return () => { subs[type].delete(fn) } },
  } as unknown as PingsLike & { ping: ReturnType<typeof vi.fn> }
  return {
    pings, subs,
    add(p: PingLike) { items = [...items, p]; subs.ping.forEach((f) => f({ ping: p })) },
    remove(id: string) { const p = items.find((x) => x.id === id)!; items = items.filter((x) => x.id !== id); subs.gone.forEach((f) => f({ ping: p })) },
  }
}

const NOW = Date.now()
const pg = (id: string, from: string, x = 0.5, y = 0.5, extra: Partial<PingLike> = {}): PingLike => ({ id, from, at: { x, y }, time: NOW, until: NOW + 5000, ...extra })

let wrappers: VueWrapper[] = []
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 800 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  delete (HTMLElement.prototype as any).clientWidth
  delete (HTMLElement.prototype as any).clientHeight
})

const team = () => [P('me', { self: true, kind: 'self', color: '#16a34a', cursor: { x: 0.2, y: 0.2 } }), P('ada', { name: 'Ada', color: '#d4143c' }), P('bob', { name: 'Bob', color: '#0d9488' })]

function setup(list = team(), items: PingLike[] = [], props: Record<string, unknown> = {}) {
  const presence = fakePresence(list)
  const f = fakePings(items)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const w = mount(MPresencePings, { props: { presence, pings: f.pings, ...props }, attachTo: host }) as VueWrapper<any>
  wrappers.push(w)
  return { presence, f, w, list }
}
const marks = (w: VueWrapper<any>) => w.findAll('.mp-ping')
const chips = (w: VueWrapper<any>) => w.findAll('.mp-ping-chip')
const key = (k: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(e)
  return e
}
const mouse = (type: string, init: { button?: number; x?: number; y?: number }, target: EventTarget) => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: init.button ?? 0, clientX: init.x ?? 0, clientY: init.y ?? 0 })
  target.dispatchEvent(e)
  return e
}

describe('MPresencePings drawing', () => {
  it('is exported by the entry', () => {
    expect(entry.MPresencePings).toBe(MPresencePings)
  })

  it('draws a mark in the author colour with the label, positioned at the point', async () => {
    const { w } = setup(team(), [pg('1', 'ada', 0.25, 0.5)])
    await flush()
    expect(marks(w)).toHaveLength(1)
    const m = marks(w)[0]!
    expect(m.attributes('style')).toContain('--mp-color: #d4143c')
    expect(m.find('.mp-ping__tag').text()).toBe('Ada')
    expect(m.attributes('aria-label')).toBe('Centrer la vue sur le point de Ada')
    expect(m.attributes('type')).toBe('button')
    expect((m.element as HTMLElement).style.transform).toBe('translate3d(200px, 200px, 0)')
    expect(chips(w)).toHaveLength(0)
  })

  it('sets the fade-out delay once per mark: a later re-render does not bring the fade earlier', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    try {
      const { w, f } = setup(team(), [pg('1', 'ada', 0.25, 0.5, { until: NOW + 8000 })])
      await flush()
      const first = marks(w)[0]!.element as HTMLElement
      expect(first.style.getPropertyValue('--mp-out-delay')).toBe('7400ms')
      vi.setSystemTime(NOW + 3000)
      f.add(pg('2', 'bob', 0.75, 0.5, { until: NOW + 3000 + 8000 }))
      await flush()
      expect(marks(w)).toHaveLength(2)
      expect((marks(w)[0]!.element as HTMLElement).style.getPropertyValue('--mp-out-delay')).toBe('7400ms')
      expect((marks(w)[1]!.element as HTMLElement).style.getPropertyValue('--mp-out-delay')).toBe('7400ms')
    } finally {
      vi.useRealTimers()
    }
  })

  it('draws my own pings and skips an unknown author', async () => {
    const { w } = setup(team(), [pg('1', 'me'), pg('2', 'ghost')])
    await flush()
    expect(marks(w)).toHaveLength(1)
    expect(marks(w)[0]!.attributes('data-ping')).toBe('1')
  })

  it('puts an off-screen ping in the tray, whether map says null or a point outside', async () => {
    const map: CursorMap = (c) => (c.x < 0.3 ? null : c.x > 0.9 ? { x: 5000, y: 10 } : { x: 100, y: 100 })
    const { w } = setup(team(), [pg('a', 'ada', 0.1), pg('b', 'bob', 0.95), pg('c', 'ada', 0.5)], { map })
    await flush()
    expect(marks(w).map((m) => m.attributes('data-ping'))).toEqual(['c'])
    expect(chips(w).map((c) => c.attributes('data-ping-chip'))).toEqual(['a', 'b'])
    expect(chips(w)[0]!.text()).toBe('Point de Ada')
    expect(chips(w)[0]!.attributes('aria-label')).toBe('Centrer la vue sur le point de Ada')
  })

  it('shows at most the 3 newest chips', async () => {
    const map: CursorMap = () => null
    const { w } = setup(team(), [1, 2, 3, 4, 5].map((n) => pg(String(n), 'ada')), { map })
    await flush()
    expect(chips(w).map((c) => c.attributes('data-ping-chip'))).toEqual(['3', '4', '5'])
  })

  it('filters by space', async () => {
    const { w } = setup(team(), [pg('1', 'ada', 0.5, 0.5, { at: { x: 0.5, y: 0.5, space: 'other' } }), pg('2', 'ada', 0.5, 0.5, { at: { x: 0.5, y: 0.5, space: 'a' } })], { space: 'a' })
    await flush()
    expect(marks(w).map((m) => m.attributes('data-ping'))).toEqual(['2'])
    expect(chips(w).map((c) => c.attributes('data-ping-chip'))).toEqual(['1'])
  })

  it('emits pick with the ping from a mark and from a chip', async () => {
    const map: CursorMap = (c) => (c.x < 0.3 ? null : { x: 100, y: 100 })
    const a = pg('a', 'ada', 0.1), b = pg('b', 'bob', 0.5)
    const { w } = setup(team(), [a, b], { map })
    await flush()
    await marks(w)[0]!.trigger('click')
    await chips(w)[0]!.trigger('click')
    expect(w.emitted('pick')).toEqual([[b], [a]])
  })

  it('stops pointerdown and mousedown on a mark', async () => {
    const { w } = setup(team(), [pg('1', 'ada')])
    await flush()
    const seen = vi.fn()
    document.body.addEventListener('pointerdown', seen)
    document.body.addEventListener('mousedown', seen)
    marks(w)[0]!.element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    marks(w)[0]!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    expect(seen).not.toHaveBeenCalled()
    document.body.removeEventListener('pointerdown', seen)
    document.body.removeEventListener('mousedown', seen)
  })

  it('follows ping and gone events', async () => {
    const { w, f } = setup(team(), [pg('1', 'ada')])
    await flush()
    f.add(pg('2', 'bob', 0.7, 0.7))
    await flush()
    expect(marks(w)).toHaveLength(2)
    f.remove('1')
    await flush()
    expect(marks(w).map((m) => m.attributes('data-ping'))).toEqual(['2'])
  })

  it('unsubscribes on unmount and when the pings prop changes', async () => {
    const { w, f } = setup(team(), [pg('1', 'ada')])
    await flush()
    expect(f.subs.ping.size).toBe(1)
    const g = fakePings([pg('9', 'bob')])
    await w.setProps({ pings: g.pings })
    await flush()
    expect(f.subs.ping.size).toBe(0)
    expect(f.subs.gone.size).toBe(0)
    expect(marks(w).map((m) => m.attributes('data-ping'))).toEqual(['9'])
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(g.subs.ping.size).toBe(0)
  })

  it('refresh() moves a mark and moves a ping between the view and the tray', async () => {
    let shift = 0
    let hide = false
    const map: CursorMap = (c, b) => (hide ? null : { x: c.x * b.width + shift, y: c.y * b.height })
    const { w } = setup(team(), [pg('1', 'ada', 0.25, 0.5)], { map })
    await flush()
    expect((marks(w)[0]!.element as HTMLElement).style.transform).toBe('translate3d(200px, 200px, 0)')
    shift = 50
    w.vm.refresh()
    expect((marks(w)[0]!.element as HTMLElement).style.transform).toBe('translate3d(250px, 200px, 0)')
    hide = true
    w.vm.refresh()
    await flush()
    expect(marks(w)).toHaveLength(0)
    expect(chips(w)).toHaveLength(1)
    hide = false
    w.vm.refresh()
    await flush()
    expect(marks(w)).toHaveLength(1)
    expect((marks(w)[0]!.element as HTMLElement).style.transform).toBe('translate3d(250px, 200px, 0)')
  })

  it('ping(at) calls pings.ping and returns its result; nothing when disabled', async () => {
    const { w, f } = setup()
    const made = pg('x', 'me')
    f.pings.ping.mockReturnValue(made)
    expect(w.vm.ping({ x: 0.1, y: 0.2 })).toBe(made)
    expect(f.pings.ping).toHaveBeenCalledWith({ x: 0.1, y: 0.2 })
    await w.setProps({ disabled: true })
    f.pings.ping.mockClear()
    expect(w.vm.ping()).toBeNull()
    expect(f.pings.ping).not.toHaveBeenCalled()
  })
})

describe('MPresencePings key shortcut', () => {
  it('pings on "!" with Shift allowed, and prevents the default', () => {
    const { f } = setup()
    const e = key('!', { shiftKey: true })
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
    expect(e.defaultPrevented).toBe(true)
  })

  it('does not ping when typing in an input or a contenteditable', () => {
    const { f } = setup()
    const input = document.createElement('input')
    const ce = document.createElement('div')
    ce.setAttribute('contenteditable', 'true')
    document.body.append(input, ce)
    key('!', {}, input)
    key('!', {}, ce)
    expect(f.pings.ping).not.toHaveBeenCalled()
  })

  it('does not ping while the focus is on a sticky note, and still does elsewhere', async () => {
    const notes = fakeNotes()
    notes.put({ text: 'milk' })
    wrappers.push(mount(MNotes, { props: { notes: notes.notes }, attachTo: document.body }) as VueWrapper<any>)
    const { f } = setup()
    await flush()
    for (const sel of ['.mn-note', '.mn-note__pin']) {
      const el = document.querySelector<HTMLElement>(sel)!
      el.focus()
      expect(document.activeElement).toBe(el)
      expect(key('!', {}, el).defaultPrevented).toBe(false)
    }
    expect(f.pings.ping).not.toHaveBeenCalled()
    ;(document.activeElement as HTMLElement).blur()
    key('!')
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('does not ping with Ctrl, Meta or Alt, on repeat, or while composing', () => {
    const { f } = setup()
    key('!', { ctrlKey: true })
    key('!', { metaKey: true })
    key('!', { altKey: true })
    key('!', { repeat: true })
    key('!', { isComposing: true })
    expect(f.pings.ping).not.toHaveBeenCalled()
  })

  it('does not ping when my pointer is not on the view', () => {
    const { f } = setup([P('me', { self: true, kind: 'self', cursor: null })])
    key('!')
    expect(f.pings.ping).not.toHaveBeenCalled()
  })

  it('does not ping when disabled, without a shortcut, or for another key', async () => {
    const { f, w } = setup()
    key('?')
    await w.setProps({ disabled: true })
    key('!')
    await w.setProps({ disabled: false, shortcut: false })
    key('!')
    expect(f.pings.ping).not.toHaveBeenCalled()
    await w.setProps({ shortcut: 'p' })
    key('p')
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('stops listening after unmount', () => {
    const { f, w } = setup()
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    key('!')
    expect(f.pings.ping).not.toHaveBeenCalled()
  })
})

describe('MPresencePings middle click', () => {
  it('pings on a middle click inside the parent, and prevents the autoscroll', () => {
    const { f, w } = setup()
    const inside = w.element.parentElement!
    const down = mouse('pointerdown', { button: 1, x: 10, y: 10 }, inside)
    expect(down.defaultPrevented).toBe(true)
    mouse('pointerup', { button: 1, x: 12, y: 11 }, inside)
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('does not ping on a middle drag beyond 6 px', () => {
    const { f, w } = setup()
    const inside = w.element.parentElement!
    mouse('pointerdown', { button: 1, x: 10, y: 10 }, inside)
    mouse('pointerup', { button: 1, x: 40, y: 10 }, inside)
    expect(f.pings.ping).not.toHaveBeenCalled()
  })

  it('ignores other buttons, a press outside the parent, a null cursor, disabled and middleClick off', async () => {
    const { f, w } = setup()
    const inside = w.element.parentElement!
    mouse('pointerdown', { button: 0 }, inside)
    mouse('pointerup', { button: 0 }, inside)
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    const down = mouse('pointerdown', { button: 1 }, outside)
    mouse('pointerup', { button: 1 }, outside)
    expect(down.defaultPrevented).toBe(false)
    await w.setProps({ disabled: true })
    mouse('pointerdown', { button: 1 }, inside); mouse('pointerup', { button: 1 }, inside)
    await w.setProps({ disabled: false, middleClick: false })
    mouse('pointerdown', { button: 1 }, inside); mouse('pointerup', { button: 1 }, inside)
    expect(f.pings.ping).not.toHaveBeenCalled()
    const idle = setup([P('me', { self: true, kind: 'self', cursor: null })])
    const host = idle.w.element.parentElement!
    mouse('pointerdown', { button: 1 }, host); mouse('pointerup', { button: 1 }, host)
    expect(idle.f.pings.ping).not.toHaveBeenCalled()
  })
})

describe('MPresencePings ⌘ + click', () => {
  type Mods = { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean }
  const fire = (type: string, target: EventTarget, mods: Mods = {}, x = 10, y = 10) => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y, ...mods })
    target.dispatchEvent(e)
    return e
  }
  /** A whole click as the browser gives it, and what the app under the overlay saw of it (with `defaultPrevented`). */
  const click = (target: EventTarget, mods: Mods = {}, to = { x: 10, y: 10 }, wait = 0) => {
    const seen: string[] = []
    const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']
    const log = (e: Event) => seen.push(e.defaultPrevented ? `${e.type}!` : e.type)
    types.forEach((t) => target.addEventListener(t, log))
    fire('pointerdown', target, mods)
    fire('mousedown', target, mods)
    if (wait) vi.advanceTimersByTime(wait)
    fire('pointerup', target, mods, to.x, to.y)
    fire('mouseup', target, mods, to.x, to.y)
    fire('click', target, mods, to.x, to.y)
    types.forEach((t) => target.removeEventListener(t, log))
    return seen
  }
  const ALL = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']
  const PINGED = ['pointerdown', 'mousedown', 'pointerup!', 'mouseup', 'click!']
  const view = (w: VueWrapper<any>) => {
    const canvas = document.createElement('canvas')
    w.element.parentElement!.appendChild(canvas)
    return canvas
  }
  const onPlatform = (platform: string) => Object.defineProperty(navigator, 'platform', { configurable: true, get: () => platform })
  afterEach(() => { delete (navigator as any).platform; vi.useRealTimers() })

  it('pings on Ctrl + click off Apple devices: the app gets the click, its pointerup and click marked', () => {
    onPlatform('Linux x86_64')
    const { f, w } = setup()
    expect(click(view(w), { ctrlKey: true })).toEqual(PINGED)
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('pings on ⌘ + click on a Mac, where Ctrl + click stays the app\'s (the context menu)', () => {
    onPlatform('MacIntel')
    const { f, w } = setup()
    const canvas = view(w)
    expect(click(canvas, { metaKey: true })).toEqual(PINGED)
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
    expect(click(canvas, { ctrlKey: true })).toEqual(ALL)
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('leaves a ⌘ + drag beyond 6 px and a ⌘ press held over 300 ms to the app', () => {
    onPlatform('MacIntel')
    vi.useFakeTimers()
    const { f, w } = setup()
    const canvas = view(w)
    expect(click(canvas, { metaKey: true }, { x: 40, y: 10 })).toEqual(ALL)
    expect(click(canvas, { metaKey: true }, { x: 10, y: 10 }, 350)).toEqual(ALL)
    expect(f.pings.ping).not.toHaveBeenCalled()
    expect(click(canvas, { metaKey: true }, { x: 12, y: 11 }, 200)).toEqual(PINGED)
    expect(f.pings.ping).toHaveBeenCalledTimes(1)
  })

  it('leaves the next plain click unmarked', () => {
    onPlatform('MacIntel')
    const { w } = setup()
    const canvas = view(w)
    click(canvas, { metaKey: true })
    expect(click(canvas)).toEqual(ALL)
  })

  it('leaves to the app: other modifiers, a press outside the parent, a control, modClick off, disabled', async () => {
    onPlatform('MacIntel')
    const { f, w } = setup()
    const canvas = view(w)
    expect(click(canvas, { metaKey: true, shiftKey: true })).toEqual(ALL)
    expect(click(canvas, { metaKey: true, altKey: true })).toEqual(ALL)
    expect(click(canvas, { metaKey: true, ctrlKey: true })).toEqual(ALL)
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    expect(click(outside, { metaKey: true })).toEqual(ALL)
    const button = document.createElement('button')
    w.element.parentElement!.appendChild(button)
    expect(click(button, { metaKey: true })).toEqual(ALL)
    await w.setProps({ modClick: false })
    expect(click(canvas, { metaKey: true })).toEqual(ALL)
    await w.setProps({ modClick: true, disabled: true })
    expect(click(canvas, { metaKey: true })).toEqual(ALL)
    expect(f.pings.ping).not.toHaveBeenCalled()
  })

  it('does nothing when the pointer is not over the view (no published cursor)', () => {
    onPlatform('MacIntel')
    const idle = setup([P('me', { self: true, kind: 'self', cursor: null })])
    expect(click(view(idle.w), { metaKey: true })).toEqual(ALL)
    expect(idle.f.pings.ping).not.toHaveBeenCalled()
  })
})

describe('MPresence pings', () => {
  it('draws the pings, re-emits pick as ping-pick, and exposes ping and refresh', async () => {
    const presence = fakePresence(team())
    const a = pg('1', 'ada')
    const f = fakePings([a])
    f.pings.ping.mockReturnValue(a)
    const w = mount(MPresence, { props: { presence, pings: f.pings }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    await flush()
    await w.find('.mp-ping').trigger('click')
    expect(w.emitted('ping-pick')).toEqual([[a]])
    expect(w.vm.ping({ x: 0.5, y: 0.5 })).toBe(a)
    expect(() => w.vm.refresh()).not.toThrow()
  })

  it('draws no ping overlay without pings', async () => {
    const w = mount(MPresence, { props: { presence: fakePresence(team()) }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    await flush()
    expect(w.find('.mp-pings').exists()).toBe(false)
    expect(w.vm.ping()).toBeNull()
  })

  it('passes pingModClick to the overlay (on by default)', async () => {
    const presence = fakePresence(team())
    const f = fakePings()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const w = mount(MPresence, { props: { presence, pings: f.pings }, attachTo: host }) as VueWrapper<any>
    wrappers.push(w)
    await flush()
    const overlay = w.findComponent(MPresencePings)
    expect(overlay.props('modClick')).toBe(true)
    await w.setProps({ pingModClick: false })
    expect(overlay.props('modClick')).toBe(false)
  })
})
