import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MHandoff,
  MHandoffActions,
  MHandoffBar,
  MHandoffEdges,
  MHandoffTargets,
  createHandoffDrag,
  type DoneEventLike,
  type HandoffDrag,
  type HandoffLike,
  type TargetLike,
  type TransferEventLike,
  type TransferResultLike,
} from '../src/handoff'

const T = (id: string, extra: Partial<TargetLike> = {}): TargetLike => ({ id, name: `Écran ${id}`, kind: 'own', kinds: ['board'], ...extra })

function fakeHandoff(initial: TargetLike[] = []) {
  let list = initial
  const sets = { targets: new Set<(t: TargetLike[]) => void>(), transfer: new Set<(e: TransferEventLike) => void>(), received: new Set<(e: DoneEventLike) => void>(), sent: new Set<(e: DoneEventLike) => void>() }
  const pending: { target: string; opts: { mode?: string } | undefined; settle: (r: TransferResultLike) => void }[] = []
  const send = vi.fn((target: string, opts?: { mode?: 'move' | 'copy' }) =>
    new Promise<TransferResultLike>((resolve) => pending.push({ target, opts, settle: resolve })),
  )
  const handoff = {
    targets: () => list,
    send,
    cancel: vi.fn(),
    on(type: string, fn: (e: never) => void) {
      const set = (sets as unknown as Record<string, Set<unknown>>)[type]!
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as HandoffLike
  return {
    handoff,
    send,
    pending,
    setTargets(next: TargetLike[]) { list = next; sets.targets.forEach((f) => f(next)) },
  }
}

let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}) => {
  const w = mount(comp, { props, slots, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
const rect = (el: Element, x: number, y: number, w = 100, hgt = 44) => {
  el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + hgt, width: w, height: hgt, x, y, toJSON() {} }) as DOMRect
}
const fire = (el: Element | Document, type: string, x = 0, y = 0, pointerType = 'mouse') => {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }) as MouseEvent & { pointerId?: number; pointerType?: string }
  e.pointerId = 1
  e.pointerType = pointerType
  el.dispatchEvent(e)
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** The bar on its own, with a controller made here so the tests can read it. */
function draw(f: ReturnType<typeof fakeHandoff>, props: Record<string, unknown> = {}) {
  const drag = createHandoffDrag(f.handoff)
  const w = mountIt(MHandoffBar, { handoff: f.handoff, drag, ...props })
  return { w, drag }
}
const open = async (w: VueWrapper<any>) => { await w.find('.mh-handle').trigger('click'); await flush() }
const mode = (w: VueWrapper<any>, m: 'copy' | 'move') => w.find(`[data-action="${m}"]`)

