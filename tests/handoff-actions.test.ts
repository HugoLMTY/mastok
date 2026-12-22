import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MHandoff,
  MHandoffActions,
  MHandoffHandle,
  MHandoffTargets,
  bindHandoffFeedback,
  createDwell,
  createHandoffDrag,
  handoffFeedback,
  type DoneEventLike,
  type HandoffDrag,
  type HandoffFeedback,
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
    sent: (e: Partial<DoneEventLike> = {}) => sets.sent.forEach((f) => f({ id: 't1', mode: 'move', peer: { id: 'a', name: 'Écran a', kind: 'own' }, kind: 'board', ...e })),
  }
}

let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}) => {
  const w = mount(comp, { props, slots, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
const rect = (el: Element, x: number, y: number, w = 100, hgt = 48) => {
  el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + hgt, width: w, height: hgt, x, y, toJSON() {} }) as DOMRect
}
const fire = (el: Element | Window, type: string, x = 0, y = 0, pointerType = 'mouse') => {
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

/** MHandoff with actions (the mode chips), a handle in its slot; the handoff is opened by a click on the handle. */
function draw(f: ReturnType<typeof fakeHandoff>, props: Record<string, unknown> = {}) {
  let drag!: HandoffDrag
  const w = mountIt(MHandoff, { handoff: f.handoff, actions: true, ...props }, { default: (p: { drag: HandoffDrag }) => { drag = p.drag; return h(MHandoffHandle) } })
  return { w, drag: () => drag }
}
const open = async (w: VueWrapper<any>) => { await w.find('.mh-handle').trigger('click'); await flush() }
const action = (w: VueWrapper<any>, mode: 'copy' | 'move') => w.find(`[data-action="${mode}"]`)

describe('createDwell', () => {
  it('completes at holdMs, reports the progress, and cancels on leave', async () => {
    const onHold = vi.fn()
    const d = createDwell({ holdMs: 700, onHold })
    d.enter('a')
    expect(d.id).toBe('a')
    await vi.advanceTimersByTimeAsync(350)
    expect(d.progress).toBeGreaterThan(0.3)
    expect(d.progress).toBeLessThan(0.7)
    await vi.advanceTimersByTimeAsync(349)
    expect(onHold).not.toHaveBeenCalled()
    d.leave('a')
    expect(d.id).toBeNull()
    expect(d.progress).toBe(0)
    await vi.advanceTimersByTimeAsync(2000)
    expect(onHold).not.toHaveBeenCalled()
    d.enter('a')
    await vi.advanceTimersByTimeAsync(700)
    expect(onHold).toHaveBeenCalledTimes(1)
    expect(onHold).toHaveBeenCalledWith('a')
    expect(d.id).toBeNull()
  })

  it('does not fire again until the pointer has left, and switching element restarts', async () => {
    const onHold = vi.fn()
    const d = createDwell({ onHold })                      // default 700
    d.enter('a')
    await vi.advanceTimersByTimeAsync(700)
    d.enter('a')
    await vi.advanceTimersByTimeAsync(2000)
    expect(onHold).toHaveBeenCalledTimes(1)
    d.leave('a')
    d.enter('a')
    await vi.advanceTimersByTimeAsync(700)
    expect(onHold).toHaveBeenCalledTimes(2)
    d.enter('b')
    await vi.advanceTimersByTimeAsync(400)
    d.enter('c')                                           // a hold on one element at a time
    await vi.advanceTimersByTimeAsync(400)
    expect(onHold).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(300)
    expect(onHold).toHaveBeenLastCalledWith('c')
  })

  it('is off with 0 or false, and follows a getter', async () => {
    const onHold = vi.fn()
    let ms: number | false = 0
    const d = createDwell({ holdMs: () => ms, onHold })
    d.enter('a')
    expect(d.id).toBeNull()
    ms = false
    d.enter('a')
    await vi.advanceTimersByTimeAsync(5000)
    expect(onHold).not.toHaveBeenCalled()
    ms = 200
    d.enter('a')
    await vi.advanceTimersByTimeAsync(200)
    expect(onHold).toHaveBeenCalledTimes(1)
  })

  it('completes when requestAnimationFrame never fires', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const onHold = vi.fn()
    const d = createDwell({ holdMs: 500, onHold })
    d.enter('a')
    await vi.advanceTimersByTimeAsync(500)
    expect(onHold).toHaveBeenCalledWith('a')
  })

  it('keeps the delay under reduced motion and only steps the progress', async () => {
    const onHold = vi.fn()
    const d = createDwell({ holdMs: 800, reduced: () => true, onHold })
    d.enter('a')
    await vi.advanceTimersByTimeAsync(300)
    expect(d.progress).toBe(0.25)
    await vi.advanceTimersByTimeAsync(400)
    expect(onHold).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(onHold).toHaveBeenCalledTimes(1)
  })

  it('dispose cancels the hold', async () => {
    const onHold = vi.fn()
    const d = createDwell({ onHold })
    d.enter('a')
    d.dispose()
    await vi.advanceTimersByTimeAsync(2000)
    expect(onHold).not.toHaveBeenCalled()
  })
})

describe('controller: mode chips', () => {
  it('has nothing of the aim paradigm', () => {
    const drag = createHandoffDrag(fakeHandoff([T('a')]).handoff)
    for (const name of ['aimed', 'aim', 'selecting', 'setSelecting']) expect(name in drag).toBe(false)
    drag.dispose()
  })

  it('overAction follows the drag with the slop rule; targets keep their own hit test', () => {
    const f = fakeHandoff([T('a'), T('b')])
    const drag = createHandoffDrag(f.handoff, { slop: 6 })
    const chipA = document.createElement('i')
    const copy = document.createElement('i')
    const move = document.createElement('i')
    rect(chipA, 0, 0, 100, 40)
    rect(copy, 0, 200, 100, 40)
    rect(move, 120, 200, 100, 40)
    drag.register('a', chipA)
    drag.registerAction('copy', copy)
    drag.registerAction('move', move)
    drag.start({ x: 50, y: 20 })
    expect(drag.over).toBe('a')
    expect(drag.overAction).toBeNull()
    drag.move({ x: 50, y: 195 })                            // 5 px above: inside the slop
    expect(drag.over).toBeNull()
    expect(drag.overAction).toBe('copy')
    drag.move({ x: 50, y: 150 })                            // 50 px away
    expect(drag.overAction).toBeNull()
    drag.move({ x: 130, y: 220 })
    expect(drag.overAction).toBe('move')
    drag.move({ x: 50, y: 150 })
    expect(drag.overAction).toBeNull()
    drag.registerAction('move', null)
    drag.move({ x: 130, y: 220 })
    expect(drag.overAction).toBeNull()
    drag.cancel()
    expect(drag.overAction).toBeNull()
    drag.dispose()
  })

  it('end over a mode chip sets the mode, sends nothing, keeps the band open; a drop on a target then sends in it', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const drag = createHandoffDrag(f.handoff, { closeDelay: 0 })
    const copy = document.createElement('i')
    const chipB = document.createElement('i')
    rect(copy, 0, 200, 100, 40)
    rect(chipB, 0, 0, 100, 40)
    drag.registerAction('copy', copy)
    drag.register('b', chipB)
    drag.start({ x: 0, y: 100 })
    expect(drag.mode).toBe('move')
    expect(await drag.end({ x: 50, y: 220 })).toBeNull()
    expect(f.send).not.toHaveBeenCalled()
    expect(drag.mode).toBe('copy')
    expect(drag.active).toBe(true)
    expect(drag.dragging).toBe(false)
    expect(drag.over).toBeNull()
    expect(drag.overAction).toBeNull()
    drag.start({ x: 0, y: 100 })                            // a second drag: the mode stays
    expect(drag.mode).toBe('copy')
    const done = drag.end({ x: 50, y: 20 })
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'copy' })
    await done
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenCalledWith('b', { mode: 'copy' })
    drag.dispose()
  })

  it('a click on a target after a mode chip was dropped on sends in that mode', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { closeDelay: 0 })
    const copy = document.createElement('i')
    rect(copy, 0, 200, 100, 40)
    drag.registerAction('copy', copy)
    drag.start({ x: 0, y: 0 })
    await drag.end({ x: 50, y: 220 })
    const sent = drag.send('a')
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'copy' })
    await sent
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
    drag.dispose()
  })

  it('an end away from every chip behaves as before: no target closes, a target sends', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { closeDelay: 0 })
    const chip = document.createElement('i')
    const copy = document.createElement('i')
    rect(chip, 0, 0, 100, 40)
    rect(copy, 0, 200, 100, 40)
    drag.register('a', chip)
    drag.registerAction('copy', copy)
    drag.start({ x: 0, y: 100 })
    expect(await drag.end({ x: 300, y: 300 })).toBeNull()
    expect(drag.active).toBe(false)
    expect(drag.mode).toBe('move')
    drag.start({ x: 0, y: 100 })
    const done = drag.end({ x: 50, y: 20 })
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'move' })
    await done
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'move' })
    drag.dispose()
  })

  it('the chosen mode is sticky: it stays after the band closes and opens again', () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    drag.toggle()
    drag.setMode('copy')
    drag.toggle()
    expect(drag.active).toBe(false)
    expect(drag.mode).toBe('copy')
    drag.toggle()
    expect(drag.mode).toBe('copy')
    drag.cancel()
    expect(drag.mode).toBe('copy')
    drag.dispose()
  })
})

