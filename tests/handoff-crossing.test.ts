import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, shallowRef } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MCrossing,
  createMastok,
  crossingPresence,
  useCrossing,
  type CrossingAwayLike,
  type CrossingEdgeLike,
  type CrossingGuestLike,
  type CrossingLike,
  type CrossingStateLike,
} from '../src/handoff'

const guestOf = (extra: Partial<CrossingGuestLike> = {}): CrossingGuestLike => ({
  id: 'g1', peer: 'pa', name: 'Ada', color: '#e11d48', edge: 'left', x: 100, y: 60, down: false, button: null, ...extra,
})
const edgeOf = (extra: Partial<CrossingEdgeLike> = {}): CrossingEdgeLike => ({
  edge: 'right', pos: 0.5, progress: 0.6, against: false, target: { device: 'd', peer: 'p', name: 'Tablette' }, ...extra,
})
const awayOf = (extra: Partial<CrossingAwayLike> = {}): CrossingAwayLike => ({
  id: 'c1', peer: 'p', name: 'Tablette', device: 'd', edge: 'right', pos: 0.4, ...extra,
})

/** A crossing made of plain objects: what it says is changed by the methods below, which fire its events. */
function fakeCrossing(opts: { dwell?: number } = {}) {
  const sets = { state: new Set<any>(), edge: new Set<any>(), away: new Set<any>(), guests: new Set<any>(), guest: new Set<any>() }
  let state: CrossingStateLike = 'idle'
  let edge: CrossingEdgeLike | null = null
  let away: CrossingAwayLike | null = null
  let guests: CrossingGuestLike[] = []
  const back = vi.fn()
  const emit = (type: keyof typeof sets, v: unknown) => [...sets[type]].forEach((f) => f(v))
  const crossing: CrossingLike = {
    get state() { return state },
    get edge() { return edge },
    get away() { return away },
    dwell: opts.dwell ?? 300,
    guests: () => guests,
    back,
    on(type: keyof typeof sets, fn: unknown) {
      sets[type].add(fn)
      return () => { sets[type].delete(fn) }
    },
  }
  return {
    crossing,
    listeners: () => Object.values(sets).reduce((n, s) => n + s.size, 0),
    setState(next: CrossingStateLike) { const was = state; state = next; emit('state', { state, was }) },
    setEdge(next: CrossingEdgeLike | null) { edge = next; emit('edge', next) },
    setAway(next: CrossingAwayLike | null) { away = next; emit('away', next) },
    enter(g: CrossingGuestLike) { guests = [...guests, g]; emit('guests', guests); emit('guest', { type: 'enter', guest: g }) },
    change(g: CrossingGuestLike, type: 'move' | 'down' | 'up' = 'move') {
      guests = guests.map((x) => (x.id === g.id ? g : x))
      emit('guests', guests)
      emit('guest', { type, guest: g })
    },
    leave(id: string) {
      const g = guests.find((x) => x.id === id)!
      guests = guests.filter((x) => x.id !== id)
      emit('guest', { type: 'leave', guest: g, reason: 'back' })
      emit('guests', guests)
    },
  }
}