describe('MHandoffBar', () => {
  it('shows nothing without a target, and only the handle (a six-dot grip) while closed', async () => {
    const f = fakeHandoff([])
    const { w } = draw(f)
    expect(w.find('.mh-bar').exists()).toBe(false)
    f.setTargets([T('a')])
    await flush()
    expect(w.find('.mh-bar').exists()).toBe(true)
    expect(w.find('.mh-bar').attributes('data-open')).toBeUndefined()
    expect(w.find('.mh-bar__shell').exists()).toBe(false)
    const handle = w.find('.mh-handle')
    expect(handle.exists()).toBe(true)
    expect(handle.attributes('aria-expanded')).toBe('false')
    expect(handle.findAll('svg circle')).toHaveLength(6)                    // Lucide grip-horizontal
    f.setTargets([])
    await flush()
    expect(w.find('.mh-bar').exists()).toBe(false)
  })

  it('a click on the handle opens one pill: the screens, a separator, Envoyer then Copier; it stays open; a second click closes', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = draw(f)
    await open(w)
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(false)
    expect(w.find('.mh-bar').attributes('data-open')).toBe('')
    expect(w.find('.mh-handle').attributes('aria-expanded')).toBe('true')
    const shell = w.find('.mh-bar__shell')
    expect(shell.exists()).toBe(true)
    // one pill: everything is inside it, in this order
    expect([...shell.element.querySelectorAll('.mh-band, .mh-bar__sep, .mh-actions, .mh-bar__seat')].map((el) => el.classList[0])).toEqual(['mh-band', 'mh-bar__sep', 'mh-actions', 'mh-bar__seat'])
    expect(shell.findAll('.mh-chip').map((c) => c.attributes('data-target'))).toEqual(['a', 'b'])
    expect(shell.find('.mh-band').classes()).toContain('mh-band--inline')
    expect(shell.find('.mh-band').classes()).not.toContain('mh-band--top')
    expect(shell.find('.mh-switch').exists()).toBe(false)                   // the mode chips replace the switch
    expect(shell.find('.mh-actions').classes()).toContain('mh-actions--inline')
    expect(shell.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['move', 'copy'])
    expect(shell.findAll('.mh-action').map((c) => c.text())).toEqual(['Envoyer', 'Copier'])
    await vi.advanceTimersByTimeAsync(5000)
    expect(drag.active).toBe(true)                                          // nothing closes it by itself
    await open(w)
    expect(drag.active).toBe(false)
    expect(w.find('.mh-bar__shell').exists()).toBe(false)
    expect(f.send).not.toHaveBeenCalled()
  })

  it('by clicks alone: a mode is chosen and the bar stays open, then a click on a screen sends in that mode and the bar closes', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = draw(f)
    await open(w)
    expect(mode(w, 'move').attributes('aria-checked')).toBe('true')
    await mode(w, 'copy').trigger('click')
    expect(drag.mode).toBe('copy')
    expect(mode(w, 'copy').attributes('aria-checked')).toBe('true')
    expect(mode(w, 'copy').attributes('data-active')).toBe('')
    expect(drag.active).toBe(true)
    expect(f.send).not.toHaveBeenCalled()
    await w.find('[data-target="b"]').trigger('click')
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenLastCalledWith('b', { mode: 'copy' })
    f.pending[0]!.settle({ ok: true, id: 't1', mode: 'copy' })
    await flush()
    expect(w.find('[data-target="b"]').attributes('data-state')).toBe('done')
    await vi.advanceTimersByTimeAsync(700)
    await flush()
    expect(drag.active).toBe(false)
    expect(w.find('.mh-bar__shell').exists()).toBe(false)
    // the mode is sticky: the next opening shows it
    await open(w)
    expect(mode(w, 'copy').attributes('aria-checked')).toBe('true')
  })

  it('a press outside closes it, a press inside does not', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    await open(w)
    fire(w.find('.mh-bar__sep').element, 'pointerdown')
    fire(w.find('.mh-chip').element, 'pointerdown')
    fire(w.find('.mh-handle').element, 'pointerdown')
    fire(w.find('.mh-handle').element, 'pointerup')
    await flush()
    expect(drag.active).toBe(true)
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(false)
    expect(f.send).not.toHaveBeenCalled()
    // closed: a press outside opens nothing
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(false)
  })

  it('a press outside does nothing during a drag, while a view is on its way, on another handle, or with dismiss false', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const outside = document.createElement('div')
    const other = document.createElement('button')
    other.setAttribute('data-mh-handle', '')
    document.body.append(outside, other)

    // during a drag
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 300, 20)
    fire(handle.element, 'pointermove', 260, 20)
    await flush()
    expect(drag.dragging).toBe(true)
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(true)
    fire(handle.element, 'pointerup', 260, 200)                              // released on nothing: closes, sends nothing
    fire(handle.element, 'click', 260, 200)                                  // the click a browser sends after the drag: swallowed
    await flush()
    expect(drag.active).toBe(false)

    // another handle of the same handoff toggles by itself: the bar leaves it alone
    await open(w)
    fire(other, 'pointerdown')
    await flush()
    expect(drag.active).toBe(true)

    // while a view is on its way
    await w.find('[data-target="a"]').trigger('click')
    expect(drag.sending).toBe('a')
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(true)
    expect((f.handoff.cancel as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled()
    f.pending[0]!.settle({ ok: false, id: null, reason: 'refused' })
    await flush()
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(false)

    // dismiss false
    await w.setProps({ dismiss: false })
    await open(w)
    fire(outside, 'pointerdown')
    await flush()
    expect(drag.active).toBe(true)
  })

  it('a drag from the handle opens the bar; holding a mode chooses it, a release on a screen sends in it', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 600, 20)
    fire(handle.element, 'pointermove', 560, 20)
    await flush()
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(true)
    rect(w.find('.mh-chip').element, 100, 0, 140)
    rect(mode(w, 'move').element, 300, 0)
    rect(mode(w, 'copy').element, 410, 0)
    fire(handle.element, 'pointermove', 450, 20)                             // on Copier
    await flush()
    expect(drag.overAction).toBe('copy')
    expect(mode(w, 'copy').attributes('data-holding')).toBe('')
    await vi.advanceTimersByTimeAsync(699)
    expect(drag.mode).toBe('move')
    await vi.advanceTimersByTimeAsync(1)
    await flush()
    expect(drag.mode).toBe('copy')
    expect(drag.dragging).toBe(true)
    fire(handle.element, 'pointermove', 150, 20)                             // on the screen
    await flush()
    expect(drag.over).toBe('a')
    expect(w.find('.mh-chip').attributes('data-state')).toBe('over')
    fire(handle.element, 'pointerup', 150, 20)
    await flush()
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
  })

  it('a drag released on a mode chooses it and leaves the bar open; released on nothing it closes and sends nothing', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 600, 20)
    fire(handle.element, 'pointermove', 560, 20)
    await flush()
    rect(w.find('.mh-chip').element, 100, 0, 140)
    rect(mode(w, 'move').element, 300, 0)
    rect(mode(w, 'copy').element, 410, 0)
    fire(handle.element, 'pointermove', 450, 20)
    fire(handle.element, 'pointerup', 450, 20)
    await flush()
    expect(drag.mode).toBe('copy')
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(false)
    fire(handle.element, 'pointerdown', 600, 20)
    fire(handle.element, 'pointermove', 560, 20)
    fire(handle.element, 'pointerup', 560, 300)
    await flush()
    expect(drag.active).toBe(false)
    expect(f.send).not.toHaveBeenCalled()
  })

  it('keyboard: opened from the handle the first screen takes the focus; Escape closes and gives it back to the handle', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = draw(f)
    ;(w.find('.mh-handle').element as HTMLElement).focus()
    await open(w)
    expect(document.activeElement).toBe(w.find('[data-target="a"]').element)
    await w.find('[data-target="a"]').trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(w.find('[data-target="b"]').element)
    ;(mode(w, 'move').element as HTMLElement).focus()
    await mode(w, 'move').trigger('keydown', { key: 'ArrowRight' })
    expect(drag.mode).toBe('copy')
    expect(document.activeElement).toBe(mode(w, 'copy').element)
    await mode(w, 'copy').trigger('keydown', { key: 'Escape' })
    expect(drag.active).toBe(false)
    expect(document.activeElement).toBe(w.find('.mh-handle').element)
  })

  it('modes false draws the screens only; expand, order, holdMs and texts are passed on; the icon slot replaces the grip', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f, { modes: false })
    expect(w.find('.mh-bar').classes()).toContain('mh-bar--left')
    await open(w)
    expect(w.find('.mh-actions').exists()).toBe(false)
    expect(w.find('.mh-bar__sep').exists()).toBe(false)
    expect(w.find('.mh-chip').exists()).toBe(true)
    await w.setProps({ modes: true, expand: 'right', order: ['copy', 'move'], holdMs: 200, texts: { actionCopy: 'Copy', actionMove: 'Move', handleLabel: 'Send' } })
    expect(w.find('.mh-bar').classes()).toContain('mh-bar--right')
    expect(w.findAll('.mh-action').map((c) => c.text())).toEqual(['Copy', 'Move'])
    expect(w.find('.mh-handle').attributes('aria-label')).toBe('Send')
    fire(mode(w, 'copy').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(200)
    await flush()
    expect(drag.mode).toBe('copy')

    const f2 = fakeHandoff([T('a')])
    const w2 = mountIt(MHandoffBar, { handoff: f2.handoff }, { icon: (p: { size: number }) => h('i', { class: 'my-icon', 'data-size': p.size }) })
    expect(w2.find('.mh-handle .my-icon').attributes('data-size')).toBe('22')
    expect(w2.find('.mh-handle svg').exists()).toBe(false)
  })

  it('never gets wider than the room to the edge of the window, and shows the modes as icons when the room is small', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f, { compactBelow: 520 })
    vi.stubGlobal('innerWidth', 1000)
    rect(w.find('.mh-bar').element, 300, 8, 48, 48)                          // the handle ends 348 px from the left edge
    await open(w)
    expect((w.find('.mh-bar__shell').element as HTMLElement).style.maxWidth).toBe('340px')
    expect(w.find('.mh-actions').attributes('data-compact')).toBe('')
    expect(mode(w, 'copy').attributes('title')).toBe('Copier')
    expect(mode(w, 'copy').text()).toBe('Copier')                            // still its accessible name
    await open(w)
    rect(w.find('.mh-bar').element, 900, 8, 48, 48)
    await open(w)
    expect((w.find('.mh-bar__shell').element as HTMLElement).style.maxWidth).toBe('940px')
    expect(w.find('.mh-actions').attributes('data-compact')).toBeUndefined()
    expect(mode(w, 'copy').attributes('title')).toBeUndefined()
    // towards the right the room is counted to the right edge, and it follows a resize
    await w.setProps({ expand: 'right' })
    window.dispatchEvent(new Event('resize'))
    await flush()
    expect((w.find('.mh-bar__shell').element as HTMLElement).style.maxWidth).toBe('92px')
    // not laid out: no limit
    await open(w)
    rect(w.find('.mh-bar').element, 0, 0, 0, 0)
    await open(w)
    expect((w.find('.mh-bar__shell').element as HTMLElement).style.maxWidth).toBe('')
  })
})