describe('MHandoffActions', () => {
  it('is shown only while open and with a target; Copier then Envoyer with Lucide icons', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f)
    expect(w.find('.mh-actions').exists()).toBe(false)
    await open(w)
    expect(w.find('.mh-actions').attributes('aria-label')).toBe('Mode d’envoi')
    const chips = w.findAll('.mh-action')
    expect(chips.map((c) => c.text())).toEqual(['Copier', 'Envoyer'])
    expect(chips[0]!.find('svg').html()).toContain('rect')               // copy
    expect(chips[1]!.find('svg').html()).toContain('M20.7 3.3 9.34 14.66') // send
    expect(w.find('.mh-actions').attributes('data-gos-no-drag')).toBeDefined()
    expect(w.find('.mh-actions').attributes('data-gos-no-air')).toBeDefined()
    expect(w.find('.mh-actions__hint').exists()).toBe(false)
    f.setTargets([])
    await flush()
    expect(w.find('.mh-actions').exists()).toBe(false)
  })

  it('is a radio group of real buttons with a roving tabindex that follows the mode', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    expect(w.find('.mh-actions').attributes('role')).toBe('radiogroup')
    const chips = w.findAll('.mh-action')
    expect(chips.every((c) => c.element.tagName === 'BUTTON' && c.attributes('type') === 'button' && c.attributes('role') === 'radio')).toBe(true)
    // the default mode is a move: Envoyer is the active chip
    expect(chips.map((c) => c.attributes('aria-checked'))).toEqual(['false', 'true'])
    expect(chips.map((c) => c.attributes('tabindex'))).toEqual(['-1', '0'])
    expect(chips.map((c) => c.attributes('data-active') !== undefined)).toEqual([false, true])
    drag().setMode('copy')                                               // from outside
    await flush()
    expect(chips.map((c) => c.attributes('aria-checked'))).toEqual(['true', 'false'])
    expect(chips.map((c) => c.attributes('tabindex'))).toEqual(['0', '-1'])
    expect(chips.map((c) => c.attributes('data-active') !== undefined)).toEqual([true, false])
  })

  it('the active chip follows Alt held during a drag', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    const w = mountIt(MHandoffActions, { drag })
    drag.start({ x: 0, y: 0 }, { alt: true })
    await flush()
    expect(action(w, 'copy').attributes('data-active')).toBeDefined()
    expect(action(w, 'move').attributes('data-active')).toBeUndefined()
    drag.move({ x: 5, y: 5 }, { alt: false })
    await flush()
    expect(action(w, 'move').attributes('aria-checked')).toBe('true')
    drag.dispose()
  })

  it('a click sets the mode, never sends, and keeps the band open', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    await action(w, 'copy').trigger('click')
    expect(drag().mode).toBe('copy')
    expect(action(w, 'copy').attributes('data-active')).toBeDefined()
    expect(drag().active).toBe(true)
    await action(w, 'move').trigger('click')
    expect(drag().mode).toBe('move')
    expect(f.send).not.toHaveBeenCalled()
    expect(w.find('.mh-actions').exists()).toBe(true)
  })

  it('a hover hold sets the mode after holdMs, shows the progress, and leaving cancels', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    const chip = action(w, 'copy')
    fire(chip.element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(350)
    await flush()
    expect(chip.attributes('data-holding')).toBeDefined()
    const v = Number((chip.element as HTMLElement).style.getPropertyValue('--mh-hold'))
    expect(v).toBeGreaterThan(0.3)
    expect(v).toBeLessThan(0.7)
    fire(chip.element, 'pointerleave')
    await flush()
    expect(chip.attributes('data-holding')).toBeUndefined()
    await vi.advanceTimersByTimeAsync(2000)
    expect(drag().mode).toBe('move')
    fire(chip.element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(700)
    await flush()
    expect(drag().mode).toBe('copy')
    expect(chip.attributes('data-holding')).toBeUndefined()
    expect(f.send).not.toHaveBeenCalled()
    expect(drag().active).toBe(true)
  })

  it('holding the chip that is already active starts nothing', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f)
    await open(w)
    const active = action(w, 'move')
    fire(active.element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(300)
    await flush()
    expect(active.attributes('data-holding')).toBeUndefined()
    expect((active.element as HTMLElement).style.getPropertyValue('--mh-hold')).toBe('')
  })

  it('a touch pointerenter does not start a hold; holdMs 0 or false is click only', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    fire(action(w, 'copy').element, 'pointerenter', 0, 0, 'touch')
    await vi.advanceTimersByTimeAsync(2000)
    expect(drag().mode).toBe('move')
    await w.setProps({ holdMs: 0 })
    fire(action(w, 'copy').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(2000)
    expect(drag().mode).toBe('move')
    await w.setProps({ holdMs: false })
    fire(action(w, 'copy').element, 'pointerleave')
    fire(action(w, 'copy').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(2000)
    expect(drag().mode).toBe('move')
    await action(w, 'copy').trigger('click')
    expect(drag().mode).toBe('copy')
  })

  it('a hold during a drag (overAction) sets the mode, and the drag goes on to a target chip whose drop sends in it', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 300, 300)
    fire(handle.element, 'pointermove', 300, 260)
    await nextTick()
    rect(action(w, 'copy').element, 10, 200, 100, 50)
    rect(action(w, 'move').element, 130, 200, 100, 50)
    rect(w.find('.mh-chip').element, 10, 20)
    fire(handle.element, 'pointermove', 40, 220)                         // on Copier
    await flush()
    await vi.advanceTimersByTimeAsync(400)
    fire(handle.element, 'pointermove', 400, 120)                        // off the chip: cancelled
    await flush()
    await vi.advanceTimersByTimeAsync(1500)
    expect(drag().mode).toBe('move')
    fire(handle.element, 'pointermove', 40, 220)
    await flush()
    await vi.advanceTimersByTimeAsync(700)
    await flush()
    expect(drag().mode).toBe('copy')
    expect(drag().dragging).toBe(true)
    expect(f.send).not.toHaveBeenCalled()
    fire(handle.element, 'pointermove', 40, 40)                          // on the target chip
    await flush()
    fire(handle.element, 'pointerup', 40, 40)
    await flush()
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
  })

  it('a drop on a mode chip at the end of a drag sets the mode and keeps the band open', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 300, 300)
    fire(handle.element, 'pointermove', 300, 260)
    await nextTick()
    rect(action(w, 'copy').element, 10, 200, 100, 50)
    fire(handle.element, 'pointermove', 40, 220)
    await flush()
    fire(handle.element, 'pointerup', 40, 220)
    await flush()
    expect(drag().mode).toBe('copy')
    expect(drag().active).toBe(true)
    expect(drag().dragging).toBe(false)
    expect(f.send).not.toHaveBeenCalled()
    expect(action(w, 'copy').attributes('aria-checked')).toBe('true')
    expect(w.find('.mh-actions').exists()).toBe(true)
    await w.find('.mh-chip').trigger('click')                            // a click on the target then sends in that mode
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
  })

  it('does not offer a mode that no target accepts; the remaining chip is drawn active', async () => {
    const f = fakeHandoff([T('a', { kind: 'bridge' })])
    const w2 = mountIt(MHandoff, { handoff: f.handoff, actions: true, options: { modeFor: (t: TargetLike, r: string) => (t.kind === 'bridge' ? 'copy' : r) } }, { default: () => h(MHandoffHandle) })
    await open(w2)
    expect(w2.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['copy'])
    expect(w2.find('.mh-action').attributes('aria-checked')).toBe('true')   // ctl.mode is a move, the chip is active anyway
    expect(w2.find('.mh-action').attributes('tabindex')).toBe('0')
    fire(w2.find('.mh-action').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(1500)
    await flush()
    expect(w2.find('.mh-action').attributes('data-holding')).toBeUndefined()
    f.setTargets([T('a', { kind: 'bridge' }), T('b')])                     // b takes a move: both are offered again
    await flush()
    expect(w2.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['copy', 'move'])
    expect(w2.findAll('.mh-action').map((c) => c.attributes('aria-checked'))).toEqual(['false', 'true'])
    const w3 = mountIt(MHandoff, { handoff: fakeHandoff([T('a')]).handoff, actions: true, options: { modeFor: (_t: TargetLike, r: string) => (r === 'copy' ? 'move' : r) } }, { default: () => h(MHandoffHandle) })
    await open(w3)
    expect(w3.findAll('.mh-action').map((c) => c.attributes('data-action'))).toEqual(['move'])
    expect(w3.find('.mh-action').attributes('aria-checked')).toBe('true')
  })

  it('is aria-disabled while a send is in progress: no click effect, no hold', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    await w.find('.mh-chip').trigger('click')                            // sends
    expect(f.send).toHaveBeenCalledTimes(1)
    await flush()
    expect(w.findAll('.mh-action').every((c) => c.attributes('aria-disabled') === 'true')).toBe(true)
    await action(w, 'copy').trigger('click')
    expect(drag().mode).toBe('move')
    fire(action(w, 'copy').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(1500)
    expect(drag().mode).toBe('move')
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'move' })
    await flush()
    await vi.advanceTimersByTimeAsync(800)
    expect(w.find('.mh-actions').exists()).toBe(false)                   // the handoff closes as after any send
  })

  it('keyboard: arrows choose and move the focus, Space / Enter choose, Escape closes and refocuses the handle', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await open(w)
    expect(document.activeElement).toBe(w.find('.mh-chip').element)       // the band takes the focus, not the chips
    ;(action(w, 'move').element as HTMLElement).focus()
    await action(w, 'move').trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(action(w, 'copy').element)
    expect(drag().mode).toBe('copy')
    await action(w, 'copy').trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(action(w, 'move').element)
    expect(drag().mode).toBe('move')
    await action(w, 'move').trigger('keydown', { key: 'ArrowUp' })
    expect(drag().mode).toBe('copy')
    await action(w, 'copy').trigger('keydown', { key: 'ArrowDown' })
    expect(drag().mode).toBe('move')
    // Space and Enter on a button are its click
    await action(w, 'copy').trigger('click', { detail: 0 })
    expect(drag().mode).toBe('copy')
    expect(f.send).not.toHaveBeenCalled()
    await action(w, 'copy').trigger('keydown', { key: 'Escape' })
    expect(w.find('.mh-actions').exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('.mh-handle').element)
    expect(f.send).not.toHaveBeenCalled()
  })

  it('works on its own with a drag, at placement top; the mode stays after the band closes', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    const w = mountIt(MHandoffActions, { drag, placement: 'top' })
    drag.toggle()
    await flush()
    expect(w.find('.mh-actions').classes()).toContain('mh-actions--top')
    await action(w, 'copy').trigger('click')
    expect(drag.mode).toBe('copy')
    expect(f.send).not.toHaveBeenCalled()
    drag.toggle()
    await flush()
    drag.toggle()
    await flush()
    expect(action(w, 'copy').attributes('aria-checked')).toBe('true')
    drag.dispose()
  })
})

