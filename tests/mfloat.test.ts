import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { MFloat, MResizeHandle, provideMFloatTexts } from '../src'

let panels: Panels
let wrappers: VueWrapper[] = []

beforeEach(() => {
  panels = createPanels({ autosave: false })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  panels.destroy()
  document.body.innerHTML = ''
})

type Props = Record<string, unknown>
function mountFloat(props: Props = {}, slots: Record<string, () => unknown> = {}) {
  const w = mount(MFloat as any, {
    props: { id: 'w', title: 'Windy', ...props },
    slots: { default: () => 'content', ...slots } as never,
    global: { provide: { [panelsKey as symbol]: panels } },
    attachTo: document.body,
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const btn = (w: VueWrapper<any>, label: RegExp) =>
  w.findAll('button').find((b) => label.test(b.attributes('aria-label') ?? ''))!

const flushTransition = async () => { await new Promise((r) => setTimeout(r, 30)); await nextTick() }

describe('MFloat', () => {
  it('renders title, subtitle and an icon slot', () => {
    const w = mountFloat({ subtitle: 'sub' }, { icon: () => h('i', { class: 'mine' }) })
    expect(w.find('.m-float__title').text()).toBe('Windy')
    expect(w.find('.m-float__sub').text()).toBe('sub')
    expect(w.find('.m-float__icon .mine').exists()).toBe(true)
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('Windy')
  })

  it('renders an icon component', () => {
    const Icon = defineComponent({ props: { size: Number }, setup: (p) => () => h('b', { class: 'ic', 'data-size': p.size }) })
    const w = mountFloat({ icon: Icon })
    expect(w.find('.ic').attributes('data-size')).toBe('14')
  })

  it('applies size classes (default sm)', () => {
    expect(mountFloat({ id: 'a' }).classes()).toContain('m-float--sm')
    expect(mountFloat({ id: 'b', size: 'md' }).classes()).toContain('m-float--md')
    expect(mountFloat({ id: 'c', size: 'lg' }).classes()).toContain('m-float--lg')
  })

  it('draws only Lucide-style inline svg (no emoji, no icon font)', () => {
    const w = mountFloat()
    const svgs = w.findAll('button svg.m-float__svg')
    expect(svgs.length).toBe(5) // reset, collapse, opacity, lock, close
    for (const s of svgs) expect(s.attributes('stroke-width')).toBe('2')
  })

  it('builds the panel definition from its props', () => {
    mountFloat({ id: 'd1', width: 300, fit: true, scrollable: true, side: 'r', arrangeOrder: 2 })
    const def = panels.get('d1')!.def
    expect(def.width).toBe(300)
    expect(def.fit).toEqual({ max: 720 })
    expect(def.resize).toBe('xy')
    expect(def.minWidth).toBe('content')
    expect(def.defaultPosition).toEqual({ anchor: 'top-right', x: 8, y: 8 })
    expect(def.arrangeOrder).toBe(2)

    mountFloat({ id: 'd2' })
    const d2 = panels.get('d2')!.def
    expect(d2.fit).toBe(false)
    expect(d2.resize).toBe('x')
    expect(d2.width).toBe(280)

    mountFloat({ id: 'd3', fit: { max: 400 }, resize: 'none', scrollable: true, minWidth: 200, defaultPosition: { anchor: 'bottom-left', x: 1, y: 2 } })
    const d3 = panels.get('d3')!.def
    expect(d3.fit).toEqual({ max: 400 })
    expect(d3.resize).toBe('none')
    expect(d3.minWidth).toBe(200)
    expect(d3.defaultPosition).toEqual({ anchor: 'bottom-left', x: 1, y: 2 })

    mountFloat({ id: 'd4', heightMode: 'max' })
    expect(panels.get('d4')!.def.resize).toBe('xy')
  })

  it('gives the grip a width-only cursor unless the height can change too', () => {
    expect(mountFloat({ id: 'ax1' }).find('.m-resize').classes()).toContain('m-resize--x')
    expect(mountFloat({ id: 'ax2', scrollable: true }).find('.m-resize').classes()).not.toContain('m-resize--x')
  })

  it('leaves the radius of the grip to the corner of the window (`--mf-radius`)', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const grip = mountFloat({ id: `rad-${size}`, size }).find('.m-resize')
      expect(grip.attributes('style')).not.toContain('--m-resize-radius')
      expect(grip.find('.m-resize__arc').attributes('width')).toBeUndefined()
    }
    expect(mount(MResizeHandle, { props: { radius: 32 } }).attributes('style')).toContain('--m-resize-radius: 32px')
  })

  it('has no grip for resize none or while pinned; collapsed, it is a width-only edge grip', async () => {
    const w = mountFloat({ id: 'g' })
    expect(w.find('.m-resize').exists()).toBe(true)
    panels.get('g')!.pin(true)
    await nextTick()
    await flushTransition()
    expect(w.find('.m-resize').exists()).toBe(false)
    panels.get('g')!.pin(false)
    panels.get('g')!.collapse(true)
    await nextTick()
    const grip = w.find('.m-resize')
    expect(grip.exists()).toBe(true)
    expect(grip.classes()).toEqual(expect.arrayContaining(['m-resize--edge', 'm-resize--x']))
    expect(w.classes()).toContain('m-float--grip-edge')
    panels.get('g')!.collapse(false)
    await nextTick()
    expect(w.find('.m-resize').classes()).not.toContain('m-resize--edge')
    expect(mountFloat({ id: 'g2', resize: 'none' }).find('.m-resize').exists()).toBe(false)
  })

  it('marks itself ready for gesture-os (nothing shows before)', async () => {
    const w = mountFloat()
    await new Promise((r) => setTimeout(r, 0))
    expect(w.element.hasAttribute('data-gos-ready')).toBe(true)
  })

  it('the lock button toggles pinned and aria-pressed', async () => {
    const w = mountFloat()
    const lock = btn(w, /Verrouiller/)
    expect(lock.attributes('aria-pressed')).toBe('false')
    await lock.trigger('click')
    expect(panels.get('w')!.state.pinned).toBe(true)
    expect(lock.attributes('aria-pressed')).toBe('true')
    expect(w.element.hasAttribute('data-gos-pinned')).toBe(true)
    await lock.trigger('click')
    expect(panels.get('w')!.state.pinned).toBe(false)
  })

  it('the collapse button collapses, and v-model:open follows both ways', async () => {
    const updates: boolean[] = []
    const w = mountFloat({ open: true, 'onUpdate:open': (v: boolean) => updates.push(v) })
    const toggle = btn(w, /Replier|Déplier/)
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    expect(panels.get('w')!.state.collapsed).toBe(true)
    expect(updates).toEqual([false])
    expect(w.element.hasAttribute('data-gos-collapsed')).toBe(true)
    expect(toggle.attributes('aria-expanded')).toBe('false')
    // The app follows the event (v-model): false, then true again.
    await w.setProps({ open: false })
    await w.setProps({ open: true })
    expect(panels.get('w')!.state.collapsed).toBe(false)
    await w.setProps({ open: false })
    expect(panels.get('w')!.state.collapsed).toBe(true)
  })

  it('starts collapsed when open is false', () => {
    mountFloat({ open: false })
    expect(panels.get('w')!.state.collapsed).toBe(true)
  })

  it('close hides the panel, emits close and renders nothing', async () => {
    const w = mountFloat()
    await btn(w, /Fermer/).trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
    expect(panels.get('w')!.state.visible).toBe(false)
    expect(w.find('.m-float').exists()).toBe(false)
    panels.get('w')!.show()
    await nextTick()
    expect(w.find('.m-float').exists()).toBe(true)
  })

  it('feature switches remove their buttons', () => {
    const w = mountFloat({ closable: false, pinnable: false, opacity: false, resettable: false, collapsible: false })
    expect(w.findAll('button').filter((b) => b.classes().includes('m-float__btn'))).toHaveLength(0)
  })

  it('the reset button appears after a move and puts the window back', async () => {
    const w = mountFloat({ id: 'r' })
    const reveal = w.find('.m-float__reveal')
    expect(reveal.classes()).not.toContain('m-float__reveal--on')
    expect(reveal.attributes('inert')).toBeDefined()
    panels.get('r')!.moveTo(120, 90)
    panels.get('r')!.resizeTo(400)
    await nextTick()
    expect(reveal.classes()).toContain('m-float__reveal--on')
    expect(reveal.attributes('inert')).toBeUndefined()
    await btn(w, /à sa place/).trigger('click')
    const s = panels.get('r')!.state
    expect([s.x, s.y, s.width, s.height]).toEqual([null, null, null, null])
    expect(w.emitted('change')!.length).toBeGreaterThan(0)
    await nextTick()
    expect(reveal.classes()).not.toContain('m-float__reveal--on')
  })

  it('emits change when moved by code', async () => {
    const w = mountFloat({ id: 'c' })
    panels.get('c')!.moveTo(40, 40)
    await nextTick()
    expect(w.emitted('change')).toBeTruthy()
  })

  it('opacity popover changes state.opacity and closes on outside press and Escape', async () => {
    const w = mountFloat({ id: 'o' })
    expect(document.body.querySelector('.m-float__pop')).toBeNull()
    await btn(w, /Opacité/).trigger('click')
    const pop = document.body.querySelector('.m-float__pop') as HTMLElement
    expect(pop).toBeTruthy()
    expect(pop.hasAttribute('data-gos-no-drag')).toBe(true)
    expect(pop.parentElement).toBe(document.body)
    const input = pop.querySelector('input[type=range]') as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = '55'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(panels.get('o')!.state.opacity).toBeCloseTo(0.55)
    expect(pop.textContent).toContain('55 %')
    expect(w.element.style.opacity).toBe('0.55')
    // outside press closes
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('.m-float__pop')).toBeNull()
    // Escape closes
    await btn(w, /Opacité/).trigger('click')
    expect(document.body.querySelector('.m-float__pop')).toBeTruthy()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(document.body.querySelector('.m-float__pop')).toBeNull()
  })

  it('closing fades out in place: the window stays (class m-float--leaving, position kept) until the animation ends', async () => {
    const real = window.getComputedStyle
    window.getComputedStyle = ((el: Element) => ({ ...real.call(window, el), animationDuration: '0.18s', animationName: 'm-float-out' })) as never
    try {
      const w = mountFloat()
      await nextTick()
      const el = w.element as HTMLElement
      const place = el.style.transform
      expect(place).toContain('translate3d')
      await btn(w, /Fermer/).trigger('click')
      await nextTick()
      await nextTick()
      expect(w.find('.m-float').exists()).toBe(true)
      expect(el.classList.contains('m-float--leaving')).toBe(true)
      expect(el.style.transform).toBe(place)
      el.dispatchEvent(new Event('animationend'))
      await nextTick()
      expect(w.find('.m-float').exists()).toBe(false)
      // Reopened: back, not leaving.
      panels.get('w')!.show()
      await nextTick()
      expect(w.find('.m-float').classes()).not.toContain('m-float--leaving')
    } finally {
      window.getComputedStyle = real
    }
  })

  it('a window reopened while it fades out stays', async () => {
    const real = window.getComputedStyle
    window.getComputedStyle = ((el: Element) => ({ ...real.call(window, el), animationDuration: '180ms', animationName: 'm-float-out' })) as never
    try {
      const w = mountFloat()
      await nextTick()
      panels.get('w')!.hide()
      await nextTick()
      await nextTick()
      panels.get('w')!.show()
      await nextTick()
      w.element.dispatchEvent(new Event('animationend'))
      await nextTick()
      expect(w.find('.m-float').exists()).toBe(true)
      expect(w.classes()).not.toContain('m-float--leaving')
    } finally {
      window.getComputedStyle = real
    }
  })

  it('fit windows carry m-float--fit (their heading keeps its natural width)', () => {
    expect(mountFloat({ id: 'f1', fit: true }).classes()).toContain('m-float--fit')
    expect(mountFloat({ id: 'f2' }).classes()).not.toContain('m-float--fit')
  })

  it('unpadded content: the inner column is the one that fills the chosen height', () => {
    const w = mountFloat({ padded: false }, { default: () => h('div', { class: 'page' }, 'x') })
    expect(w.classes()).toContain('m-float--bare')
    expect(w.find('.m-float__content > .m-float__inner > .page').exists()).toBe(true)
  })

  it('the opacity popover closes when the window hides', async () => {
    const w = mountFloat({ id: 'oh' })
    await btn(w, /Opacité/).trigger('click')
    expect(document.body.querySelector('.m-float__pop')).toBeTruthy()
    panels.get('oh')!.hide()
    await nextTick()
    expect(document.body.querySelector('.m-float__pop')).toBeNull()
  })

  it("heightMode 'max' makes the chosen height a ceiling", async () => {
    const w = mountFloat({ id: 'h', heightMode: 'max' })
    expect(w.classes()).toContain('m-float--max')
    expect(w.element.style.maxHeight).toBe('')
    panels.get('h')!.resizeTo(300, 240)
    await nextTick()
    expect(w.element.style.maxHeight).toContain('240px')
    // gesture-os still writes the height; the stylesheet's `height: auto !important` wins over it.
    expect(w.element.style.height).toBe('240px')
    const fixed = mountFloat({ id: 'h2' })
    panels.get('h2')!.resizeTo(300, 240)
    await nextTick()
    expect(fixed.classes()).not.toContain('m-float--max')
    expect(fixed.element.style.maxHeight).toBe('')
  })

  it('tapToCollapse collapses on a tap on the bar, not after a drag, not on buttons', async () => {
    const w = mountFloat({ id: 't', tapToCollapse: true })
    const bar = w.find('.m-float__bar')
    await bar.trigger('pointerdown', { clientX: 10, clientY: 10 })
    await bar.trigger('click', { clientX: 11, clientY: 10, detail: 1 })
    expect(panels.get('t')!.state.collapsed).toBe(true)
    await bar.trigger('pointerdown', { clientX: 10, clientY: 10 })
    await bar.trigger('click', { clientX: 90, clientY: 60, detail: 1 })
    expect(panels.get('t')!.state.collapsed).toBe(true) // moved: not a tap
    await btn(w, /Opacité/).trigger('click')
    expect(panels.get('t')!.state.collapsed).toBe(true)
    const plain = mountFloat({ id: 't2' })
    await plain.find('.m-float__bar').trigger('click', { detail: 1 })
    expect(panels.get('t2')!.state.collapsed).toBe(false)
  })

  it('padded false removes the inner padding', () => {
    expect(mountFloat({ id: 'p1' }).find('.m-float__inner').classes()).toContain('m-float__inner--padded')
    const bare = mountFloat({ id: 'p2', padded: false })
    expect(bare.find('.m-float__inner').classes()).not.toContain('m-float__inner--padded')
    expect(bare.classes()).toContain('m-float--bare')
  })

  it('passes { state, sized } to the default slot', async () => {
    let seen: { sized: boolean; collapsed: boolean } | null = null
    const w2 = mount(MFloat as any, {
      props: { id: 's', title: 'x' },
      slots: { default: (p: any) => { seen = { sized: p.sized, collapsed: p.state.collapsed }; return 'x' } },
      global: { provide: { [panelsKey as symbol]: panels } },
      attachTo: document.body,
    })
    wrappers.push(w2 as never)
    expect(seen).toEqual({ sized: false, collapsed: false })
    panels.get('s')!.resizeTo(300, 200)
    await nextTick()
    expect(seen!.sized).toBe(true)
  })

  it('texts: French defaults, per-window override and provideMFloatTexts', async () => {
    const w = mountFloat({ id: 'x1' })
    expect(btn(w, /Fermer Windy/).attributes('title')).toBe('Fermer')
    const w2 = mountFloat({ id: 'x2', texts: { closeLabel: 'Close {title}', close: 'Close' } })
    expect(btn(w2, /Close Windy/).attributes('title')).toBe('Close')

    const Host = defineComponent({
      setup() {
        provideMFloatTexts({ collapse: 'Fold', collapseLabel: 'Fold {title}' })
        return () => h(MFloat as never, { id: 'x3', title: 'T', texts: { closeLabel: 'Shut' } }, () => 'c')
      },
    })
    const w3 = mount(Host, { global: { provide: { [panelsKey as symbol]: panels } }, attachTo: document.body })
    wrappers.push(w3 as never)
    expect(w3.find('button[aria-label="Fold T"]').attributes('title')).toBe('Fold')
    expect(w3.find('button[aria-label="Shut"]').exists()).toBe(true)
  })

  it('exposes panel, state and el', () => {
    const w = mountFloat({ id: 'e' })
    expect(w.vm.panel.id).toBe('e')
    expect(w.vm.state.visible).toBe(true)
    expect(w.vm.el).toBe(w.element)
  })

  it('tints the bar with color', () => {
    const w = mountFloat({ color: 'warning' })
    // happy-dom drops color-mix() from a style attribute: read what MFloat binds.
    expect((w.vm as any).$.setupState.barStyle.background).toContain('--chart-4')
  })
})

