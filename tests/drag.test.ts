import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'

// The controller is the core's job (tested there): here it is replaced by a recorder so the options Mastok gives it can be read and its callbacks called.
const made: any[] = []
vi.mock('gesture-os/drag', () => ({
  createDrag: vi.fn((root: HTMLElement, options: any) => {
    const drag = { root, options, cancel: vi.fn(), destroy: vi.fn(), state: { phase: 'idle' } }
    made.push(drag)
    return drag
  }),
}))

import { MDrag, MFlipGroup, MMoveSheet, dragPayload, setDragPayload, useDrag, vDragSource, vDropTarget } from '../src/drag'
import type { MoveDestination } from '../src/drag'

let wrappers: VueWrapper[] = []
const track = <T extends VueWrapper>(w: T): T => (wrappers.push(w), w)
beforeEach(() => {
  made.length = 0
  document.body.innerHTML = ''
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('v-drag-source / v-drop-target', () => {
  it('mark the element and bind the payload (an object, not a string)', async () => {
    const payload = ref<{ id: string }>({ id: 'a' })
    const show = ref(true)
    const Comp = defineComponent({
      setup: () => () =>
        show.value
          ? h('div', [
              withDirectives(h('i', { id: 's' }), [[vDragSource, payload.value]]),
              withDirectives(h('b', { id: 't' }), [[vDropTarget, { folder: 1 }]]),
            ])
          : h('div'),
    })
    const w = track(mount(Comp, { attachTo: document.body }))
    const s = document.getElementById('s')!
    const t = document.getElementById('t')!
    expect(s.hasAttribute('data-gos-drag')).toBe(true)
    expect(t.hasAttribute('data-gos-drop')).toBe(true)
    expect(dragPayload(s)).toBe(payload.value)
    expect(dragPayload(t)).toEqual({ folder: 1 })
    payload.value = { id: 'b' }
    await nextTick()
    expect(dragPayload(s)).toEqual({ id: 'b' })
    show.value = false
    await nextTick()
    expect(s.hasAttribute('data-gos-drag')).toBe(false)
    expect(dragPayload(s)).toEqual({}) // forgotten: back to the dataset copy
    w.unmount()
  })

  it('without a payload the dataset is the fallback; setDragPayload(undefined) forgets', () => {
    const el = document.createElement('div')
    el.dataset.id = 'x'
    expect(dragPayload(el)).toEqual({ id: 'x' })
    setDragPayload(el, 5)
    expect(dragPayload(el)).toBe(5)
    setDragPayload(el, undefined)
    expect(dragPayload(el)).toEqual({ id: 'x' })
  })
})

describe('MDrag', () => {
  const folder = { id: 'folder' }
  const card = { id: 'card' }
  function setup(props: Record<string, unknown> = {}) {
    const seen: any[] = []
    const Child = defineComponent({
      setup() {
        const ctx = useDrag()!
        seen.push(ctx)
        return () => h('div', { class: 'child' })
      },
    })
    const w = track(
      mount(MDrag, {
        props,
        slots: { default: () => [withDirectives(h('p', { id: 'src' }), [[vDragSource, card]]), withDirectives(h('p', { id: 'dst' }), [[vDropTarget, folder]]), h(Child)] },
        attachTo: document.body,
      }),
    )
    return { w, drag: made[made.length - 1], ctx: seen[seen.length - 1] }
  }

  it('creates the controller on its root and destroys it on unmount', () => {
    const { w, drag } = setup()
    expect(drag.root).toBe(w.element)
    w.unmount()
    expect(drag.destroy).toHaveBeenCalledTimes(1)
  })

  it('hands payloads, not strings, to data() and accept()', () => {
    const accept = vi.fn((s: any, t: any) => s.id === 'card' && t.id === 'folder')
    const { drag } = setup({ accept })
    const src = document.getElementById('src')!
    const dst = document.getElementById('dst')!
    expect(drag.options.data(src)).toBe(card)
    expect(drag.options.accept(src, dst)).toBe(true)
    expect(accept).toHaveBeenCalledWith(card, folder)
    expect(drag.options.accept(dst, src)).toBe(false)
  })

  it('a throwing accept is a refusal; no accept accepts everything', () => {
    const a = setup({ accept: () => { throw new Error('x') } })
    expect(a.drag.options.accept(document.getElementById('src'), document.getElementById('dst'))).toBe(false)
    const b = setup()
    expect(b.drag.options.accept(document.getElementById('src'), document.getElementById('dst'))).toBe(true)
  })

  it('passes the options through and nothing else', () => {
    const { drag } = setup({ holdMs: 250, openDelayMs: null, ghost: false, scroll: false })
    expect(drag.options).toMatchObject({ holdMs: 250, openDelayMs: null, ghost: false, scroll: false })
    expect('ghostScale' in drag.options).toBe(false)
  })

  it('reflects the drag in state and emits start / over / open / drop with payloads', async () => {
    const { w, drag, ctx } = setup()
    const src = document.getElementById('src')!
    const dst = document.getElementById('dst')!
    const info = { source: src, data: card, x: 1, y: 2, pointer: 'mouse' as const }
    drag.options.onStart(info)
    expect(ctx.state).toMatchObject({ phase: 'dragging', source: card, pointer: 'mouse' })
    drag.options.onOver({ ...info, target: dst, accepted: true })
    expect(ctx.state).toMatchObject({ over: folder, accepted: true })
    drag.options.onOpen({ ...info, target: dst })
    drag.options.onDrop({ ...info, target: dst })
    expect(ctx.state).toMatchObject({ phase: 'idle', source: null, over: null, accepted: false })
    expect(w.emitted('start')![0]![0]).toMatchObject({ source: card, sourceEl: src })
    expect(w.emitted('over')![0]![0]).toMatchObject({ target: folder, accepted: true })
    expect(w.emitted('open')![0]![0]).toMatchObject({ target: folder })
    expect(w.emitted('drop')![0]![0]).toMatchObject({ source: card, target: folder, targetEl: dst })
  })

  it('a cancel carries its reason, and the target of a refusal', () => {
    const { w, drag, ctx } = setup()
    const src = document.getElementById('src')!
    const info = { source: src, data: card, x: 0, y: 0, pointer: 'touch' as const }
    drag.options.onStart(info)
    drag.options.onCancel({ ...info, reason: 'outside' })
    drag.options.onStart(info)
    drag.options.onCancel({ ...info, reason: 'refused', target: document.getElementById('dst') })
    expect(ctx.state.phase).toBe('idle')
    expect(w.emitted('cancel')![0]![0]).toMatchObject({ reason: 'outside', target: null })
    expect(w.emitted('cancel')![1]![0]).toMatchObject({ reason: 'refused', target: folder })
  })

  it('canDrop of the context is the same rule; disabled makes no controller', async () => {
    const { ctx } = setup({ accept: (s: any, t: any) => t.id !== 'nope' })
    expect(ctx.canDrop(card, folder)).toBe(true)
    expect(ctx.canDrop(card, { id: 'nope' })).toBe(false)
    const n = made.length
    setup({ disabled: true })
    expect(made.length).toBe(n)
  })

  it('an equal option written inline (scroll, ghost, multiple) keeps the controller', async () => {
    const { w } = setup({ scroll: { zone: 40 }, ghost: (el: HTMLElement) => el, multiple: () => true })
    const n = made.length
    await w.setProps({ scroll: { zone: 40 }, ghost: (el: HTMLElement) => el, multiple: () => false })
    expect(made.length).toBe(n)
    await w.setProps({ scroll: { zone: 20 } })
    expect(made.length).toBe(n + 1)
    expect(made.at(-1).options.scroll).toEqual({ zone: 20 })
  })

  it('a new inline ghost function is the one called, without a new controller', async () => {
    const first = document.createElement('i')
    const second = document.createElement('b')
    const { w, drag } = setup({ ghost: () => first })
    await w.setProps({ ghost: () => second })
    expect(drag.options.ghost(document.getElementById('src'))).toBe(second)
  })

  it('a change during a drag is applied once the drag has ended', async () => {
    const { w, drag } = setup({ holdMs: 300 })
    const info = { source: document.getElementById('src')!, data: card, x: 0, y: 0, pointer: 'mouse' as const }
    drag.options.onStart(info)
    await w.setProps({ holdMs: 500 })
    expect(drag.destroy).not.toHaveBeenCalled()
    drag.options.onDrop({ ...info, target: document.getElementById('dst') })
    // not at once: the click that follows the release is still swallowed by this controller
    expect(drag.destroy).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(drag.destroy).toHaveBeenCalledTimes(1))
    expect(made.at(-1).options.holdMs).toBe(500)
  })

  it('disabled during a drag cancels it at once, as before', async () => {
    const { w, drag } = setup()
    drag.options.onStart({ source: document.getElementById('src')!, data: card, x: 0, y: 0, pointer: 'mouse' })
    await w.setProps({ disabled: true })
    expect(drag.destroy).toHaveBeenCalledTimes(1)
  })

  it('passes multiple, attach and priority, and leaves them out when not given', () => {
    const none = setup().drag.options
    expect(['multiple', 'attach', 'priority'].filter((k) => k in none)).toEqual([])
    const { drag } = setup({ multiple: true, attach: false, priority: 20 })
    expect(drag.options).toMatchObject({ multiple: true, attach: false, priority: 20 })
  })

  it('a multiple function receives payloads; a throw is a refusal', () => {
    const multiple = vi.fn((a: any, b: any) => a.id === 'card' && b.id === 'folder')
    const { drag } = setup({ multiple })
    const src = document.getElementById('src')!
    const dst = document.getElementById('dst')!
    expect(drag.options.multiple(src, dst)).toBe(true)
    expect(multiple).toHaveBeenCalledWith(card, folder)
    const t = setup({ multiple: () => { throw new Error('x') } })
    expect(t.drag.options.multiple(document.getElementById('src'), document.getElementById('dst'))).toBe(false)
  })

  it('events carry everything dragged', () => {
    const { w, drag } = setup({ multiple: true })
    const src = document.getElementById('src')!
    const other = document.getElementById('dst')!
    drag.options.onDrop({ source: src, data: card, sources: [src, other], items: [card, folder], x: 0, y: 0, pointer: 'touch', target: other })
    expect(w.emitted('drop')![0]![0]).toMatchObject({ source: card, sources: [card, folder], sourceEls: [src, other] })
  })

  it('emits hold-progress while a finger waits', () => {
    const { w, drag } = setup()
    const src = document.getElementById('src')!
    setDragPayload(src, card)
    drag.options.onHoldProgress({ source: src, progress: 0.5, phase: 'move' })
    expect(w.emitted('hold-progress') ?? w.emitted('holdProgress')).toEqual([[{ source: card, sourceEl: src, progress: 0.5, phase: 'move' }]])
  })

  it('a changed option makes a new controller and cancels the old one', async () => {
    const { w, drag } = setup({ holdMs: 300 })
    await w.setProps({ holdMs: 500 })
    expect(drag.destroy).toHaveBeenCalled()
    expect(made.at(-1).options.holdMs).toBe(500)
  })
})

describe('MMoveSheet', () => {
  const dests: MoveDestination[] = [
    { id: 'root', label: 'Library', depth: 0 },
    { id: 'a', label: 'Stitch', depth: 1 },
    { id: 'b', label: 'Roses', depth: 2 },
    { id: 'c', label: 'Knit', depth: 1 },
  ]
  const accept = (src: { id: string }, dst: { id: string }) => dst.id !== 'b' && dst.id !== src.id
  const withPayload = dests.map((d) => ({ ...d, payload: { id: d.id } }))
  const body = () => document.body
  const options = () => [...body().querySelectorAll<HTMLElement>('.mms-option')]
  function open(props: Record<string, unknown> = {}) {
    return track(mount(MMoveSheet, { props: { open: true, destinations: withPayload, source: { id: 'x' }, accept, ...props }, attachTo: document.body }))
  }

  it('greys the destinations the same accept refuses, and shows where it is already', async () => {
    open({ current: 'root' })
    await nextTick()
    expect(options().map((o) => o.getAttribute('aria-disabled'))).toEqual(['true', null, 'true', null])
    expect(options()[0]!.textContent).toContain('ici')
    expect(options()[2]!.textContent).toContain('indisponible')
    expect(options()[2]!.style.getPropertyValue('--mms-depth')).toBe('2')
  })

  it('the target given to accept is the payload, else the id', async () => {
    const fn = vi.fn(() => true)
    open({ accept: fn, destinations: [{ id: 'p', label: 'P', depth: 0 }, { id: 'q', label: 'Q', depth: 0, payload: { q: 1 } }], source: 'S' })
    await nextTick()
    expect(fn).toHaveBeenCalledWith('S', 'p')
    expect(fn).toHaveBeenCalledWith('S', { q: 1 })
  })

  it('keyboard: arrows skip refusals, Enter moves and announces, focus is inside', async () => {
    const w = open({ item: 'Rose' })
    await nextTick()
    await nextTick()
    const panel = body().querySelector<HTMLElement>('.mms-panel')!
    expect(document.activeElement).toBe(panel)
    expect(options().findIndex((o) => o.classList.contains('is-active'))).toBe(0) // root accepts here (no `current`)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    expect(options()[1]!.classList.contains('is-active')).toBe(true)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await nextTick()
    expect(options()[3]!.classList.contains('is-active')).toBe(true) // 'Roses' skipped
    expect(body().querySelector('.mms-list')!.getAttribute('aria-activedescendant')).toBe(options()[3]!.id)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    await nextTick()
    expect((w.emitted('move')![0]![0] as MoveDestination).id).toBe('c')
    expect(w.emitted('update:open')![0]).toEqual([false])
    expect(body().querySelector('.mms-live')!.textContent).toBe('Rose déplacé vers Knit')
  })

  it('a click on a refusal moves nothing and says so; Escape closes', async () => {
    const w = open()
    await nextTick()
    options()[2]!.click()
    await nextTick()
    await nextTick()
    expect(w.emitted('move')).toBeUndefined()
    expect(w.emitted('refuse')![0]![0]).toMatchObject({ id: 'b' })
    expect(body().querySelector('.mms-live')!.textContent).toBe('Roses ne peut pas recevoir cet élément')
    body().querySelector('.mms-panel')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(w.emitted('update:open')![0]).toEqual([false])
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('English texts through the locale prop of createMastok-less texts override', async () => {
    open({ texts: { title: 'Move…' } })
    await nextTick()
    expect(body().querySelector('.mms-title')!.textContent).toBe('Move…')
  })

  it('says when there is nowhere to go', async () => {
    open({ accept: () => false })
    await nextTick()
    await nextTick()
    expect(body().querySelector('.mms-live')!.textContent).toBe('Aucune destination')
  })
})

describe('MFlipGroup', () => {
  // happy-dom has no layout: give the items a height so the fold and the unfold have something to move.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const h = this.style.height.endsWith('px') ? parseFloat(this.style.height) : 40
      return { x: 0, y: 0, top: 0, left: 0, width: 100, height: h, right: 100, bottom: h, toJSON() {} } as DOMRect
    })
  })
  afterEach(() => vi.restoreAllMocks())
  const reduced = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))

  function group(initial: string[]) {
    const ids = ref(initial)
    const Comp = defineComponent({
      setup: () => () => h(MFlipGroup, { tag: 'ul', ms: 300 }, () => ids.value.map((id) => h('li', { key: id, id: `i-${id}` }, id))),
    })
    const w = track(mount(Comp, { attachTo: document.body, global: { stubs: { transition: false, 'transition-group': false } } }))
    return { ids, w, li: (id: string) => document.getElementById(`i-${id}`) as HTMLElement | null }
  }

  it('a leaver is not removed at once: it keeps its height, then folds, then goes', async () => {
    reduced(false)
    vi.useFakeTimers()
    const { ids, li } = group(['a', 'b', 'c'])
    const b = li('b')!
    const seen: string[] = []
    const mo = new MutationObserver((rs) => rs.forEach((r) => seen.push(r.oldValue ?? '')))
    mo.observe(b, { attributes: true, attributeFilter: ['style'], attributeOldValue: true })
    ids.value = ['a', 'c']
    await nextTick()
    await vi.advanceTimersByTimeAsync(10)
    expect(li('b')).toBe(b) // still there
    // The first frame is its own height (40px, a fixed value to start from), then the fold is set with the transition: no jump.
    const heights = [...seen, b.getAttribute('style') ?? ''].map((v) => /(?:^|;\s*)height:\s*([^;]+)/.exec(v)?.[1])
    expect(heights).toContain('40px')
    expect(heights.at(-1)).toBe('0px')
    expect(b.style.transition).toContain('300ms')
    expect(b.style.transition).toContain('--ease-in-out')
    expect(b.style.opacity).toBe('0')
    await vi.advanceTimersByTimeAsync(400)
    expect(li('b')).toBeNull()
  })

  it('an arriver starts folded (height 0) in the same tick and opens to its own height', async () => {
    reduced(false)
    vi.useFakeTimers()
    const { ids, li } = group(['a'])
    ids.value = ['a', 'n']
    await nextTick()
    const n = li('n')!
    expect(n.style.height).toBe('40px') // `listEnter` ran after the insertion: folded, measured, now opening
    expect(n.style.opacity).toBe('1')
    await vi.advanceTimersByTimeAsync(400)
    expect(n.style.height).toBe('') // inline styles cleared: back to the stylesheet
    expect(n.style.transition).toBe('')
  })

  it('reduced motion: nothing moves, nothing fades — gone at once, there at once', async () => {
    reduced(true)
    vi.useFakeTimers()
    const { ids, li } = group(['a', 'b'])
    ids.value = ['a']
    await nextTick()
    expect(li('b')).toBeNull()
    ids.value = ['a', 'n']
    await nextTick()
    const n = li('n')!
    expect(n.style.height).toBe('')
    expect(n.style.opacity).toBe('')
    expect(n.style.transition).toBe('')
  })

  it('a reorder keeps the nodes (stable keys): nothing is re-created', async () => {
    reduced(false)
    const { ids, li } = group(['a', 'b', 'c'])
    const before = ['a', 'b', 'c'].map((i) => li(i))
    ids.value = ['c', 'a', 'b']
    await nextTick()
    expect(['a', 'b', 'c'].map((i) => li(i))).toEqual(before)
  })

  it('grid mode: a leaver leaves the flow where it stood and fades', async () => {
    reduced(false)
    vi.useFakeTimers()
    const ids = ref(['a', 'b'])
    const w = track(mount(defineComponent({ setup: () => () => h(MFlipGroup, { mode: 'grid' }, () => ids.value.map((id) => h('div', { key: id, id: `i-${id}` }))) }), { attachTo: document.body, global: { stubs: { transition: false, 'transition-group': false } } }))
    const b = document.getElementById('i-b')!
    ids.value = ['a']
    await nextTick()
    expect(b.style.position).toBe('absolute')
    await vi.advanceTimersByTimeAsync(10)
    expect(b.style.opacity).toBe('0')
    await vi.advanceTimersByTimeAsync(400)
    expect(document.getElementById('i-b')).toBeNull()
    expect(w.element.classList.contains('mfg--grid')).toBe(true)
  })
})
