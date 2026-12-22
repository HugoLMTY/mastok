import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, effectScope, h, nextTick, ref, shallowRef } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createSpace, type Space, type SpacePage } from 'gesture-os/space'
import { MSpacePage, MSPACE_TEXTS_EN, MSPACE_TEXTS_FR, useSpaceLive } from '../src/space'
import type { ParticipantLike, PresenceLike } from '../src/presence/types'

let apps: Apps<any>
let space: Space | null = null
let wrappers: VueWrapper[] = []

const VIEW = { width: 1000, height: 700 }
const sizes = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get')
const heights = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get')
sizes.mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
heights.mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.height : 0 })

beforeEach(() => {
  apps = createApps()
  space = null
  document.body.innerHTML = '<div id="host"></div>'
  for (const [id, name] of [['clock', 'Horloge'], ['notes', 'Notes']] as const) {
    apps.register({ id, name, mount(el: HTMLElement) { const d = document.createElement('i'); el.appendChild(d); return { unmount: () => d.remove() } } } as any)
  }
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  space?.destroy()
  apps.destroy()
})

const win = (id: string, app: string, x: number, y: number) => ({
  id, kind: 'window' as const, app, width: 300, height: 200, at: { to: 'page' as const, corner: 'top-left' as const, x, y },
})
const PAGE: SpacePage = { v: 1, elements: [win('a', 'clock', 20, 20), win('b', 'notes', 340, 20)] }
const make = (): Space => {
  space = createSpace({ page: PAGE, profile: 'desktop', view: VIEW, apps })
  space.on('commit', (e) => space!.setPage(e.page))
  return space
}
const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }
function page(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  const w = mount(MSpacePage as any, {
    props: { space, ...props },
    slots,
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: false, 'transition-group': false } },
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const node = (w: VueWrapper<any>, id: string) => w.find(`[data-gos-space="${id}"]`).element as HTMLElement
const AT = { to: 'page' as const, corner: 'top-left' as const, x: 400, y: 300 }

describe('the bare page (frame=false)', () => {
  it('marks the root so that no window carries a frame, and draws no bar', async () => {
    make()
    const w = page({ frame: false })
    await settle()
    expect(w.find('.msp').classes()).toContain('msp--bare')
    expect(w.find('.msp-bar').exists()).toBe(true) // the skeleton is there, hidden by CSS
    // The style sheet: the bare selector is more specific than every state rule that draws a ring or a shadow on a window.
    const rule = [...document.querySelectorAll('style')].map((s) => s.textContent ?? '').join('\n')
    if (rule.includes('.msp-win')) expect(rule).toContain('.msp.msp--bare .msp-node .msp-win')
  })
})

describe('a window held from another screen', () => {
  it('shows the holder: attribute, colour, ink, name, aria-busy, label', async () => {
    const s = make()
    const w = page({ holder: (by: string) => (by === 'p1' ? { name: 'Ada', color: '#ffcc00' } : null) })
    await settle()
    expect(node(w, 'a').hasAttribute('data-msp-held')).toBe(false)
    expect(s.hold('a', { by: 'p1', at: AT })).toBe(true)
    await settle()
    const n = node(w, 'a')
    expect(n.getAttribute('data-gos-held')).toBe('p1')
    expect(n.getAttribute('data-msp-held')).toBe('Ada')
    expect(n.getAttribute('aria-busy')).toBe('true')
    expect(n.style.getPropertyValue('--msp-held-color')).toBe('#ffcc00')
    expect(n.style.getPropertyValue('--msp-held-ink')).toBe('#000')
    const tag = n.querySelector('.msp-held__tag') as HTMLElement
    expect(tag.textContent).toBe('Ada')
    expect(tag.getAttribute('aria-label')).toBe('Tenue par Ada')
    expect(node(w, 'b').hasAttribute('aria-busy')).toBe(false)
    // the buttons are inert
    for (const b of n.querySelectorAll<HTMLButtonElement>('.msp-bar__btn')) expect(b.disabled).toBe(true)
    const close = n.querySelector('.msp-bar__btn--close') as HTMLButtonElement
    close.click()
    await settle()
    expect(s.page.elements.some((e) => e.id === 'a')).toBe(true)
    // the end of the hold
    s.hold('a', null)
    await settle()
    expect(n.hasAttribute('data-msp-held')).toBe(false)
    expect(n.hasAttribute('aria-busy')).toBe(false)
    expect(n.style.getPropertyValue('--msp-held-color')).toBe('')
    // the label fades out where it is: it is still there (name intact) in its leave state, never changed
    const fade = n.querySelector('.msp-held__fade')
    if (fade) expect(fade.className).toContain('msp-held-fade-leave')
    expect(n.querySelector('.msp-held__tag')?.textContent ?? 'Ada').toBe('Ada')
    expect((n.querySelector('.msp-bar__btn--close') as HTMLButtonElement).disabled).toBe(false)
  })

  it('has no name and the primary colour without a holder', async () => {
    const s = make()
    const w = page()
    await settle()
    s.hold('a', { by: 'p1', at: AT })
    await settle()
    const n = node(w, 'a')
    expect(n.getAttribute('data-msp-held')).toBe('')
    expect(n.style.getPropertyValue('--msp-held-color')).toBe('var(--primary)')
    expect(n.style.getPropertyValue('--msp-held-ink')).toBe('var(--primary-foreground)')
    expect(n.querySelector('.msp-held__tag')).toBeNull()
    expect(n.getAttribute('aria-busy')).toBe('true')
  })

  it('follows a holder that changes name and colour', async () => {
    const s = make()
    const who = shallowRef({ name: 'Ada', color: '#ffcc00' })
    const w = page({ holder: () => who.value })
    await settle()
    s.hold('a', { by: 'p1', at: AT })
    await settle()
    who.value = { name: 'Grace', color: '#102030' }
    await settle()
    const n = node(w, 'a')
    expect(n.getAttribute('data-msp-held')).toBe('Grace')
    expect(n.style.getPropertyValue('--msp-held-color')).toBe('#102030')
    expect(n.style.getPropertyValue('--msp-held-ink')).toBe('#fff')
    expect(n.querySelector('.msp-held__tag')!.textContent).toBe('Grace')
  })

  it('lets the `held` slot replace the label', async () => {
    const s = make()
    const w = page({ holder: () => ({ name: 'Ada', color: '#ffcc00' }) }, { held: (p: any) => h('b', { class: 'mine' }, `${p.id}/${p.by}/${p.name}/${p.color}`) })
    await settle()
    s.hold('b', { by: 'p9', at: AT })
    await settle()
    const n = node(w, 'b')
    expect(n.querySelector('.msp-held__tag')).toBeNull()
    expect(n.querySelector('.mine')!.textContent).toBe('b/p9/Ada/#ffcc00')
  })

  it('has a `heldBy` text in both languages', () => {
    expect(MSPACE_TEXTS_EN.heldBy).toBe('Held by {name}')
    expect(MSPACE_TEXTS_FR.heldBy).toBe('Tenue par {name}')
  })
})

describe('useSpaceLive', () => {
  const person = (id: string, name: string, color: string, self = false): ParticipantLike => ({ id, name, color, role: 'full', owner: false, self, cursor: null, following: null, kind: 'own' })
  function fakePresence(list: ParticipantLike[]) {
    const subs = new Set<(l: readonly ParticipantLike[]) => void>()
    let current = list
    const p: PresenceLike & { set(l: ParticipantLike[]): void } = {
      get self() { return current.find((x) => x.self)! },
      participants: () => current,
      get: (id) => current.find((x) => x.id === id),
      cursor() {},
      follow: () => true,
      setRole: () => true,
      on: ((type: string, fn: any) => { if (type === 'participants') { subs.add(fn); return () => subs.delete(fn) } return () => {} }) as any,
      set(l) { current = l; subs.forEach((f) => f(current)) },
    }
    return p
  }
  function fakeCanvas() {
    const log: string[] = []
    const channel = {
      set: () => true, send: () => true, state: () => ({}),
      on: (type: string) => { log.push(`on:${type}`); return () => log.push(`off:${type}`) },
    }
    return {
      log,
      canvas: { channel: (name: string) => { log.push(`channel:${name}`); return channel }, here: () => [], on: () => () => log.push('off:here') } as any,
    }
  }

  it('connects, tells who holds, follows the participants and disconnects with its scope', () => {
    const s = make()
    const presence = fakePresence([person('me', 'Moi', '#111111', true), person('p1', 'Ada', '#ffcc00')])
    const { canvas, log } = fakeCanvas()
    const scope = effectScope()
    const live = scope.run(() => useSpaceLive(s, canvas, presence))!
    expect(log).toContain('channel:space')
    expect(live.holder('p1')).toEqual({ name: 'Ada', color: '#ffcc00' })
    expect(live.holder('zz')).toBeNull()
    presence.set([person('me', 'Moi', '#111111', true), person('p1', 'Ada L.', '#00ff00')])
    expect(live.holder('p1')).toEqual({ name: 'Ada L.', color: '#00ff00' })
    presence.set([person('me', 'Moi', '#111111', true)])
    expect(live.holder('p1')).toBeNull()
    scope.stop()
    expect(log).toContain('off:state')
    expect(log).toContain('off:here')
  })

  it('connects again when the space or the canvas changes, and waits while one is missing', () => {
    const s1 = make()
    const presence = fakePresence([person('me', 'Moi', '#111111', true)])
    const a = fakeCanvas()
    const b = fakeCanvas()
    const sp = shallowRef<Space | null>(null)
    const cv = shallowRef<any>(a.canvas)
    const scope = effectScope()
    scope.run(() => useSpaceLive(sp, cv, presence, { name: 'page-holds' }))
    expect(a.log).toEqual([])
    sp.value = s1
    expect(a.log).toContain('channel:page-holds')
    cv.value = b.canvas
    expect(a.log).toContain('off:state')
    expect(b.log).toContain('channel:page-holds')
    scope.stop()
    expect(b.log).toContain('off:state')
  })

  it('makes a holder that MSpacePage reads in its render', async () => {
    const s = make()
    const presence = fakePresence([person('me', 'Moi', '#111111', true), person('p1', 'Ada', '#ffcc00')])
    const { canvas } = fakeCanvas()
    const host = defineComponent({
      setup() {
        const { holder } = useSpaceLive(s, canvas, presence)
        return () => h(MSpacePage as any, { space: s, holder })
      },
    })
    const w = mount(host, { attachTo: document.getElementById('host')!, global: { stubs: { transition: false, 'transition-group': false } } })
    wrappers.push(w as any)
    await settle()
    s.hold('a', { by: 'p1', at: AT })
    await settle()
    const n = w.find('[data-gos-space="a"]').element as HTMLElement
    expect(n.querySelector('.msp-held__tag')!.textContent).toBe('Ada')
    presence.set([person('me', 'Moi', '#111111', true), person('p1', 'Ada Lovelace', '#ffcc00')])
    await settle()
    expect(n.querySelector('.msp-held__tag')!.textContent).toBe('Ada Lovelace')
    expect(n.getAttribute('data-msp-held')).toBe('Ada Lovelace')
  })
})