describe('MFloat refused feedback', () => {
  const sizes = { w: 0, h: 0 }
  const original = Object.getOwnPropertyDescriptors(HTMLElement.prototype)
  function hostIn() {
    const host = document.createElement('div')
    Object.defineProperty(host, 'clientWidth', { value: 800 })
    Object.defineProperty(host, 'clientHeight', { value: 600 })
    document.body.appendChild(host)
    panels.setHost(host)
    return host
  }
  beforeEach(() => {
    sizes.w = 200
    sizes.h = 100
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => sizes.w })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => sizes.h })
  })
  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original.offsetWidth ?? { configurable: true, value: 0 })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', original.offsetHeight ?? { configurable: true, value: 0 })
    vi.useRealTimers()
  })
  const ready = async (props: Props = {}) => {
    const host = hostIn()
    const w = mount(MFloat as any, {
      props: { id: 'w', title: 'Windy', ...props },
      slots: { default: () => 'content' } as never,
      global: { provide: { [panelsKey as symbol]: panels } },
      attachTo: host,
    }) as VueWrapper<any>
    wrappers.push(w)
    await nextTick()
    return w
  }

  it('a refused keyboard step bumps towards the blocked side, then the mark goes', async () => {
    vi.useFakeTimers()
    const w = await ready()
    panels.get('w')!.moveTo(8, 8)
    panels.get('w')!.moveBy(-10, 0, { source: 'key' })
    await nextTick()
    expect(w.attributes('data-mf-bump')).toBe('left')
    expect(w.emitted('refused')?.length).toBe(1)
    expect((w.emitted('refused')![0]![0] as { edge: string; source: string }).edge).toBe('left')
    vi.advanceTimersByTime(260)
    expect(w.attributes('data-mf-bump')).toBeUndefined()
  })

  it('a refused grow bumps down (the window is at its maximum height)', async () => {
    const w = await ready({ resize: 'xy' })
    const panel = panels.get('w')!
    panel.moveTo(100, 100)
    panel.resizeTo(300, 492)
    sizes.w = 300
    sizes.h = 492
    panel.grow(0, 40, { source: 'key' })
    await nextTick()
    expect(w.attributes('data-mf-bump')).toBe('bottom')
    expect(panel.state.height).toBe(492)
    expect(w.emitted('refused')!.at(-1)![0]).toMatchObject({ kind: 'grow', edge: 'bottom', requested: 40, granted: 0 })
  })

  it('a held key does not restart a running bump', async () => {
    vi.useFakeTimers()
    const w = await ready()
    const panel = panels.get('w')!
    panel.moveTo(8, 8)
    panel.moveBy(-10, 0, { source: 'key' })
    panel.moveBy(0, -10, { source: 'key' })
    expect(w.attributes('data-mf-bump')).toBe('left')
    expect(w.emitted('refused')?.length).toBe(2)
  })

  it('a pointer drag held against the edge bumps once per contact and tints the border while held', async () => {
    vi.useFakeTimers()
    const w = await ready()
    const panel = panels.get('w')!
    panel.moveTo(20, 20)
    panel.setStatus({ dragging: true })
    for (const x of [-5, -10, -20]) panel.moveTo(x, 20, { source: 'pointer' })
    await nextTick()
    expect(w.attributes('data-mf-edge')).toBe('left')
    expect(w.attributes('data-mf-bump')).toBe('left')
    vi.advanceTimersByTime(260)
    expect(w.attributes('data-mf-bump')).toBeUndefined() // not again while it stays there
    panel.moveTo(-30, 20, { source: 'pointer' })
    expect(w.attributes('data-mf-bump')).toBeUndefined()
    expect(w.attributes('data-mf-edge')).toBe('left')
    panel.setStatus({ dragging: false })
    await nextTick()
    expect(w.attributes('data-mf-edge')).toBeUndefined()
  })

  it('the edge mark goes by itself once the pointer stops pushing', async () => {
    vi.useFakeTimers()
    const w = await ready()
    const panel = panels.get('w')!
    panel.moveTo(-5, 20, { source: 'pointer' })
    expect(w.attributes('data-mf-edge')).toBe('left')
    vi.advanceTimersByTime(200)
    expect(w.attributes('data-mf-edge')).toBeUndefined()
  })

  it('moves the window with a Web Animation of translate that returns to 0', async () => {
    const calls: { frames: Keyframe[]; options: KeyframeAnimationOptions }[] = []
    const proto = HTMLElement.prototype as any
    const had = Object.getOwnPropertyDescriptor(proto, 'animate')
    proto.animate = function (frames: Keyframe[], options: KeyframeAnimationOptions) { calls.push({ frames, options }); return {} }
    try {
      await ready()
      const panel = panels.get('w')!
      panel.moveTo(8, 8)
      panel.moveBy(0, -10, { source: 'key' })
      expect(calls).toHaveLength(1)
      const call = calls[0]!
      expect(call.frames[0]!.translate).toBe('0 0')
      expect(call.frames[1]!.translate).toBe('0px -4px')
      expect(call.frames.at(-1)!.translate).toBe('0 0')
      expect(call.options.duration).toBeGreaterThanOrEqual(180)
      expect(call.options.duration).toBeLessThanOrEqual(250)
    } finally {
      if (had) Object.defineProperty(proto, 'animate', had)
      else delete proto.animate
    }
  })

  it('reduced motion: no movement, a brief edge mark instead', async () => {
    vi.useFakeTimers()
    const calls: unknown[] = []
    const proto = HTMLElement.prototype as any
    proto.animate = () => { calls.push(1); return {} }
    const mm = globalThis.matchMedia
    globalThis.matchMedia = ((q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as never
    try {
      const w = await ready()
      const panel = panels.get('w')!
      panel.moveTo(8, 8)
      panel.moveBy(-10, 0, { source: 'key' })
      expect(calls).toEqual([])
      expect(w.attributes('data-mf-edge')).toBe('left')
      vi.advanceTimersByTime(450)
      expect(w.attributes('data-mf-edge')).toBeUndefined()
    } finally {
      globalThis.matchMedia = mm
      delete proto.animate
    }
  })

  it("only its own panel's refusals count", async () => {
    const w = await ready()
    const other = panels.define({ id: 'other' })
    other.moveTo(-50, -50)
    await nextTick()
    expect(w.emitted('refused')).toBeUndefined()
  })
})