describe('MHandoffTargets modeSwitch', () => {
  it('false hides the switch, and the chips still send on click, Alt-click copies', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { closeDelay: 0 })
    const w = mountIt(MHandoffTargets, { drag, modeSwitch: false })
    drag.toggle()
    await flush()
    expect(w.find('.mh-switch').exists()).toBe(false)
    await w.find('.mh-chip').trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'move' })
    await flush()
    expect(drag.active).toBe(false)
    drag.toggle()
    drag.setMode('copy')
    await flush()
    expect(w.find('.mh-chip').attributes('aria-label')).toBe('Copier vers Écran a')   // the label follows the mode
    drag.dispose()
  })

  it('by default it behaves as before: the switch is drawn, a click sends, Alt-click copies, nothing else is added', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { closeDelay: 0 })
    const w = mountIt(MHandoffTargets, { drag })
    drag.toggle()
    await flush()
    expect(w.find('.mh-switch').exists()).toBe(true)
    const chip = w.find('.mh-chip')
    expect(chip.attributes('aria-label')).toBe('Envoyer vers Écran a')
    expect(chip.attributes('aria-pressed')).toBeUndefined()
    expect(chip.attributes('data-aimed')).toBeUndefined()
    expect(w.find('.mh-chip__fill').exists()).toBe(false)
    fire(chip.element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(2000)
    expect(f.send).not.toHaveBeenCalled()                                // no hold on the band
    await chip.trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'move' })
    await flush()
    drag.toggle()
    await flush()
    await chip.trigger('click', { altKey: true })
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    await w.findAll('.mh-switch__opt')[1]!.trigger('click')
    expect(drag.mode).toBe('copy')
    drag.dispose()
  })

  it('a drop on a target chip sends, with or without the switch', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 300, 300)
    fire(handle.element, 'pointermove', 300, 260)
    await nextTick()
    rect(w.find('.mh-chip').element, 10, 20)
    fire(handle.element, 'pointermove', 40, 40)
    await flush()
    await vi.advanceTimersByTimeAsync(1500)
    expect(f.send).not.toHaveBeenCalled()
    fire(handle.element, 'pointerup', 40, 40)
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'move' })
  })
})