describe('MHandoffBar with spatial: the handle also feeds the screen edges', () => {
  /** The part of a spatial controller the binding calls. */
  function fakeSpatial() {
    const start = vi.fn((..._a: unknown[]) => true)
    const move = vi.fn((..._a: unknown[]) => {})
    const end = vi.fn(async (..._a: unknown[]): Promise<TransferResultLike | null> => null)
    const cancel = vi.fn()
    return { spatial: { start, move, end, cancel, neighbours: () => [], on: () => () => {} } as never, start, move, end, cancel }
  }
  const hostEl = () => {
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 100, top: 50, right: 900, bottom: 650, width: 800, height: 600, x: 100, y: 50, toJSON() {} }) as DOMRect
    return el
  }
  const start = async (w: VueWrapper<any>, x = 860, y = 70) => {
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', x, y)
    fire(handle.element, 'pointermove', x - 40, y)
    await flush()
    return handle
  }

  it('a drag goes to both: the edges get host-relative points in the mode of the bar, a release away from the chips is theirs', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial(), host = hostEl()
    const { w, drag } = draw(f, { spatial: sp.spatial, host })
    drag.setMode('copy')
    const handle = await start(w)
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(true)
    expect(sp.start).toHaveBeenCalledTimes(1)
    expect(sp.start).toHaveBeenLastCalledWith({ x: 720, y: 20 }, { mode: 'copy' })
    fire(handle.element, 'pointermove', 500, 350)
    expect(sp.move).toHaveBeenLastCalledWith({ x: 400, y: 300 }, { mode: 'copy' })
    expect(drag.point).toEqual({ x: 500, y: 350 })
    fire(handle.element, 'pointerup', 898, 350)
    await flush()
    expect(sp.end).toHaveBeenCalledTimes(1)
    expect(sp.end).toHaveBeenLastCalledWith({ x: 798, y: 300 })
    expect(sp.cancel).not.toHaveBeenCalled()
    expect(drag.active).toBe(false)                                         // the bar closes, the edge decides
    expect(f.send).not.toHaveBeenCalled()
  })

  it('a chip under the pointer wins: a release on a screen sends through the bar, on a mode it chooses, and the edges are cancelled', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial()
    const { w, drag } = draw(f, { spatial: sp.spatial, host: () => hostEl() })
    let handle = await start(w)
    rect(w.find('.mh-chip').element, 300, 50, 140)
    rect(mode(w, 'move').element, 500, 50)
    rect(mode(w, 'copy').element, 610, 50)
    fire(handle.element, 'pointermove', 650, 70)
    fire(handle.element, 'pointerup', 650, 70)                               // on Copier
    await flush()
    expect(drag.mode).toBe('copy')
    expect(drag.active).toBe(true)
    expect(sp.cancel).toHaveBeenCalledTimes(1)
    expect(sp.end).not.toHaveBeenCalled()
    fire(handle.element, 'click', 650, 70)                                   // the click a browser sends after the drag: swallowed
    handle = await start(w)
    expect(sp.start).toHaveBeenLastCalledWith({ x: 720, y: 20 }, { mode: 'copy' })
    fire(handle.element, 'pointermove', 350, 70)
    fire(handle.element, 'pointerup', 350, 70)                               // on the screen
    await flush()
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    expect(sp.cancel).toHaveBeenCalledTimes(2)
    expect(sp.end).not.toHaveBeenCalled()
  })

  it('where the bar takes the drop no edge is aimed at: on the handle, on the pill, on a chip; away from them the edges aim again', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial(), host = hostEl()
    const { w, drag } = draw(f, { spatial: sp.spatial, host })
    await flush()
    const handle = w.find('.mh-handle')
    rect(handle.element, 836, 46, 48, 48)                                    // a handle docked at the top right of the host
    // the drag starts on the handle: the edge the handle sits next to is not aimed at
    fire(handle.element, 'pointerdown', 860, 70)
    fire(handle.element, 'pointermove', 850, 70)
    await flush()
    expect(drag.onSurface).toBe(true)
    expect(sp.start).toHaveBeenLastCalledWith({ x: 750, y: 20 }, { mode: 'move', aim: false })
    // the pill is open now: over it, chips or gaps, the same
    rect(w.find('.mh-bar__shell').element, 400, 40, 490, 60)
    rect(w.find('.mh-chip').element, 410, 48, 140)
    fire(handle.element, 'pointermove', 700, 60)                             // a gap of the pill
    expect(drag.onSurface).toBe(true)
    expect(sp.move).toHaveBeenLastCalledWith({ x: 600, y: 10 }, { mode: 'move', aim: false })
    fire(handle.element, 'pointermove', 450, 60)                             // a screen chip
    expect(drag.over).toBe('a')
    expect(sp.move).toHaveBeenLastCalledWith({ x: 350, y: 10 }, { mode: 'move', aim: false })
    // off the bar, even right under it or at the same edge beside it: the edges aim
    fire(handle.element, 'pointermove', 700, 110)
    expect(drag.onSurface).toBe(false)
    expect(sp.move).toHaveBeenLastCalledWith({ x: 600, y: 60 }, { mode: 'move' })
    fire(handle.element, 'pointermove', 300, 52)
    expect(sp.move).toHaveBeenLastCalledWith({ x: 200, y: 2 }, { mode: 'move' })
    // released there: the edge decides
    fire(handle.element, 'pointerup', 300, 52)
    await flush()
    expect(sp.end).toHaveBeenLastCalledWith({ x: 200, y: 2 })
    expect(drag.onSurface).toBe(false)                                       // cleared with the drag
  })

  it('MHandoffEdges does not glow while the pointer is over the bar, and glows again beside it', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    const ls = new Set<(a: unknown) => void>()
    const spatial = { start: () => true, move() {}, end: async () => null, cancel() {}, neighbours: () => [{ device: 'd', edge: 'top', from: 0, to: 1, peer: 'p', name: 'Mur' }], on: (type: string, fn: (a: unknown) => void) => { if (type === 'aim') ls.add(fn); return () => { ls.delete(fn) } } } as never
    const edges = mountIt(MHandoffEdges, { spatial, drag })
    const pill = document.createElement('div')
    document.body.appendChild(pill)
    rect(pill, 400, 0, 400, 60)
    drag.registerSurface(pill)
    expect(drag.hitSurface({ x: 500, y: 30 })).toBe(true)
    expect(drag.hitSurface({ x: 300, y: 30 })).toBe(false)
    const aim = { at: { x: 500, y: 30 }, edge: 'top', pos: 0.5, progress: 0.9, target: { device: 'd', peer: 'p', name: 'Mur' }, mode: 'move', velocity: { x: 0, y: 0 } }
    drag.start({ x: 300, y: 300 })
    drag.move({ x: 500, y: 30 })                                             // over the pill
    ls.forEach((fn) => fn(aim))                                              // a controller that still aims (it ignores `aim: false`)
    await flush()
    expect(edges.find('.mh-edge--top .mh-glow').classes()).not.toContain('is-on')
    drag.move({ x: 300, y: 30 })                                             // beside the pill, same edge
    await flush()
    expect(edges.find('.mh-edge--top .mh-glow').classes()).toContain('is-on')
    // a surface that left is forgotten
    drag.registerSurface(pill, false)
    drag.move({ x: 500, y: 30 })
    expect(drag.onSurface).toBe(false)
    drag.cancel()
  })

  it('a click stays a click, a cancelled pointer and Escape cancel both, and without a host the points are client px', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial()
    const { w, drag } = draw(f, { spatial: sp.spatial })
    await open(w)
    expect(drag.active).toBe(true)
    expect(sp.start).not.toHaveBeenCalled()
    await open(w)
    let handle = await start(w)
    expect(sp.start).toHaveBeenLastCalledWith({ x: 820, y: 70 }, { mode: 'move' })
    fire(handle.element, 'pointercancel', 820, 70)
    await flush()
    expect(sp.cancel).toHaveBeenCalledTimes(1)
    expect(drag.active).toBe(false)
    handle = await start(w)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flush()
    expect(sp.cancel).toHaveBeenCalledTimes(2)
    expect(drag.active).toBe(false)
    fire(handle.element, 'pointermove', 500, 300)                            // the rest of that press is ignored
    fire(handle.element, 'pointerup', 500, 300)
    await flush()
    expect(sp.move).not.toHaveBeenCalled()
    expect(sp.end).not.toHaveBeenCalled()
    expect(f.send).not.toHaveBeenCalled()
  })

  it('a drag brought back onto the handle, or onto the pill off the chips, is given up: the edge behind a corner handle gets nothing', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial()
    const { w, drag } = draw(f, { spatial: sp.spatial })
    let handle = await start(w)
    rect(handle.element, 840, 50, 48, 48)
    rect(w.find('.mh-bar__shell').element, 300, 44, 594, 60)
    rect(w.find('.mh-chip').element, 310, 52, 140)
    fire(handle.element, 'pointermove', 700, 300)
    fire(handle.element, 'pointerup', 860, 70)                               // back on the handle
    fire(handle.element, 'click', 860, 70)
    await flush()
    expect(sp.cancel).toHaveBeenCalledTimes(1)
    expect(sp.end).not.toHaveBeenCalled()
    expect(drag.active).toBe(false)
    handle = await start(w)
    rect(w.find('.mh-bar__shell').element, 300, 44, 594, 60)
    rect(w.find('.mh-chip').element, 310, 52, 140)
    fire(handle.element, 'pointerup', 600, 70)                               // on the pill, between the chips
    fire(handle.element, 'click', 600, 70)
    await flush()
    expect(sp.cancel).toHaveBeenCalledTimes(2)
    expect(sp.end).not.toHaveBeenCalled()
    expect(f.send).not.toHaveBeenCalled()
    handle = await start(w)
    rect(w.find('.mh-bar__shell').element, 300, 44, 594, 60)
    rect(w.find('.mh-chip').element, 310, 52, 140)
    fire(handle.element, 'pointerup', 350, 70)                               // on a chip of the pill: the chip still wins
    await flush()
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(sp.end).not.toHaveBeenCalled()
  })

  it('follows the prop: without spatial the drag goes straight to the controller, and back', async () => {
    const f = fakeHandoff([T('a')]), sp = fakeSpatial()
    const { w, drag } = draw(f, { spatial: sp.spatial })
    await w.setProps({ spatial: null })
    let handle = await start(w)
    expect(drag.dragging).toBe(true)
    expect(sp.start).not.toHaveBeenCalled()
    fire(handle.element, 'pointerup', 500, 300)
    fire(handle.element, 'click', 500, 300)
    await flush()
    expect(drag.active).toBe(false)
    await w.setProps({ spatial: sp.spatial })
    handle = await start(w)
    expect(sp.start).toHaveBeenCalledTimes(1)
    fire(handle.element, 'pointerup', 500, 300)
    await flush()
    expect(sp.end).toHaveBeenCalledTimes(1)
  })
})

