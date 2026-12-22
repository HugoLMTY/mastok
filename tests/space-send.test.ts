import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createSpace, type Space, type SpacePage } from 'gesture-os/space'
import { createHandoff, createHandoffSpatial } from 'gesture-os/handoff'
import { createMemoryHub } from 'gesture-os/transport'
import { MSpacePage, useSpaceSend } from '../src/space'
import type { TargetLike } from '../src/handoff/types'

let apps: Apps<any>
let spaces: Space[] = []
let wrappers: VueWrapper[] = []

const VIEW = { width: 1000, height: 700 }
vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.height : 0 })

beforeEach(() => {
  apps = createApps()
  document.body.innerHTML = '<div id="host"></div>'
  for (const [id, name] of [['clock', 'Horloge'], ['notes', 'Notes']] as const) {
    apps.register({ id, name, mount(el: HTMLElement) { const d = document.createElement('i'); el.appendChild(d); return { unmount: () => d.remove() } } } as any)
  }
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  spaces.forEach((s) => s.destroy())
  spaces = []
  apps.destroy()
})

const win = (id: string, app: string, x: number, y: number) => ({
  id, kind: 'window' as const, app, width: 300, height: 200, at: { to: 'page' as const, corner: 'top-left' as const, x, y },
})
const PAGE: SpacePage = { v: 1, elements: [win('a', 'clock', 20, 260), win('b', 'notes', 340, 260)] }
const make = (page: SpacePage = PAGE): Space => {
  const space = createSpace({ page, profile: 'desktop', view: VIEW, apps })
  space.on('commit', (e) => space.setPage(e.page))
  spaces.push(space)
  return space
}
const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }

/** A handoff that records what it is asked, and whose events the test emits. */
function fakeHandoff(initial: TargetLike[] = [{ id: 'p2', name: 'Salon', kind: 'own', kinds: ['space:window'], meta: { form: 'tv' } }]) {
  const listeners: Record<string, Set<(e: any) => void>> = {}
  const views = new Map<object, any>()
  let list = initial
  const sends: { target: string; view: any; aimedContent: any }[] = []
  let answer: { ok: boolean } = { ok: true }
  let gate: Promise<void> = Promise.resolve()
  const emit = (type: string, e: unknown) => [...(listeners[type] ?? [])].forEach((f) => f(e))
  return {
    views, sends, emit,
    setTargets(next: TargetLike[]) { list = next; emit('targets', list) },
    refuse() { answer = { ok: false } },
    /** Holds the next answers back until the returned function is called. */
    hold() { let open!: () => void; gate = new Promise<void>((r) => { open = r }); return open },
    listening: () => Object.values(listeners).reduce((n, s) => n + s.size, 0),
    targets: () => list,
    register(key: object, view: any) { views.set(key, view); return () => { views.delete(key) } },
    on(type: string, fn: (e: any) => void) { (listeners[type] ??= new Set()).add(fn); return () => { listeners[type]!.delete(fn) } },
    async send(target: string, opts: any) {
      const view = opts.view
      const peer = { id: target, name: 'Salon', kind: 'own' }
      const base = { id: 't1', role: 'source', mode: opts.mode ?? 'move', peer, kind: view.kind }
      emit('transfer', { ...base, phase: 'offering' })
      sends.push({ target, view, aimedContent: view.serialize() })
      await gate
      if (!answer.ok) {
        emit('transfer', { ...base, phase: 'failed', reason: 'failed' })
        return { ok: false as const, id: 't1', reason: 'failed' as const }
      }
      view.close()
      emit('transfer', { ...base, phase: 'done' })
      return { ok: true as const, id: 't1', mode: 'move' as const }
    },
  }
}
function fakeSpatial(neighbours: unknown[] = []) {
  const listeners = new Set<(e: any) => void>()
  return {
    calls: [] as string[],
    start(this: { calls: string[] }) { this.calls.push('start'); return true },
    move() {},
    async end() { return null },
    cancel() {},
    neighbours: () => neighbours,
    on(_type: string, fn: (e: any) => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
  }
}

describe('useSpaceSend', () => {
  it('wires nothing while one of the three is missing, then wires, rewires and unwires', () => {
    const s = make()
    const h1 = fakeHandoff()
    const h2 = fakeHandoff([])
    const handoff = shallowRef<ReturnType<typeof fakeHandoff> | null>(null)
    const scope = effectScope()
    const out = scope.run(() => useSpaceSend(s, handoff as any, fakeSpatial() as any))!
    expect(out.view.value).toBeNull()
    handoff.value = h1
    expect(h1.views.size).toBe(1)
    expect(out.view.value?.kind).toBe('space:window')
    expect(out.targets.value.map((t) => t.id)).toEqual(['p2'])
    handoff.value = h2
    expect(h1.views.size).toBe(0)
    expect(h1.listening()).toBe(0)
    expect(h2.views.size).toBe(1)
    expect(out.targets.value).toEqual([])
    h2.setTargets([{ id: 'x', name: 'Docs', kind: 'own', kinds: ['doc'] }, { id: 'y', name: 'Mur', kind: 'own', kinds: ['space:window'] }])
    expect(out.targets.value.map((t) => t.id)).toEqual(['y'])
    scope.stop()
    expect(h2.views.size).toBe(0)
    expect(h2.listening()).toBe(0)
    expect(out.view.value).toBeNull()
    expect(out.targets.value).toEqual([])
  })

  it('sendTo aims at the window, clears the aim, and says which one is on its way', async () => {
    const s = make()
    const h = fakeHandoff()
    const scope = effectScope()
    const out = scope.run(() => useSpaceSend(s, h as any, fakeSpatial() as any))!
    const aim = vi.spyOn(out.view.value!, 'aim')
    const done = out.sendTo('a', 'p2')
    expect(out.sending.value).toBe('a')
    expect(await out.sendTo('b', 'p2')).toMatchObject({ ok: false, reason: 'busy' })
    expect(await done).toMatchObject({ ok: true })
    expect(h.sends[0]!.aimedContent.app).toBe('clock') // not the window in front (b)
    expect(aim.mock.calls.map((c) => c[0])).toEqual(['a', null])
    expect(out.sending.value).toBeNull()
    expect(s.page.elements.map((e) => e.id)).toEqual(['b'])
    expect(await out.sendTo('nope', 'p2')).toMatchObject({ ok: false, reason: 'no-view' })
    expect(h.sends.length).toBe(1)
    scope.stop()
  })

  it.each([
    ['left', 0.5, { x: 8, y: 250 }],
    ['right', 0, { x: 692, y: 8 }],
    ['top', 1, { x: 692, y: 8 }],
    ['bottom', 0.5, { x: 350, y: 492 }],
  ] as const)('opens a window against the edge it came through (%s)', async (edge, pos, at) => {
    const s = make({ v: 1, elements: [] })
    const h = fakeHandoff()
    const scope = effectScope()
    const out = scope.run(() => useSpaceSend(s, h as any, fakeSpatial() as any))!
    const open = vi.spyOn(s, 'open')
    h.emit('transfer', { id: 'i', role: 'target', phase: 'receiving', kind: 'space:window', via: { edge, pos }, peer: {} })
    await out.view.value!.hydrate({ v: 1, app: 'clock', size: { width: 300, height: 200 } }, { mode: 'move' })
    expect(open.mock.calls[0]![1]!.at).toEqual(at)
    expect(s.page.elements).toHaveLength(1)
    scope.stop()
  })

  it('lets the page choose without a via, and options.at replaces the default', async () => {
    const s = make({ v: 1, elements: [] })
    const h = fakeHandoff()
    const at = vi.fn(() => ({ x: 100, y: 110 }))
    const open = vi.spyOn(s, 'open')
    const scope = effectScope()
    const plain = scope.run(() => useSpaceSend(s, h as any, fakeSpatial() as any))!
    await plain.view.value!.hydrate({ v: 1, app: 'clock' })
    expect(open.mock.calls[0]![1]).not.toHaveProperty('at')
    scope.stop()
    const h2 = fakeHandoff()
    const scope2 = effectScope()
    const own = scope2.run(() => useSpaceSend(s, h2 as any, fakeSpatial() as any, { at }))!
    h2.emit('transfer', { id: 'i', role: 'target', phase: 'receiving', kind: 'space:window', via: { edge: 'left', pos: 0.2 }, peer: {} })
    await own.view.value!.hydrate({ v: 1, app: 'clock' }, { mode: 'move' })
    expect(at.mock.calls[0]).toMatchObject([{ app: 'clock' }, { mode: 'move', via: { edge: 'left', pos: 0.2 } }])
    expect(open.mock.calls[1]![1]!.at).toEqual({ x: 100, y: 110 })
    scope2.stop()
  })
})

function page(props: Record<string, unknown>, slots: Record<string, any> = {}) {
  const w = mount(MSpacePage as any, {
    props,
    slots,
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: true, 'transition-group': true } },
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const node = (w: VueWrapper<any>, id: string) => w.find(`[data-gos-space="${id}"]`).element as HTMLElement
const button = (w: VueWrapper<any>, id: string) => node(w, id).querySelector<HTMLButtonElement>('.msp-bar__btn--send')

describe('MSpacePage, sending a window', () => {
  it('is unchanged without handoff nor spatial', async () => {
    const s = make()
    const w = page({ space: s })
    await settle()
    expect(button(w, 'a')).toBeNull()
    expect(w.find('.msp__handoff').exists()).toBe(false)
    expect(w.find('.msp__notice').exists()).toBe(false)
    expect([...w.find('.msp').element.children].map((c) => c.className)).toEqual(['msp__stage', 'msp__ghosts', 'msp__overlay'])
  })

  it('offers the button, faded and inert without a screen, and not on a held window', async () => {
    const s = make()
    const h = fakeHandoff([])
    const w = page({ space: s, handoff: h })
    await settle()
    const b = button(w, 'a')!
    expect(b.getAttribute('aria-label')).toBe('Envoyer vers…')
    expect(b.classList).toContain('msp-bar__btn--off')
    expect(b.hasAttribute('inert')).toBe(true)
    expect(b.disabled).toBe(true)
    // before maximise
    expect(b.nextElementSibling?.classList).toContain('msp-bar__btn--max')
    h.setTargets([{ id: 'p2', name: 'Salon', kind: 'own' }])
    await settle()
    expect(button(w, 'a')!.classList).not.toContain('msp-bar__btn--off')
    expect(button(w, 'a')!.hasAttribute('inert')).toBe(false)
    s.hold('a', { by: 'p1', at: { to: 'page', corner: 'top-left', x: 400, y: 300 } })
    await settle()
    expect(button(w, 'a')).toBeNull()
    expect(button(w, 'b')).not.toBeNull()
  })

  it('lists the screens, sends the right window, marks it while it goes', async () => {
    const s = make()
    const h = fakeHandoff([
      { id: 'p2', name: 'Salon', kind: 'own', meta: { form: 'tv' } },
      { id: 'p3', name: 'Ami', kind: 'bridge' },
    ])
    const w = page({ space: s, handoff: h })
    await settle()
    button(w, 'a')!.click()
    await settle()
    const items = w.findAll('.msp-pop [data-target]')
    expect(items.map((i) => i.attributes('aria-label'))).toEqual(['Envoyer vers Salon', 'Envoyer vers Ami'])
    expect(w.findAll('.msp-pop__bridge')).toHaveLength(1)
    expect(document.activeElement).toBe(items[0]!.element)
    const release = h.hold()
    const n = node(w, 'a')
    await items[0]!.trigger('click')
    expect(w.find('.msp-pop').exists()).toBe(false)
    expect(h.sends.map((x) => [x.target, x.aimedContent.app])).toEqual([['p2', 'clock']])
    await nextTick()
    expect(n.hasAttribute('data-msp-sending')).toBe(true)
    release()
    await settle()
    expect(s.page.elements.map((e) => e.id)).toEqual(['b'])
    expect(n.isConnected).toBe(false)
  })

  it('closes the list with Escape and with a press beside it, and says a refusal', async () => {
    const s = make()
    const h = fakeHandoff()
    h.refuse()
    const w = page({ space: s, handoff: h })
    await settle()
    button(w, 'a')!.click()
    await settle()
    await w.find('.msp-pop').trigger('keydown', { key: 'Escape' })
    expect(w.find('.msp-pop').exists()).toBe(false)
    expect(document.activeElement).toBe(button(w, 'a'))
    button(w, 'a')!.click()
    await settle()
    await w.find('.msp-veil').trigger('click')
    expect(w.find('.msp-pop').exists()).toBe(false)
    button(w, 'a')!.click()
    await settle()
    await w.find('.msp-pop [data-target]').trigger('click')
    await settle()
    expect(s.page.elements.map((e) => e.id)).toEqual(['a', 'b'])
    expect(w.find('.msp__notice').text()).toBe('Salon n’a pas pu l’ouvrir')
    expect(node(w, 'a').hasAttribute('data-msp-sending')).toBe(false)
  })

  it('writes data-msp-sending on the window while it goes, and gives the actions slot send and targets', async () => {
    const s = make()
    const h = fakeHandoff()
    let args: any
    const w = page({ space: s, handoff: h }, { actions: (p: any) => { if (p.window.id === 'b') args = p; return [] } })
    await settle()
    expect(args.targets.map((t: TargetLike) => t.id)).toEqual(['p2'])
    const release = h.hold()
    const done = args.send('p2')
    await nextTick()
    expect(node(w, 'b').hasAttribute('data-msp-sending')).toBe(true)
    expect(node(w, 'a').hasAttribute('data-msp-sending')).toBe(false)
    release()
    await done
    await settle()
    expect(s.page.elements.map((e) => e.id)).toEqual(['a'])
  })

  it('draws the handoff over the stage with spatial, and no card while no screen is placed', async () => {
    const s = make()
    const spatial = fakeSpatial([])
    const w = page({ space: s, handoff: fakeHandoff(), spatial })
    await settle()
    expect(w.find('.msp__handoff .mh-card').exists()).toBe(true)
    expect(w.find('.msp__handoff').classes()).toContain('msp__handoff--alone')
    s.grab('a', { at: { x: 40, y: 270 } })
    await settle()
    expect(spatial.calls).toContain('start')
    expect(w.find('.msp-carried__name').text()).toBe('Horloge')
  })
})

describe('MSpacePage, the picture of the window carried', () => {
  const picture = (w: VueWrapper<any>) => w.find('.msp__handoff img.msp-carried--image')
  const name = (w: VueWrapper<any>) => w.find('.msp__handoff .msp-carried__name')
  /** The space's own `thumbnail` event, told by the test: its listeners are kept by wrapping `on`. */
  function withThumbnails(space: Space) {
    const fns = new Set<(e: { id: string; thumbnail: string | null }) => void>()
    const on = space.on.bind(space)
    vi.spyOn(space, 'on').mockImplementation(((type: any, fn: any) => {
      const off = on(type, fn)
      if (type !== 'thumbnail') return off
      fns.add(fn)
      return () => { fns.delete(fn); off() }
    }) as Space['on'])
    return async (id: string, thumbnail: string | null) => {
      fns.forEach((fn) => fn({ id, thumbnail }))
      await nextTick()
    }
  }
  async function carrying() {
    const s = make()
    const tell = withThumbnails(s)
    const w = page({ space: s, handoff: fakeHandoff(), spatial: fakeSpatial([{ peer: null }, { peer: { id: 'p2' } }]) })
    await settle()
    const grab = s.grab('a', { at: { x: 40, y: 270 } })!
    await settle()
    return { s, w, tell, grab }
  }
  const PNG = 'data:image/png;base64,AAAA'
  const PNG2 = 'data:image/png;base64,BBBB'

  it('puts a picture that arrives during the drag in the card, replaces it and takes it away', async () => {
    const { w, tell } = await carrying()
    expect(picture(w).exists()).toBe(false)
    expect(name(w).text()).toBe('Horloge')
    await tell('a', PNG)
    expect(picture(w).attributes('src')).toBe(PNG)
    expect(name(w).exists()).toBe(false)
    await tell('a', PNG2)
    expect(w.findAll('.msp__handoff img')).toHaveLength(1)
    expect(picture(w).attributes('src')).toBe(PNG2)
    await tell('a', null)
    expect(picture(w).exists()).toBe(false)
    expect(name(w).text()).toBe('Horloge')
  })

  it('ignores the picture of another window', async () => {
    const { w, tell } = await carrying()
    await tell('b', PNG)
    expect(picture(w).exists()).toBe(false)
    expect(name(w).text()).toBe('Horloge')
  })

  it.each(['drop', 'cancel'] as const)('follows nothing after the %s', async (end) => {
    const { w, tell, grab } = await carrying()
    await tell('a', PNG)
    grab[end]()
    await settle()
    await tell('a', PNG2)
    expect(picture(w).attributes('src')).toBe(PNG)
    await tell('a', null)
    expect(picture(w).attributes('src')).toBe(PNG)
  })
})

describe('with the real gesture-os handoff', () => {
  it('a window dragged to the right edge opens next door against its left edge', async () => {
    const hub = createMemoryHub()
    const screens = (['left', 'right'] as const).map((side) => {
      const space = make(side === 'left' ? PAGE : { v: 1, elements: [] })
      const transport = hub.join({ name: side, id: side })
      const handoff = createHandoff({ transport })
      const spatial = createHandoffSpatial({ handoff, transport, device: side, size: () => VIEW })
      const scope = effectScope()
      const send = scope.run(() => useSpaceSend(space, handoff, spatial))!
      return { space, handoff, spatial, scope, send }
    })
    const [l, r] = screens as [(typeof screens)[0], (typeof screens)[0]]
    l.spatial.place({ x: 0, y: 0, width: 320, height: 200 }, 'left')
    l.spatial.place({ x: 330, y: 0, width: 320, height: 200 }, 'right')
    expect(l.send.targets.value.map((t) => t.name)).toEqual(['right'])
    const grab = l.space.grab('a', { at: { x: 60, y: 270 } })!
    grab.move({ x: 998, y: 350 })
    grab.drop()
    await settle()
    expect(l.space.page.elements.map((e) => e.id)).toEqual(['b'])
    const got = r.space.resolved.elements
    expect(got.map((p) => [p.rect.x, p.rect.width])).toEqual([[8, 300]])
    expect(got[0]!.rect.y).toBe(250)
    screens.forEach((x) => { x.scope.stop(); x.spatial.destroy(); x.handoff.destroy() })
  })
})