describe('MHandoff with actions', () => {
  it('renders the mode chips opposite the band, the band without its switch, and lifts the notice while they are shown', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f, { placement: 'top' })
    await open(w)
    expect(w.find('.mh-band').classes()).toContain('mh-band--top')
    expect(w.find('.mh-switch').exists()).toBe(false)
    expect(w.find('.mh-actions').classes()).toContain('mh-actions--bottom')
    expect(w.find('.mh-notice-host').classes()).toContain('mh-notice-host--bottom')
    expect(w.find('.mh-notice-host').classes()).toContain('mh-notice-host--lifted')
    await w.setProps({ placement: 'bottom' })
    expect(w.find('.mh-actions').classes()).toContain('mh-actions--top')
    await w.find('.mh-handle').trigger('click')                         // closes
    await flush()
    expect(w.find('.mh-notice-host').classes()).not.toContain('mh-notice-host--lifted')
  })

  it('a click on a mode chip then on a target chip sends once, in that mode', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w } = draw(f)
    await open(w)
    await action(w, 'copy').trigger('click')
    expect(f.send).not.toHaveBeenCalled()
    await w.findAll('.mh-chip')[1]!.trigger('click')
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenCalledWith('b', { mode: 'copy' })
    expect(w.findAll('.mh-chip')[1]!.attributes('aria-label')).toBe('Copier vers Écran b')
  })

  it('forwards holdMs and texts to the mode chips', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = draw(f, { holdMs: 200, texts: { actionCopy: 'Copy', actionMove: 'Send', actionsLabel: 'Mode' } })
    await open(w)
    expect(w.findAll('.mh-action').map((c) => c.text())).toEqual(['Copy', 'Send'])
    expect(w.find('.mh-actions').attributes('aria-label')).toBe('Mode')
    fire(action(w, 'copy').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(200)
    await flush()
    expect(drag().mode).toBe('copy')
    expect(f.send).not.toHaveBeenCalled()
  })

  it('without actions nothing is added', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f, { actions: false })
    await open(w)
    expect(w.find('.mh-actions').exists()).toBe(false)
    expect(w.find('.mh-switch').exists()).toBe(true)
    expect(w.find('.mh-notice-host').classes()).not.toContain('mh-notice-host--lifted')
  })
})