describe('MHandoff with band false', () => {
  it('draws no band and no floating chips: the bar below shares its controller, the notice stays', async () => {
    const f = fakeHandoff([T('a')])
    let drag!: HandoffDrag
    const w = mountIt(MHandoff, { handoff: f.handoff, band: false, actions: true }, { default: (p: { drag: HandoffDrag }) => { drag = p.drag; return h(MHandoffBar) } })
    await open(w)
    expect(drag.active).toBe(true)
    expect(w.findAll('.mh-band')).toHaveLength(1)
    expect(w.find('.mh-band').classes()).toContain('mh-band--inline')
    expect(w.findAll('.mh-actions')).toHaveLength(1)
    expect(w.find('.mh-actions').classes()).toContain('mh-actions--inline')
    expect(w.find('.mh-notice-host--lifted').exists()).toBe(false)
    await mode(w, 'copy').trigger('click')
    await w.find('[data-target="a"]').trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    f.pending[0]!.settle({ ok: true, id: 't1', mode: 'copy' })
    await flush()
    expect(drag.last?.result.ok).toBe(true)
  })

  it('with band true (the default) nothing changes', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoff, { handoff: f.handoff, actions: true }, { default: (p: { drag: HandoffDrag }) => h('button', { class: 'go', onClick: () => p.drag.toggle() }) })
    await w.find('.go').trigger('click')
    await flush()
    expect(w.find('.mh-band').classes()).toContain('mh-band--top')
    expect(w.find('.mh-actions').classes()).toContain('mh-actions--bottom')
    expect(w.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['copy', 'move'])
  })
})