let wrappers: VueWrapper[] = []
const mountIt = (props: Record<string, unknown>, slots: Record<string, any> = {}, plugins: any[] = [createMastok({ locale: 'fr' })]) => {
  const w = mount(MCrossing, { props, slots, global: { plugins }, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await nextTick(); await nextTick() }
/** Lets the per-frame position writes happen. */
const frame = async () => { await vi.advanceTimersByTimeAsync(40); await nextTick() }
const q = (w: VueWrapper<any>, s: string) => w.element.querySelector(s) as HTMLElement | null
const cursorEl = (w: VueWrapper<any>, id = 'g1') => q(w, `[data-participant="${id}"]`)

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('crossingPresence', () => {
  it('shows the guests as participants after a self that is not one of them', () => {
    const f = fakeCrossing()
    f.enter(guestOf({ down: true }))
    const { presence, map } = crossingPresence(f.crossing)
    expect(presence.self.self).toBe(true)
    const [me, ada] = presence.participants()
    expect(me).toBe(presence.self)
    expect(ada).toMatchObject({ id: 'g1', name: 'Ada', color: '#e11d48', role: 'full', kind: 'own', self: false, cursor: { x: 100, y: 60, down: true } })
    expect(presence.get('g1')?.name).toBe('Ada')
    expect(map({ x: 12, y: 34 }, { width: 1, height: 1 })).toEqual({ x: 12, y: 34 })
    expect(presence.follow('g1')).toBe(false)
    expect(presence.setRole('g1', 'observer')).toBe(false)
    expect(() => presence.cursor({ x: 1, y: 1 })).not.toThrow()
  })

  it('tells the participants when who is there changes, not at each move, and the cursor at each event', () => {
    const f = fakeCrossing()
    const { presence, destroy } = crossingPresence(f.crossing)
    const lists: number[] = []
    const cursors: unknown[] = []
    presence.on('participants', (l) => lists.push(l.length))
    presence.on('cursor', (e) => cursors.push(e))
    f.enter(guestOf())
    f.change(guestOf({ x: 110 }))
    f.change(guestOf({ x: 120, down: true }), 'down')
    f.leave('g1')
    expect(lists).toEqual([2, 1])
    expect(cursors).toEqual([
      { id: 'g1', cursor: { x: 100, y: 60, down: false } },
      { id: 'g1', cursor: { x: 110, y: 60, down: false } },
      { id: 'g1', cursor: { x: 120, y: 60, down: true } },
      { id: 'g1', cursor: null },
    ])
    destroy()
    expect(f.listeners()).toBe(0)
  })
})

describe('useCrossing', () => {
  it('follows the crossing and lets go of it with the scope', () => {
    const f = fakeCrossing()
    const source = shallowRef<CrossingLike | null>(null)
    const scope = effectScope()
    const c = scope.run(() => useCrossing(source))!
    expect(c.state.value).toBe('idle')
    source.value = f.crossing
    f.setState('near')
    f.setEdge(edgeOf())
    f.enter(guestOf())
    expect([c.state.value, c.edge.value?.edge, c.guests.value.length]).toEqual(['near', 'right', 1])
    f.setState('away')
    f.setAway(awayOf())
    expect(c.away.value?.name).toBe('Tablette')
    source.value = null
    expect([c.state.value, c.edge.value, c.away.value, c.guests.value.length]).toEqual(['idle', null, null, 0])
    expect(f.listeners()).toBe(0)
    source.value = f.crossing
    scope.stop()
    expect(f.listeners()).toBe(0)
  })
})

describe('MCrossing: the guests', () => {
  it('draws a guest with its name and colour, moves it, presses it and removes it', async () => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing })
    f.enter(guestOf())
    await flush()
    await frame()
    const el = cursorEl(w)!
    expect(el.textContent).toContain('Ada')
    expect(el.style.getPropertyValue('--mp-color')).toBe('#e11d48')
    expect(el.style.transform).toContain('translate3d(100px, 60px')
    f.change(guestOf({ x: 240, y: 90 }))
    await frame()
    expect(el.style.transform).toContain('translate3d(240px, 90px')
    expect(el.hasAttribute('data-down')).toBe(false)
    f.change(guestOf({ x: 240, y: 90, down: true, button: 'left' }), 'down')
    await frame()
    expect(el.hasAttribute('data-down')).toBe(true)
    f.leave('g1')
    await flush()
    expect(cursorEl(w)).toBeNull()
  })

  it('draws the guests already there, and places them from the corner of the overlay', async () => {
    const f = fakeCrossing()
    f.enter(guestOf({ x: 500, y: 300 }))
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 400, top: 200, width: 600, height: 400 } as DOMRect)
    const w = mountIt({ crossing: f.crossing, fixed: false })
    await flush()
    await frame()
    expect(cursorEl(w)!.style.transform).toContain('translate3d(100px, 100px')
  })

  it('passes the guest to the cursor slot', async () => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing }, { cursor: ({ guest }: { guest: CrossingGuestLike }) => h('b', { class: 'mine' }, `${guest.name} ${guest.peer}`) })
    f.enter(guestOf())
    await flush()
    expect(q(w, '.mine')!.textContent).toBe('Ada pa')
    expect(q(w, '.mp-cursor__arrow')).toBeNull()
  })

  it('cursors: false draws none and does not listen for them', async () => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing, cursors: false })
    f.enter(guestOf())
    await flush()
    expect(cursorEl(w)).toBeNull()
    expect(q(w, '.mp-cursors')).toBeNull()
  })
})