describe('feedback of the mode chips', () => {
  const stubNavigator = (nav: Record<string, unknown>) => vi.stubGlobal('navigator', nav)

  it('armed() and picked() vibrate 5 and 12, only when vibrate is on and vibration exists', () => {
    const vibrate = vi.fn((_pattern: number | number[]) => true)
    stubNavigator({ vibrate })
    const fb = handoffFeedback({ sound: false })
    fb.armed()
    fb.picked()
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([5, 12])
    fb.set({ vibrate: false })
    fb.armed()
    fb.picked()
    expect(vibrate).toHaveBeenCalledTimes(2)
    fb.dispose()
    stubNavigator({})
    expect(() => handoffFeedback().armed()).not.toThrow()
  })

  it('does not vibrate before the first user gesture where the browser says so', () => {
    const vibrate = vi.fn((_pattern: number | number[]) => true)
    const activation = { hasBeenActive: false }
    stubNavigator({ vibrate, userActivation: activation })
    const fb = handoffFeedback({ sound: false })
    fb.armed()
    fb.picked()
    fb.sent()
    expect(vibrate).not.toHaveBeenCalled()
    activation.hasBeenActive = true
    fb.picked()
    expect(vibrate).toHaveBeenCalledWith(12)
    fb.dispose()
  })

  const spy = (): HandoffFeedback & { armed: ReturnType<typeof vi.fn>; picked: ReturnType<typeof vi.fn> } =>
    ({ aimed: vi.fn(), armed: vi.fn(), picked: vi.fn(), sent: vi.fn(), received: vi.fn(), cancelled: vi.fn(), set: vi.fn(), dispose: vi.fn() })

  it('bindHandoffFeedback with a drag: armed on a mode chip that would change the mode, picked when the mode changes', () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff)
    const copy = document.createElement('i')
    const move = document.createElement('i')
    rect(copy, 0, 200, 100, 40)
    rect(move, 120, 200, 100, 40)
    drag.registerAction('copy', copy)
    drag.registerAction('move', move)
    const fb = spy()
    const off = bindHandoffFeedback(fb, { drag })
    drag.setMode('copy')                                                 // closed: no tick
    drag.setMode('move')
    expect(fb.picked).not.toHaveBeenCalled()
    drag.start({ x: 300, y: 0 })
    drag.move({ x: 130, y: 220 })                                        // on Envoyer, the mode already
    expect(fb.armed).not.toHaveBeenCalled()
    drag.move({ x: 50, y: 220 })                                         // on Copier: it would change
    expect(fb.armed).toHaveBeenCalledTimes(1)
    drag.move({ x: 55, y: 225 })
    expect(fb.armed).toHaveBeenCalledTimes(1)                            // still the same chip
    drag.move({ x: 300, y: 0 })
    drag.move({ x: 50, y: 220 })
    expect(fb.armed).toHaveBeenCalledTimes(2)
    drag.setMode('copy')
    expect(fb.picked).toHaveBeenCalledTimes(1)
    drag.move({ x: 130, y: 220 })                                        // on Envoyer: would change back
    expect(fb.armed).toHaveBeenCalledTimes(3)
    drag.setMode('move')
    expect(fb.picked).toHaveBeenCalledTimes(2)
    drag.move({ x: 300, y: 0 }, { alt: true })                           // Alt changes it too
    drag.move({ x: 300, y: 0 }, { alt: false })
    expect(fb.picked).toHaveBeenCalledTimes(4)
    off()
    drag.move({ x: 50, y: 220 })
    drag.setMode('copy')
    drag.setMode('move')
    expect(fb.armed).toHaveBeenCalledTimes(3)
    expect(fb.picked).toHaveBeenCalledTimes(4)
    drag.dispose()
  })

  it('bindHandoffFeedback without a drag adds nothing, and null is accepted', () => {
    const fb = spy()
    const off = bindHandoffFeedback(fb, { drag: null })
    off()
    expect(fb.armed).not.toHaveBeenCalled()
    expect(fb.picked).not.toHaveBeenCalled()
  })
})