describe('MResizeHandle', () => {
  it('draws an arc, emits nudge from arrows and can have its keyboard off', async () => {
    const w = mount(MResizeHandle, { props: { label: 'Resize' } })
    expect(w.find('path').exists()).toBe(true)
    await w.trigger('keydown', { key: 'ArrowRight' })
    await w.trigger('keydown', { key: 'ArrowUp', shiftKey: true })
    expect(w.emitted('nudge')).toEqual([[16, 0], [0, -64]])
    const off = mount(MResizeHandle, { props: { keyboard: false } })
    await off.trigger('keydown', { key: 'ArrowRight' })
    expect(off.emitted('nudge')).toBeUndefined()
    expect(off.attributes('aria-keyshortcuts')).toBeUndefined()
  })

  it('shows the axis it changes: width only takes the horizontal arrows', async () => {
    const w = mount(MResizeHandle, { props: { axis: 'x' } })
    expect(w.classes()).toContain('m-resize--x')
    await w.trigger('keydown', { key: 'ArrowDown' })
    await w.trigger('keydown', { key: 'ArrowLeft' })
    expect(w.emitted('nudge')).toEqual([[-16, 0]])
    expect(mount(MResizeHandle).classes()).not.toContain('m-resize--x')
  })

  it('follows the corner radius and mirrors on the left', () => {
    const w = mount(MResizeHandle, { props: { radius: 16, corner: 'l' } })
    expect(w.classes()).toContain('m-resize--l')
    // One quarter circle, sized by the style from the corner's radius (checked with Chromium: 16px gives 11px).
    expect(w.attributes('style')).toContain('--m-resize-radius: 16px')
    expect(w.find('path').attributes('vector-effect')).toBe('non-scaling-stroke')
  })
})