describe('MCrossing: the edge hint', () => {
  const near = async (props: Record<string, unknown> = {}, extra: Partial<CrossingEdgeLike> = {}) => {
    const f = fakeCrossing({ dwell: 450 })
    const w = mountIt({ crossing: f.crossing, ...props })
    f.setState('near')
    f.setEdge(edgeOf(extra))
    await flush()
    return { f, w }
  }

  it('appears on the edge with the name of the target and follows pos and progress', async () => {
    const { f, w } = await near()
    const hint = q(w, '.mx-hint')!
    expect(hint.dataset.edge).toBe('right')
    expect(hint.classList.contains('mx-hint--right')).toBe(true)
    expect(hint.textContent).toContain('Vers Tablette')
    expect(hint.style.getPropertyValue('--mx-pos')).toBe('0.5')
    expect(hint.style.getPropertyValue('--mx-progress')).toBe('0.6')
    f.setEdge(edgeOf({ pos: 0.25, progress: 0.9 }))
    await flush()
    expect(q(w, '.mx-hint')).toBe(hint)
    expect(hint.style.getPropertyValue('--mx-pos')).toBe('0.25')
    expect(hint.style.getPropertyValue('--mx-progress')).toBe('0.9')
  })

  it('has a line over the dwell only while against the edge', async () => {
    const { f, w } = await near()
    expect(q(w, '.mx-line')).toBeNull()
    f.setEdge(edgeOf({ against: true, progress: 1 }))
    await flush()
    expect(q(w, '.mx-line')!.style.getPropertyValue('--mx-dwell')).toBe('450ms')
    f.setEdge(edgeOf())
    await flush()
    expect(q(w, '.mx-line')).toBeNull()
  })

  it('draws the line from dwelling when the crossing says it, not from the touch of the edge', async () => {
    const { f, w } = await near({}, { against: true, dwelling: false, progress: 1 })
    expect(q(w, '.mx-line')).toBeNull()
    f.setEdge(edgeOf({ against: true, dwelling: true, progress: 1 }))
    await flush()
    expect(q(w, '.mx-line')).not.toBeNull()
    f.setEdge(edgeOf({ against: true, dwelling: false, progress: 1 }))
    await flush()
    expect(q(w, '.mx-line')).toBeNull()
  })

  it('asks for a click when blocked, and goes when the edge is left', async () => {
    const { f, w } = await near()
    f.setState('blocked')
    await flush()
    expect(q(w, '.mx-hint')!.dataset.state).toBe('blocked')
    expect(q(w, '.mx-label')!.textContent).toContain('Cliquer pour passer sur Tablette')
    f.setState('idle')
    f.setEdge(null)
    await flush()
    expect(q(w, '.mx-hint')).toBeNull()
  })

  it('speaks English', async () => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing }, {}, [createMastok({ locale: 'en' })])
    f.setState('blocked')
    f.setEdge(edgeOf({ edge: 'top' }))
    await flush()
    expect(q(w, '.mx-label')!.textContent).toContain('Click to move to Tablette')
    expect(q(w, '.mx-hint')!.dataset.edge).toBe('top')
  })

  it('takes the texts, the colour, and can be left out', async () => {
    const { w } = await near({ texts: { edgeTo: 'Go {name}' }, color: '#ff0000' })
    expect(q(w, '.mx-label')!.textContent).toContain('Go Tablette')
    expect((w.element as HTMLElement).style.getPropertyValue('--mx-glow')).toBe('#ff0000')
    await w.setProps({ hint: false })
    expect(q(w, '.mx-hint')).toBeNull()
  })

  it('is not drawn while away', async () => {
    const { f, w } = await near()
    f.setState('away')
    await flush()
    expect(q(w, '.mx-hint')).toBeNull()
  })
})

describe('MCrossing: the away notice', () => {
  const gone = async (locale: 'fr' | 'en', props: Record<string, unknown> = {}, edge: CrossingAwayLike['edge'] = 'right') => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing, ...props }, {}, [createMastok({ locale })])
    f.setState('away')
    f.setAway(awayOf({ edge }))
    await flush()
    return { f, w }
  }

  it('says where the cursor is and how to come back, at the edge it left through', async () => {
    const { f, w } = await gone('fr', {}, 'bottom')
    const status = q(w, '[role="status"]')!
    expect(status.textContent).toContain('Votre curseur est sur Tablette')
    expect(status.textContent).toContain('Échap pour revenir')
    expect(q(w, '.mx-notice')!.dataset.edge).toBe('bottom')
    f.setState('idle')
    f.setAway(null)
    await flush()
    expect(q(w, '.mx-notice')).toBeNull()
    expect(q(w, '[role="status"]')).not.toBeNull()
  })

  it('in English', async () => {
    const { w } = await gone('en')
    expect(q(w, '.mx-notice')!.textContent).toContain('Your cursor is on Tablette')
    expect(q(w, '.mx-notice')!.textContent).toContain('Esc to come back')
  })

  it('can be left out', async () => {
    const { w } = await gone('fr', { notice: false })
    expect(q(w, '.mx-notice')).toBeNull()
  })
})

describe('MCrossing: the overlay', () => {
  it('carries the no-air markers, covers the viewport by default and its parent with fixed: false', async () => {
    const f = fakeCrossing()
    const w = mountIt({ crossing: f.crossing })
    const root = w.element as HTMLElement
    expect(root.hasAttribute('data-gos-no-air')).toBe(true)
    expect(root.hasAttribute('data-gos-no-drag')).toBe(true)
    expect(root.classList.contains('mx-crossing--fixed')).toBe(true)
    expect(root.classList.contains('mx-crossing--reduced')).toBe(false)
    await w.setProps({ fixed: false, reduced: true })
    expect(root.classList.contains('mx-crossing--fixed')).toBe(false)
    expect(root.classList.contains('mx-crossing--reduced')).toBe(true)
  })

  it('renders nothing without a crossing, and leaves the first one for the second', async () => {
    const w = mountIt({ crossing: null })
    expect(w.find('.mx-crossing').exists()).toBe(false)
    const a = fakeCrossing()
    const b = fakeCrossing()
    await w.setProps({ crossing: a.crossing })
    expect(a.listeners()).toBeGreaterThan(0)
    a.enter(guestOf())
    await flush()
    await w.setProps({ crossing: b.crossing })
    await flush()
    expect(a.listeners()).toBe(0)
    expect(w.element.querySelector('[data-participant="g1"]')).toBeNull()
    b.enter(guestOf({ id: 'g2', name: 'Bob' }))
    await flush()
    expect(w.element.querySelector('[data-participant="g2"]')).not.toBeNull()
    w.unmount()
    wrappers = []
    expect(b.listeners()).toBe(0)
  })
})