describe('inline pieces on their own', () => {
  it('MHandoffTargets inline keeps its chips, states and keyboard; MHandoffActions inline follows order and compact', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const drag = createHandoffDrag(f.handoff)
    const band = mountIt(MHandoffTargets, { handoff: f.handoff, drag, inline: true, placement: 'bottom' })
    const chips = mountIt(MHandoffActions, { handoff: f.handoff, drag, inline: true, placement: 'top', order: ['move', 'copy', 'move'], compact: true })
    drag.toggle()
    await flush()
    expect(band.find('.mh-band').classes()).toEqual(['mh-band', 'mh-band--inline'])
    expect(band.find('.mh-switch').exists()).toBe(true)                     // the switch is still its own prop
    expect(chips.find('.mh-actions').classes()).toEqual(['mh-actions', 'mh-actions--inline'])
    expect(chips.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['move', 'copy'])
    expect(chips.find('.mh-actions').attributes('data-compact')).toBe('')
    await band.find('[data-target="b"]').trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('b', { mode: 'move' })
    expect(band.find('[data-target="b"]').attributes('data-state')).toBe('sending')
    expect(chips.find('.mh-action').attributes('aria-disabled')).toBe('true')
  })
})

describe('a row with more screens than it has room for', () => {
  /** A band of three screens whose row shows 200 px of 420, at x 100..300. The chips are 130 px wide, 10 px apart. */
  async function narrow() {
    const f = fakeHandoff([T('a'), T('b'), T('c')])
    const drag = createHandoffDrag(f.handoff)
    const w = mountIt(MHandoffTargets, { handoff: f.handoff, drag, inline: true, modeSwitch: false })
    drag.toggle()
    await flush()
    const row = w.find('.mh-band__chips').element as HTMLElement
    let left = 0
    Object.defineProperty(row, 'scrollWidth', { configurable: true, get: () => 410 })
    Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => 200 })
    Object.defineProperty(row, 'scrollLeft', { configurable: true, get: () => left, set: (v: number) => { left = Math.max(0, Math.min(210, v)) } })
    rect(row, 100, 10, 200, 44)
    const chips = w.findAll('.mh-chip').map((c) => c.element)
    chips.forEach((el, i) => { el.getBoundingClientRect = () => { const x = 100 + i * 140 - left; return { left: x, top: 10, right: x + 130, bottom: 54, width: 130, height: 44, x, y: 10, toJSON() {} } as DOMRect } })
    row.dispatchEvent(new Event('scroll'))
    await flush()
    return { f, drag, w, row, scroll: (v: number) => { row.scrollLeft = v; row.dispatchEvent(new Event('scroll')) } }
  }

  it('says which ends hide chips, and a mouse wheel turns it', async () => {
    const { w, row, scroll } = await narrow()
    expect(w.find('.mh-band__chips').attributes('data-more')).toBe('end')
    scroll(100); await flush()
    expect(w.find('.mh-band__chips').attributes('data-more')).toBe('both')
    scroll(210); await flush()
    expect(w.find('.mh-band__chips').attributes('data-more')).toBe('start')
    // a wheel that scrolls down turns the row and is kept from the page; a sideways one is left to the browser
    const down = new WheelEvent('wheel', { deltaY: -60, deltaX: 0, bubbles: true, cancelable: true })
    row.dispatchEvent(down)
    await flush()
    expect(row.scrollLeft).toBe(150)
    expect(down.defaultPrevented).toBe(true)
    expect(w.find('.mh-band__chips').attributes('data-more')).toBe('both')
    const side = new WheelEvent('wheel', { deltaY: 2, deltaX: 40, bubbles: true, cancelable: true })
    row.dispatchEvent(side)
    expect(side.defaultPrevented).toBe(false)
    expect(row.scrollLeft).toBe(150)

    // a row with room for everything says nothing and leaves the wheel alone
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    const wide = mountIt(MHandoffTargets, { handoff: f.handoff, drag, inline: true })
    drag.toggle()
    await flush()
    expect(wide.find('.mh-band__chips').attributes('data-more')).toBe('none')
    const idle = new WheelEvent('wheel', { deltaY: 60, bubbles: true, cancelable: true })
    wide.find('.mh-band__chips').element.dispatchEvent(idle)
    expect(idle.defaultPrevented).toBe(false)
  })

  it('a chip scrolled out of sight is not under the pointer, the part that shows is', async () => {
    const { drag } = await narrow()
    // b spans 240..370: it shows from 240 to 300, the rest lies under whatever stands beside the row
    expect(drag.hitTest({ x: 250, y: 30 })).toBe('b')
    expect(drag.hitTest({ x: 340, y: 30 })).toBe(null)
    expect(drag.hitTest({ x: 400, y: 30 })).toBe(null)                       // c, wholly hidden
    expect(drag.hitTest({ x: 150, y: 30 })).toBe('a')
    // a mode chip beside the row is found there, not the screen chip hidden under it
    const mode = document.createElement('button')
    document.body.appendChild(mode)
    rect(mode, 320, 10, 60, 44)
    drag.registerAction('copy', mode)
    drag.start({ x: 110, y: 30 })
    drag.move({ x: 345, y: 30 })
    expect(drag.over).toBe(null)
    expect(drag.overAction).toBe('copy')
    drag.cancel()
  })

  it('during a drag, the pointer held near an end that hides chips turns the row until the last chip shows', async () => {
    const { drag, row, w } = await narrow()
    drag.start({ x: 120, y: 30 })
    drag.move({ x: 150, y: 30 })
    await flush()
    vi.advanceTimersByTime(200)
    expect(row.scrollLeft).toBe(0)                                           // not near an end: nothing turns
    drag.move({ x: 290, y: 30 })                                             // 10 px from the end that fades
    await flush()
    vi.advanceTimersByTime(160)
    expect(row.scrollLeft).toBe(80)
    expect(drag.over).toBe('b')                                              // b came under the pointer without a move (it spans 160..290 now)
    vi.advanceTimersByTime(1000)
    await flush()
    expect(row.scrollLeft).toBe(210)                                         // the end: it stops by itself
    expect(w.find('.mh-band__chips').attributes('data-more')).toBe('start')
    expect(drag.over).toBe('c')
    // the other way, and leaving the row stops it
    drag.move({ x: 110, y: 30 })
    await flush()
    vi.advanceTimersByTime(48)
    const at = row.scrollLeft
    expect(at).toBeLessThan(210)
    drag.move({ x: 110, y: 200 })
    await flush()
    vi.advanceTimersByTime(500)
    expect(row.scrollLeft).toBe(at)
    // the end of the drag stops it too
    drag.move({ x: 110, y: 30 })
    await flush()
    drag.cancel()
    await flush()
    const stopped = row.scrollLeft
    vi.advanceTimersByTime(500)
    expect(row.scrollLeft).toBe(stopped)
  })
})