// What the stylesheet promises (happy-dom has no layout: the real widths are measured in the playground with Chromium).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const css = readFileSync(resolve(process.cwd(), 'src/MFloat.vue'), 'utf8')
const rule = (selector: string) => {
  const i = css.indexOf(`\n${selector} {`)
  expect(i, selector).toBeGreaterThan(-1)
  return css.slice(i, css.indexOf('}', i))
}
describe('MFloat stylesheet', () => {
  it('the heading does not contribute its text to the window\'s min-content width', () => {
    const r = rule('.m-float__heading')
    expect(r).toContain('min-width: 0')
    expect(r).toContain('flex: 1 1 0')
    expect(r).toContain('contain: inline-size')
    expect(rule('.m-float--fit .m-float__heading')).toContain('contain: none')
  })
  it('the title cap is the documented variable --mf-title-max', () => {
    expect(rule('.m-float__title')).toContain('max-width: var(--mf-title-max, 100%)')
  })
  it('the content is a flex column; a fill child and the only child of an unpadded window grow', () => {
    expect(rule('.m-float__content')).toMatch(/display: flex;\s*flex-direction: column;\s*min-height: 0/)
    expect(rule('.m-float__inner > .m-float__fill')).toContain('flex: 1 1 auto')
    expect(rule('.m-float--bare .m-float__inner > :only-child,\n.m-float--bare .m-float__inner > .m-float__fill')).toContain('flex: 1 1 auto')
  })
  it('the leaving animation honours prefers-reduced-motion', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('.m-float.m-float--leaving')
  })
})

describe('MFloat refused stylesheet', () => {
  it('tints the pushed side with the ring token, and has no glow', () => {
    const src = css
    expect(src).toMatch(/\[data-mf-edge='left'\][^}]*border-left-color: color-mix\(in srgb, var\(--ring\)/)
    const refused = src.slice(src.indexOf('Refused:'), src.indexOf('The grip shows a little more'))
    expect(refused).not.toMatch(/box-shadow|drop-shadow|#[0-9a-f]{3,6}\b/i)
  })
})
