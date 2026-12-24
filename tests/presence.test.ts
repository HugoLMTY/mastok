import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MPresence,
  MPresenceAvatars,
  MPresenceCursors,
  MPresenceFollowBar,
  initials,
  participantLabel,
  provideMPresenceTexts,
  readableInk,
  usePresence,
  usePresencePointer,
  type CursorLike,
  type ParticipantLike,
  type PresenceLike,
  type PresenceRole,
} from '../src/presence'
import * as main from '../src'

const P = (id: string, extra: Partial<ParticipantLike> = {}): ParticipantLike => ({
  id,
  name: `Nom ${id}`,
  color: '#3366cc',
  role: 'full',
  owner: false,
  self: false,
  cursor: null,
  following: null,
  kind: 'own',
  ...extra,
})

/** A presence made of plain objects: a list you can change, one emitter per event, spies on what the pieces call. */
function fakePresence(initial: ParticipantLike[]) {
  let list = initial
  const sets = {
    participants: new Set<(l: readonly ParticipantLike[]) => void>(),
    cursor: new Set<(e: { id: string; cursor: CursorLike | null }) => void>(),
    follow: new Set<(e: { id: string | null }) => void>(),
    role: new Set<(e: { role: PresenceRole }) => void>(),
  }
  const follow = vi.fn((id: string | null) => {
    const me = list.find((p) => p.self)!
    list = list.map((p) => (p.self ? { ...p, following: id } : p))
    void me
    sets.follow.forEach((f) => f({ id }))
    return true
  })
  const setRole = vi.fn(() => true)
  const cursor = vi.fn()
  const presence = {
    get self() { return list.find((p) => p.self)! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor,
    follow,
    setRole,
    on(type: keyof typeof sets, fn: never) {
      const set = sets[type] as Set<unknown>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as PresenceLike
  return {
    presence,
    follow,
    setRole,
    cursor,
    set(next: ParticipantLike[]) { list = next; sets.participants.forEach((f) => f(next)) },
    emitCursor(id: string, c: CursorLike | null) {
      const p = list.find((x) => x.id === id)
      if (p) p.cursor = c // the library updates the participant's cursor in place
      sets.cursor.forEach((f) => f({ id, cursor: c }))
    },
    emitRole(role: PresenceRole) { sets.role.forEach((f) => f({ role })) },
    listeners: () => sets.participants.size + sets.cursor.size + sets.follow.size + sets.role.size,
  }
}
type Fake = ReturnType<typeof fakePresence>

const team = () => [
  P('me', { self: true, owner: true, name: 'Moi', color: '#16a34a', kind: 'self' }),
  P('ada', { name: 'Ada Lovelace', color: '#d4143c' }),
  P('bob', { name: 'Bob', color: '#f5d90a', role: 'comment' }),
  P('eve', { name: 'Eve', color: '#222222', role: 'observer', kind: 'bridge' }),
]

let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}) => {
  const w = mount(comp, { props, slots, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
/** Lets the per-frame position writes happen. */
const frame = async () => { await vi.advanceTimersByTimeAsync(40); await nextTick() }

beforeEach(() => {
  vi.useFakeTimers()
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 800 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 400 })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  document.body.innerHTML = ''
  delete (HTMLElement.prototype as any).clientWidth
  delete (HTMLElement.prototype as any).clientHeight
})

describe('colour helpers', () => {
  it('picks black or white by luminance', () => {
    expect(readableInk('#ffffff')).toBe('#000')
    expect(readableInk('#f5d90a')).toBe('#000')
    expect(readableInk('#000')).toBe('#fff')
    expect(readableInk('#1d4ed8')).toBe('#fff')
    expect(readableInk('rgb(250, 250, 210)')).toBe('#000')
    expect(readableInk('hsl(220 80% 30%)'.replace(/ /g, ', '))).toBe('#fff')
    expect(readableInk('hsl(50, 90%, 60%)')).toBe('#000')
    expect(readableInk('var(--x)')).toBe('#fff')
  })
  it('makes initials', () => {
    expect(initials('Ada Lovelace')).toBe('AL')
    expect(initials('bob')).toBe('BO')
    expect(initials('  ')).toBe('?')
  })
})

describe('usePresence', () => {
  const Host = (f: Fake) => defineComponent({
    setup() {
      const s = usePresence(f.presence)
      return () => h('div', {
        'data-all': s.participants.value.map((p) => p.id).join(','),
        'data-others': s.others.value.map((p) => p.id).join(','),
        'data-following': s.following.value?.id ?? '',
        'data-followers': s.followers.value.map((p) => p.id).join(','),
        'data-role': s.role.value,
        'data-self': s.self.value?.id ?? '',
      })
    },
  })
  it('is reactive and unsubscribes with the scope', async () => {
    const f = fakePresence(team())
    const w = mountIt(Host(f), {})
    expect(w.attributes('data-all')).toBe('me,ada,bob,eve')
    expect(w.attributes('data-others')).toBe('ada,bob,eve')
    expect(w.attributes('data-self')).toBe('me')
    expect(w.attributes('data-role')).toBe('full')
    expect(f.listeners()).toBe(3)

    f.set([...team(), P('zoe', { following: 'me' })])
    await nextTick()
    expect(w.attributes('data-all')).toBe('me,ada,bob,eve,zoe')
    expect(w.attributes('data-followers')).toBe('zoe')

    f.presence.follow('ada')
    await nextTick()
    expect(w.attributes('data-following')).toBe('ada')

    f.set(team().map((p) => (p.self ? { ...p, role: 'comment' as const } : p)))
    f.emitRole('comment')
    await nextTick()
    expect(w.attributes('data-role')).toBe('comment')

    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })
  it('follows a presence that changes', async () => {
    const a = fakePresence(team())
    const b = fakePresence([P('me', { self: true }), P('x')])
    const cur = shallowRef<PresenceLike | null>(a.presence)
    const w = mountIt(defineComponent({ setup() { const s = usePresence(cur); return () => h('i', { 'data-all': s.participants.value.map((p) => p.id).join(',') }) } }), {})
    expect(w.attributes('data-all')).toBe('me,ada,bob,eve')
    cur.value = b.presence
    await nextTick()
    expect(w.attributes('data-all')).toBe('me,x')
    expect(a.listeners()).toBe(0)
    cur.value = null
    await nextTick()
    expect(w.attributes('data-all')).toBe('')
    expect(b.listeners()).toBe(0)
  })
})

describe('MPresenceCursors', () => {
  const draw = (f: Fake, props: Record<string, unknown> = {}) => mountIt(MPresenceCursors, { presence: f.presence, ...props })
  const cursorEl = (w: VueWrapper<any>, id: string) => w.find<HTMLElement>(`[data-participant="${id}"]`)

  it('draws a named cursor per other participant that has one, and none for me', async () => {
    const f = fakePresence(team())
    f.emitCursor('ada', { x: 0.5, y: 0.5 })
    const w = draw(f)
    f.emitCursor('me', { x: 0.1, y: 0.1 })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
    expect(cursorEl(w, 'ada').text()).toContain('Ada Lovelace')
    expect(cursorEl(w, 'ada').find('svg').exists()).toBe(true)
    expect(w.attributes('aria-hidden')).toBe('true')
  })

  it('moves a cursor from the event without re-rendering the list, with default and custom maps', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0.25, y: 0.5 })
    await frame()
    const el = cursorEl(w, 'ada').element
    expect(el.style.transform).toBe('translate3d(200px, 200px, 0)')
    const html = w.html()
    f.emitCursor('ada', { x: 0.5, y: 0.25 })
    // nothing is re-rendered: the element is the same and Vue has no pending update
    await frame()
    expect(cursorEl(w, 'ada').element).toBe(el)
    expect(el.style.transform).toBe('translate3d(400px, 100px, 0)')
    expect(w.html().replace(/transform: [^;]+;/, '')).toBe(html.replace(/transform: [^;]+;/, ''))
  })

  it('writes at most one transform per frame', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0, y: 0 })
    await frame()
    const el = cursorEl(w, 'ada').element
    const writes: string[] = []
    const mo = new MutationObserver(() => writes.push(el.style.transform))
    mo.observe(el, { attributes: true, attributeFilter: ['style'] })
    for (let i = 1; i <= 10; i++) f.emitCursor('ada', { x: i / 10, y: 0 })
    await frame()
    mo.disconnect()
    expect(writes).toEqual(['translate3d(800px, 0px, 0)'])
  })

  it('uses map, and hides on null', async () => {
    const f = fakePresence(team())
    const map = vi.fn((c: CursorLike, box: { width: number; height: number }) => (c.x > 1 ? null : { x: c.x * 100 + box.width / 100, y: 7 }))
    const w = draw(f, { map })
    f.emitCursor('ada', { x: 0.5, y: 0.5 })
    await frame()
    expect(cursorEl(w, 'ada').element.style.transform).toBe('translate3d(58px, 7px, 0)')
    expect(map).toHaveBeenCalledWith({ x: 0.5, y: 0.5 }, { width: 800, height: 400 })
    f.emitCursor('ada', { x: 2, y: 0.5 })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(0)
    f.emitCursor('ada', { x: 0.1, y: 0.5 })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
  })

  it('filters by space (a cursor without a space is kept)', async () => {
    const f = fakePresence(team())
    const w = draw(f, { space: 'board' })
    f.emitCursor('ada', { x: 0.1, y: 0.1, space: 'board' })
    f.emitCursor('bob', { x: 0.1, y: 0.1, space: 'other' })
    f.emitCursor('eve', { x: 0.1, y: 0.1 })
    await frame()
    expect(w.findAll('.mp-cursor').map((e) => e.attributes('data-participant')).sort()).toEqual(['ada', 'eve'])
    await w.setProps({ space: 'other' })
    await frame()
    expect(w.findAll('.mp-cursor').map((e) => e.attributes('data-participant')).sort()).toEqual(['bob', 'eve'])
  })

  it('puts the label left of the arrow or above it where it would pass the edge, and back again', async () => {
    // jsdom has no layout: every label is 100 x 20 in an 800 x 400 overlay
    let measured = 0
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => { measured++; return 100 } })
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 20 })
    try {
      const f = fakePresence(team())
      const w = draw(f, { map: (c: CursorLike) => ({ x: c.x, y: c.y }) })
      const sides = async (x: number, y: number) => {
        f.emitCursor('ada', { x, y })
        await frame()
        const el = cursorEl(w, 'ada')
        return [el.attributes('data-side'), el.attributes('data-above') !== undefined]
      }
      expect(await sides(793, 100)).toEqual(['left', false]) // placed at the edge from the start
      expect(cursorEl(w, 'ada').attributes('data-still')).toBeUndefined()
      const once = measured
      expect(await sides(686, 100)).toEqual([undefined, false]) // 686 + 14 + 100 fits exactly
      expect(await sides(687, 100)).toEqual(['left', false])
      expect(await sides(200, 370)).toEqual([undefined, true])
      expect(await sides(793, 395)).toEqual(['left', true])
      expect(await sides(200, 100)).toEqual([undefined, false])
      expect(measured).toBe(once) // not measured again at each move
      // a longer name is measured again, and the cursor changes side without moving
      expect(await sides(650, 100)).toEqual([undefined, false])
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 160 })
      f.set(team().map((p) => (p.id === 'ada' ? { ...p, name: 'Augusta Ada King, Lovelace', cursor: { x: 650, y: 100 } } : p)))
      await nextTick()
      await frame()
      expect(cursorEl(w, 'ada').attributes('data-side')).toBe('left')
    } finally {
      delete (HTMLElement.prototype as any).offsetWidth
      delete (HTMLElement.prototype as any).offsetHeight
    }
  })

  it('shows the pressed look while down', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0.1, y: 0.1, down: true })
    await frame()
    expect(cursorEl(w, 'ada').attributes('data-down')).toBeDefined()
    f.emitCursor('ada', { x: 0.1, y: 0.1, down: false })
    await frame()
    expect(cursorEl(w, 'ada').attributes('data-down')).toBeUndefined()
  })

  it('removes a cursor that goes null or whose person leaves', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0.1, y: 0.1 })
    f.emitCursor('bob', { x: 0.2, y: 0.2 })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(2)
    f.emitCursor('ada', null)
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
    f.set(team().filter((p) => p.id !== 'bob'))
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(0)
  })

  it('fades a cursor out after hideAfter and brings it back on the next move', async () => {
    const f = fakePresence(team())
    const w = draw(f, { hideAfter: 3000 })
    f.emitCursor('ada', { x: 0.1, y: 0.1 })
    await frame()
    await vi.advanceTimersByTimeAsync(2000)
    f.emitCursor('ada', { x: 0.2, y: 0.1 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1200)
    await nextTick()
    expect(w.findAll('.mp-cursor')).toHaveLength(0)
    f.emitCursor('ada', { x: 0.3, y: 0.1 })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
  })

  it('keeps a cursor forever with the default hideAfter', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0.1, y: 0.1 })
    await vi.advanceTimersByTimeAsync(600_000)
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
  })

  it('writes a readable label colour', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.emitCursor('ada', { x: 0.1, y: 0.1 })
    f.emitCursor('bob', { x: 0.1, y: 0.1 })
    await frame()
    expect(cursorEl(w, 'ada').attributes('style')).toContain('--mp-ink: #fff')
    expect(cursorEl(w, 'bob').attributes('style')).toContain('--mp-ink: #000')
    expect(cursorEl(w, 'bob').attributes('style')).toContain('--mp-color: #f5d90a')
  })

  it('unsubscribes on unmount', () => {
    const f = fakePresence(team())
    const w = draw(f)
    expect(f.listeners()).toBeGreaterThan(0)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })
})

describe('usePresencePointer', () => {
  const setup = (opts?: Parameters<typeof usePresencePointer>[2]) => {
    const f = fakePresence(team())
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 200, right: 500, bottom: 250, x: 100, y: 50, toJSON() {} }) as DOMRect
    document.body.appendChild(el)
    const elRef = ref<HTMLElement | null>(null)
    const w = mountIt(defineComponent({ setup() { usePresencePointer(f.presence, elRef, opts); return () => h('i') } }), {})
    elRef.value = el
    return { f, el, elRef, w }
  }
  const ev = (el: HTMLElement, type: string, x: number, y: number, pointerType = 'mouse') => {
    const e = new Event(type, { bubbles: true }) as any
    e.clientX = x; e.clientY = y; e.pointerType = pointerType
    el.dispatchEvent(e)
  }

  it('publishes 0..1 of the element, with down and space, and null on leave', async () => {
    const { f, el } = setup({ space: 'board' })
    await nextTick()
    ev(el, 'pointermove', 300, 150)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, down: false, space: 'board' })
    ev(el, 'pointerdown', 100, 50)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0, y: 0, down: true, space: 'board' })
    ev(el, 'pointermove', 900, -40)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 1, y: 0, down: true, space: 'board' })
    ev(el, 'pointerup', 500, 250)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 1, y: 1, down: false, space: 'board' })
    ev(el, 'pointerleave', 0, 0)
    expect(f.cursor).toHaveBeenLastCalledWith(null)
  })

  it('omits space when there is none and goes through map', async () => {
    const { f, el } = setup({ map: (e, box) => ({ x: (e.clientX - box.left) / 10, y: 3 }) })
    await nextTick()
    ev(el, 'pointermove', 120, 0)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 2, y: 3, down: false })
  })

  it('counts a touch only while it touches', async () => {
    const { f, el } = setup()
    await nextTick()
    ev(el, 'pointermove', 300, 150, 'touch')
    expect(f.cursor).not.toHaveBeenCalled()
    ev(el, 'pointerdown', 300, 150, 'touch')
    ev(el, 'pointermove', 400, 150, 'touch')
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0.75, y: 0.5, down: true })
    ev(el, 'pointerup', 400, 150, 'touch')
    expect(f.cursor).toHaveBeenLastCalledWith(null)
  })

  it('gives null when the page is hidden, and stops with the scope', async () => {
    const { f, el, w } = setup()
    await nextTick()
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(f.cursor).toHaveBeenLastCalledWith(null)
    delete (document as any).visibilityState
    w.unmount()
    wrappers = []
    f.cursor.mockClear()
    ev(el, 'pointermove', 300, 150)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(f.cursor).not.toHaveBeenCalled()
  })
})

describe('MPresenceAvatars', () => {
  const draw = (f: Fake, props: Record<string, unknown> = {}) => mountIt(MPresenceAvatars, { presence: f.presence, ...props })
  const avatars = (w: VueWrapper<any>) => w.findAll('.mp-avatar:not(.mp-more)')

  it('lists me first, with accessible names from the texts and a ring on me', () => {
    const f = fakePresence([team()[1]!, team()[2]!, team()[0]!, team()[3]!])
    const w = draw(f)
    expect(avatars(w).map((a) => a.attributes('data-participant'))).toEqual(['me', 'ada', 'bob', 'eve'])
    expect(avatars(w).map((a) => a.attributes('aria-label'))).toEqual(['Moi, Accès complet', 'Ada Lovelace, Accès complet', 'Bob, Commentaires', 'Eve, Observateur'])
    expect(avatars(w)[0]!.attributes('data-self')).toBeDefined()
    expect(avatars(w)[1]!.text()).toContain('AL')
    expect(avatars(w)[1]!.attributes('style')).toContain('--mp-color: #d4143c')
  })

  it('marks the owner, the bridge and the role', () => {
    const w = draw(fakePresence(team()))
    const [me, ada, bob, eve] = avatars(w)
    expect(me!.find('.mp-mark--owner').exists()).toBe(true)
    expect(ada!.findAll('.mp-mark')).toHaveLength(0)
    expect(bob!.find('.mp-mark--role').exists()).toBe(true)
    expect(bob!.find('.mp-mark--bridge').exists()).toBe(false)
    expect(eve!.find('.mp-mark--bridge').exists()).toBe(true)
    expect(eve!.find('.mp-mark--role').exists()).toBe(true)
    expect(eve!.find('.mp-mark--owner').exists()).toBe(false)
    // the marks are described, not part of the name
    expect(me!.attributes('aria-label')).toBe('Moi, Accès complet')
    expect(w.find(`#${me!.attributes('aria-describedby')}`).text()).toContain('Propriétaire')
  })

  it('shows max avatars then a +N chip that opens the rest', async () => {
    const f = fakePresence([...team(), P('u1'), P('u2')])
    const w = draw(f, { max: 4 })
    expect(avatars(w)).toHaveLength(4)
    const more = w.find('.mp-more')
    expect(more.text()).toBe('+2')
    expect(more.attributes('aria-label')).toBe('2 autres participants')
    await more.trigger('click')
    const items = w.findAll('[role="menu"] [role="menuitem"]')
    expect(items.map((i) => i.find('.mp-item__text').text())).toEqual(['Nom u1, Accès complet', 'Nom u2, Accès complet'])
    await items[1]!.trigger('click')
    await flush()
    expect(w.find('[role="menu"]').attributes('aria-label')).toBe('Actions pour Nom u2')
    expect(w.find('.mp-more').exists()).toBe(true)
  })

  it('defaults to 5 and has no chip when everyone fits', () => {
    const w = draw(fakePresence(team()))
    expect(w.find('.mp-more').exists()).toBe(false)
    const w2 = draw(fakePresence(Array.from({ length: 8 }, (_, i) => P(`p${i}`, { self: i === 0 }))))
    expect(avatars(w2)).toHaveLength(5)
    expect(w2.find('.mp-more').text()).toBe('+3')
  })

  it('draws who I follow and who follows me', () => {
    const list = team().map((p) => (p.id === 'me' ? { ...p, following: 'ada' } : p.id === 'bob' ? { ...p, following: 'me' } : p))
    const w = draw(fakePresence(list))
    const [, ada, bob] = avatars(w)
    expect(ada!.attributes('data-following')).toBeDefined()
    expect(bob!.attributes('data-follower')).toBeDefined()
    expect(bob!.find('.mp-dot').exists()).toBe(true)
  })

  it('opens a menu to follow, then to stop following', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    const ada = avatars(w)[1]!
    expect(ada.attributes('aria-haspopup')).toBe('menu')
    await ada.trigger('click')
    expect(ada.attributes('aria-expanded')).toBe('true')
    const item = w.find('[role="menuitem"]')
    expect(item.text()).toBe('Suivre')
    await item.trigger('click')
    expect(f.follow).toHaveBeenCalledWith('ada')
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(avatars(w)[1]!.attributes('data-following')).toBeDefined()
    await avatars(w)[1]!.trigger('click')
    expect(w.find('[role="menuitem"]').text()).toBe('Ne plus suivre')
    await w.find('[role="menuitem"]').trigger('click')
    expect(f.follow).toHaveBeenLastCalledWith(null)
  })

  it('offers the roles as radios to an owner, never for me', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    await avatars(w)[2]!.trigger('click') // bob, a commenter
    const radios = w.findAll('[role="menuitemradio"]')
    expect(radios.map((r) => r.text())).toEqual(['Accès complet', 'Commentaires', 'Observateur'])
    expect(radios.map((r) => r.attributes('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(w.find('[role="group"].mp-roles').attributes('aria-label')).toBe('Rôle')
    await radios[2]!.trigger('click')
    expect(f.setRole).toHaveBeenCalledWith('bob', 'observer')
    await flush()
    // my own avatar opens nothing
    const me = avatars(w)[0]!
    expect(me.attributes('aria-haspopup')).toBeUndefined()
    await me.trigger('click')
    expect(w.find('[role="menu"]').exists()).toBe(false)
  })

  describe('roles', () => {
    const open = async (f: Fake, props: Record<string, unknown>, at = 2) => {
      const w = draw(f, props)
      await avatars(w)[at]!.trigger('click')
      return w
    }
    const radios = (w: VueWrapper<any>) => w.findAll('[role="menuitemradio"]').map((r) => r.attributes('data-role'))

    it('lists only the given roles, in the order of ROLES, without unknown values or duplicates', async () => {
      const w = await open(fakePresence(team()), { roles: ['observer', 'full', 'full', 'admin'] })
      expect(radios(w)).toEqual(['full', 'observer'])
    })

    it('calls a function with the participant', async () => {
      const f = fakePresence(team())
      const roles = vi.fn((p: ParticipantLike) => (p.kind === 'bridge' ? (['observer'] as PresenceRole[]) : (['full', 'comment'] as PresenceRole[])))
      const w = await open(f, { roles })
      expect(roles).toHaveBeenCalledWith(expect.objectContaining({ id: 'bob' }))
      expect(radios(w)).toEqual(['full', 'comment'])
      await w.find('[role="menuitemradio"][data-role="full"]').trigger('click')
      expect(f.setRole).toHaveBeenCalledWith('bob', 'full')
    })

    it('hides the group under two roles for that participant, and keeps follow', async () => {
      const f = fakePresence(team())
      const w = await open(f, { roles: (p: ParticipantLike) => (p.id === 'eve' ? ['observer'] : ['full', 'observer']) }, 3)
      expect(w.find('.mp-roles').exists()).toBe(false)
      expect(w.findAll('[role="menuitem"]').map((i) => i.text())).toEqual(['Suivre'])
      await w.find('[role="menuitem"]').trigger('click')
      expect(f.follow).toHaveBeenCalledWith('eve')
      await avatars(w)[2]!.trigger('click')
      expect(radios(w)).toEqual(['full', 'observer'])
      const none = await open(fakePresence(team()), { roles: [] })
      expect(none.find('.mp-roles').exists()).toBe(false)
    })

    it('keeps the default of three, and the keyboard goes over a shorter list', async () => {
      expect(radios(await open(fakePresence(team()), {}))).toEqual(['full', 'comment', 'observer'])
      const w = await open(fakePresence(team()), { roles: ['full', 'observer'] }, 1)
      const items = w.findAll<HTMLElement>('[role^="menuitem"]')
      expect(items).toHaveLength(3)
      ;(items[0]!.element as HTMLElement).focus()
      await items[0]!.trigger('keydown', { key: 'End' })
      expect(document.activeElement).toBe(items[2]!.element)
      await items[2]!.trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement).toBe(items[0]!.element)
      await items[0]!.trigger('keydown', { key: 'ArrowUp' })
      expect(document.activeElement).toBe(items[2]!.element)
    })

    it('refuses a role that is no longer in the list at click time', async () => {
      const f = fakePresence(team())
      const allowed = ref<PresenceRole[]>(['full', 'comment', 'observer'])
      const w = await open(f, { roles: () => allowed.value })
      const stale = w.find('[role="menuitemradio"][data-role="observer"]')
      allowed.value = ['full', 'comment']
      await stale.trigger('click')
      expect(f.setRole).not.toHaveBeenCalled()
    })
  })

  it('does not offer roles when I am not an owner', async () => {
    const f = fakePresence(team().map((p) => (p.self ? { ...p, owner: false } : p)))
    const w = draw(f)
    await avatars(w)[1]!.trigger('click')
    expect(w.findAll('[role="menuitem"]')).toHaveLength(1)
    expect(w.find('[role="menuitemradio"]').exists()).toBe(false)
  })

  it('does not call setRole for the role already held', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    await avatars(w)[2]!.trigger('click')
    await w.findAll('[role="menuitemradio"]')[1]!.trigger('click')
    expect(f.setRole).not.toHaveBeenCalled()
  })

  it('moves with arrows, closes on Escape giving the focus back, and on a press outside', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    const ada = avatars(w)[1]!
    ;(ada.element as HTMLElement).focus()
    await ada.trigger('keydown', { key: 'ArrowDown' })
    await flush()
    const items = w.findAll<HTMLElement>('[role^="menuitem"]')
    expect(document.activeElement).toBe(items[0]!.element)
    await items[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1]!.element)
    await items[1]!.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(items[3]!.element)
    await items[3]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0]!.element)
    await items[0]!.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[3]!.element)

    items[3]!.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(ada.element)

    await ada.trigger('click')
    expect(w.find('[role="menu"]').exists()).toBe(true)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    // a press inside keeps it
    await ada.trigger('click')
    ada.element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(true)
  })

  it('closes the menu when its person leaves, and unsubscribes on unmount', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    await avatars(w)[1]!.trigger('click')
    f.set(team().filter((p) => p.id !== 'ada'))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })

  it('takes its texts from the prop or the provider', () => {
    const f = fakePresence(team())
    const w = draw(f, { texts: { avatarLabel: '{role}: {name}', roleFull: 'Full' } })
    expect(avatars(w)[1]!.attributes('aria-label')).toBe('Full: Ada Lovelace')
    const Wrap = defineComponent({
      setup() { provideMPresenceTexts({ roleFull: 'Complet' }); return () => h(MPresenceAvatars, { presence: f.presence }) },
    })
    const w2 = mountIt(Wrap, {})
    expect(w2.find('.mp-avatar').attributes('aria-label')).toBe('Moi, Complet')
  })
})

describe('participantLabel', () => {
  const people = () => [
    P('me', { self: true, owner: true, name: 'Moi', kind: 'self' }),
    P('own', { name: 'Écran de Ann', user: 'Ann', kind: 'own' }),
    P('br', { name: 'tablette-salon', user: '  Bob Martin ', kind: 'bridge', color: '#d4143c' }),
    P('nu', { name: 'Écran de Cléo', kind: 'bridge' }),
    P('ws', { name: 'Écran de Dan', user: '   ', kind: 'bridge' }),
  ]
  it('is user for another account, else the screen name', () => {
    const [, own, br, nu, ws] = people()
    expect(participantLabel(br!)).toBe('Bob Martin')
    expect(participantLabel(own!)).toBe('Écran de Ann')
    expect(participantLabel(nu!)).toBe('Écran de Cléo')
    expect(participantLabel(ws!)).toBe('Écran de Dan')
    expect(participantLabel({ ...br!, user: 3 as never })).toBe('tablette-salon')
  })
  it('labels avatars, the overflow menu, the menu, cursors and the follow bar', async () => {
    const f = fakePresence(people())
    const w = mountIt(MPresenceAvatars, { presence: f.presence, max: 3 })
    const av = w.findAll('.mp-avatar:not(.mp-more)')
    expect(av.map((a) => a.attributes('aria-label'))).toEqual(['Moi, Accès complet', 'Écran de Ann, Accès complet', 'Bob Martin, Accès complet'])
    expect(av[1]!.text()).toContain('ÉA')
    expect(av[2]!.text()).toContain('BM')
    await av[2]!.trigger('click')
    expect(w.find('[role="menu"]').attributes('aria-label')).toBe('Actions pour Bob Martin')
    await w.find('.mp-avatar').trigger('click')
    await w.find('.mp-more').trigger('click')
    expect(w.findAll('[role="menu"] [role="menuitem"]').map((i) => i.find('.mp-item__text').text())).toEqual(['Écran de Cléo, Accès complet', 'Écran de Dan, Accès complet'])

    const c = mountIt(MPresenceCursors, { presence: f.presence })
    f.emitCursor('br', { x: 0.1, y: 0.1 })
    f.emitCursor('own', { x: 0.2, y: 0.2 })
    f.emitCursor('ws', { x: 0.3, y: 0.3 })
    await frame()
    expect(c.findAll('.mp-cursor__label').map((l) => l.text()).sort()).toEqual(['Bob Martin', 'Écran de Ann', 'Écran de Dan'])

    const b = mountIt(MPresenceFollowBar, { presence: f.presence })
    f.presence.follow('br')
    await flush()
    expect(b.text()).toContain('Vous suivez Bob Martin')
    f.set(people().map((p) => (p.id === 'br' || p.id === 'own' ? { ...p, following: 'me' } : p)))
    await flush()
    expect(b.text()).toContain('2 personnes vous suivent')
    f.set(people().map((p) => (p.id === 'br' ? { ...p, following: 'me' } : p)))
    await flush()
    expect(b.text()).toContain('Bob Martin vous suit')
  })
})

describe('MPresenceFollowBar', () => {
  const draw = (f: Fake) => mountIt(MPresenceFollowBar, { presence: f.presence })

  it('is a status that is empty until something is followed', () => {
    const w = draw(fakePresence(team()))
    expect(w.attributes('role')).toBe('status')
    expect(w.text()).toBe('')
  })

  it('says whom I follow, in their colour, and stops on the button', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.presence.follow('ada')
    await flush()
    expect(w.text()).toContain('Vous suivez Ada Lovelace')
    expect(w.find('.mp-follow').attributes('style')).toContain('--mp-color: #d4143c')
    const stop = w.find('button')
    expect(stop.text()).toBe('Arrêter')
    await stop.trigger('click')
    expect(f.follow).toHaveBeenLastCalledWith(null)
    await flush()
    expect(w.find('.mp-follow').exists()).toBe(false)
  })

  it('names one follower and counts several', async () => {
    const f = fakePresence(team())
    const w = draw(f)
    f.set(team().map((p) => (p.id === 'bob' ? { ...p, following: 'me' } : p)))
    await flush()
    expect(w.text()).toBe('Bob vous suit')
    f.set(team().map((p) => (p.id === 'bob' || p.id === 'eve' ? { ...p, following: 'me' } : p)))
    await flush()
    expect(w.text()).toBe('2 personnes vous suivent')
    f.set(team())
    await flush()
    expect(w.text()).toBe('')
  })

  it('takes its texts', async () => {
    const f = fakePresence(team())
    const w = mountIt(MPresenceFollowBar, { presence: f.presence, texts: { followBar: 'Following {name}', stop: 'Stop' } })
    f.presence.follow('ada')
    await flush()
    expect(w.text()).toContain('Following Ada Lovelace')
    expect(w.find('button').text()).toBe('Stop')
  })
})

describe('MPresence and the entries', () => {
  it('draws cursors and the follow bar, and gives its texts to the slot', async () => {
    const f = fakePresence(team())
    const w = mountIt(MPresence, { presence: f.presence, texts: { roleFull: 'Full' }, space: 's' }, { default: () => h(MPresenceAvatars, { presence: f.presence }) })
    f.emitCursor('ada', { x: 0.1, y: 0.1, space: 's' })
    f.presence.follow('ada')
    await frame()
    expect(w.find('.mp-cursor').exists()).toBe(true)
    expect(w.find('.mp-follow').exists()).toBe(true)
    expect(w.find('.mp-avatar').attributes('aria-label')).toBe('Moi, Full')
  })
  it('is not in the main entry, and uses Lucide icons only', () => {
    expect(Object.keys(main).some((k) => k.startsWith('MPresence'))).toBe(false)
  })
})

describe('usePresencePointer in space', () => {
  const setup = (opts?: Parameters<typeof usePresencePointer>[2]) => {
    const f = fakePresence(team())
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON() {} }) as DOMRect
    document.body.appendChild(el)
    const elRef = ref<HTMLElement | null>(null)
    const w = mountIt(defineComponent({ setup() { usePresencePointer(f.presence, elRef, opts); return () => h('i') } }), {})
    elRef.value = el
    return { f, el, w }
  }
  const ev = (el: HTMLElement, type: string, x = 0, y = 0) => {
    const e = new Event(type, { bubbles: true }) as any
    e.clientX = x; e.clientY = y; e.pointerType = 'mouse'
    el.dispatchEvent(e)
  }

  it('publishes the z and the space that map returns', async () => {
    const { f, el } = setup({ map: (e) => ({ x: e.clientX, y: 2, z: -3.5, space: 'world' }) })
    await nextTick()
    ev(el, 'pointermove', 7)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 7, y: 2, z: -3.5, down: false, space: 'world' })
  })

  it('lets the space of map win over the option for that event only', async () => {
    let own: string | undefined = 'world'
    const { f, el } = setup({ space: 'board', map: (e) => ({ x: e.clientX, y: 0, space: own }) })
    await nextTick()
    ev(el, 'pointermove', 1)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 1, y: 0, down: false, space: 'world' })
    own = undefined
    ev(el, 'pointermove', 2)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 2, y: 0, down: false, space: 'board' })
  })

  it('drops a z that is not a finite number', async () => {
    let z: unknown = NaN
    const { f, el } = setup({ map: (e) => ({ x: e.clientX, y: 0, z: z as number }) })
    await nextTick()
    for (const bad of [NaN, Infinity, -Infinity, '3', null, undefined]) {
      z = bad
      ev(el, 'pointermove', 1)
      expect(f.cursor).toHaveBeenLastCalledWith({ x: 1, y: 0, down: false })
    }
    z = 0
    ev(el, 'pointermove', 1)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 1, y: 0, z: 0, down: false })
  })

  it('keeps the last cursor on null by default', async () => {
    const { f, el } = setup({ map: (e) => (e.clientX < 0 ? null : { x: e.clientX, y: 0 }) })
    await nextTick()
    ev(el, 'pointermove', 5)
    ev(el, 'pointermove', -1)
    ev(el, 'pointermove', -2)
    expect(f.cursor).toHaveBeenCalledTimes(1)
  })

  it('hides once on null with hideOnNull, and shows again with the next point', async () => {
    const { f, el } = setup({ hideOnNull: true, map: (e) => (e.clientX < 0 ? null : { x: e.clientX, y: 0, z: 1 }) })
    await nextTick()
    ev(el, 'pointermove', -1) // nothing shown yet: nothing to hide
    expect(f.cursor).not.toHaveBeenCalled()
    ev(el, 'pointermove', 5)
    ev(el, 'pointermove', -1)
    ev(el, 'pointermove', -2)
    ev(el, 'pointermove', -3)
    expect(f.cursor.mock.calls.map((c) => c[0])).toEqual([{ x: 5, y: 0, z: 1, down: false }, null])
    ev(el, 'pointermove', 6)
    ev(el, 'pointermove', -1)
    expect(f.cursor.mock.calls.map((c) => c[0])).toEqual([{ x: 5, y: 0, z: 1, down: false }, null, { x: 6, y: 0, z: 1, down: false }, null])
  })

  it('does not send a second null after a leave with hideOnNull', async () => {
    const { f, el } = setup({ hideOnNull: true, map: (e) => (e.clientX < 0 ? null : { x: e.clientX, y: 0 }) })
    await nextTick()
    ev(el, 'pointermove', 5)
    ev(el, 'pointerleave')
    ev(el, 'pointermove', -1)
    expect(f.cursor).toHaveBeenCalledTimes(2)
    expect(f.cursor).toHaveBeenLastCalledWith(null)
  })
})

describe('MPresenceCursors refresh', () => {
  const draw = (f: Fake, props: Record<string, unknown> = {}) => mountIt(MPresenceCursors, { presence: f.presence, ...props })
  const cursorEl = (w: VueWrapper<any>, id: string) => w.find<HTMLElement>(`[data-participant="${id}"]`)

  it('gives map the whole cursor', async () => {
    const f = fakePresence(team())
    const map = vi.fn(() => ({ x: 1, y: 2 }))
    draw(f, { map })
    const c = { x: 0.1, y: 0.2, z: 3, space: 'world', down: true }
    f.emitCursor('ada', c)
    await frame()
    expect(map).toHaveBeenCalledWith(c, { width: 800, height: 400 })
  })

  it('places the cursors again with a changed projection, at once', async () => {
    const f = fakePresence(team())
    let shift = 0
    const map = (c: CursorLike) => ({ x: c.x * 100 + shift, y: c.y * 100 })
    const w = draw(f, { map })
    f.emitCursor('ada', { x: 1, y: 2, z: 5, space: 'world' })
    f.emitCursor('bob', { x: 3, y: 4, z: 5, space: 'world' })
    await frame()
    const el = cursorEl(w, 'ada').element
    expect(el.style.transform).toBe('translate3d(100px, 200px, 0)')
    shift = 50
    ;(w.vm as any).refresh()
    // synchronous, no frame needed, and no glide: the transition is off while the jump lasts
    expect(el.style.transform).toBe('translate3d(150px, 200px, 0)')
    expect(cursorEl(w, 'bob').element.style.transform).toBe('translate3d(350px, 400px, 0)')
    expect(el.hasAttribute('data-jump')).toBe(true)
    expect(cursorEl(w, 'ada').element).toBe(el)
    await frame()
    expect(el.hasAttribute('data-jump')).toBe(false)
    // an ordinary move glides again
    f.emitCursor('ada', { x: 2, y: 2 })
    await frame()
    expect(el.style.transform).toBe('translate3d(250px, 200px, 0)')
    expect(el.hasAttribute('data-jump')).toBe(false)
  })

  it('keeps data-jump while refreshes go on every frame', async () => {
    const f = fakePresence(team())
    let shift = 0
    const w = draw(f, { map: (c: CursorLike) => ({ x: c.x + shift, y: 0 }) })
    f.emitCursor('ada', { x: 1, y: 0 })
    await frame()
    const el = cursorEl(w, 'ada').element
    for (let i = 1; i <= 5; i++) {
      shift = i
      ;(w.vm as any).refresh()
      await vi.advanceTimersByTimeAsync(16)
      expect(el.hasAttribute('data-jump')).toBe(true)
      expect(el.style.transform).toBe(`translate3d(${1 + i}px, 0px, 0)`)
    }
    await frame()
    await frame()
    expect(el.hasAttribute('data-jump')).toBe(false)
  })

  it('hides a cursor whose map gives null, and shows it again without a glide', async () => {
    const f = fakePresence(team())
    let visible = true
    const w = draw(f, { map: (c: CursorLike) => (visible ? { x: c.x, y: c.y } : null) })
    f.emitCursor('ada', { x: 10, y: 20, z: 1, space: 'world' })
    await frame()
    expect(w.findAll('.mp-cursor')).toHaveLength(1)
    visible = false
    ;(w.vm as any).refresh()
    await frame()
    await vi.advanceTimersByTimeAsync(400)
    expect(w.findAll('.mp-cursor')).toHaveLength(0)
    visible = true
    ;(w.vm as any).refresh()
    await frame()
    const el = cursorEl(w, 'ada').element
    expect(el.style.transform).toBe('translate3d(10px, 20px, 0)')
    expect(el.hasAttribute('data-jump')).toBe(false) // a fresh element: nothing to glide from
  })

  it('does no work when nothing was received, and does not re-render the list', async () => {
    const f = fakePresence(team())
    const map = vi.fn((c: CursorLike) => ({ x: c.x, y: c.y }))
    const w = draw(f, { map })
    const rect = vi.spyOn(w.element, 'getBoundingClientRect')
    map.mockClear()
    ;(w.vm as any).refresh()
    expect(map).not.toHaveBeenCalled()
    expect(rect).not.toHaveBeenCalled()
    f.emitCursor('ada', { x: 1, y: 1 })
    await frame()
    const html = w.html()
    map.mockClear()
    ;(w.vm as any).refresh()
    expect(map).toHaveBeenCalledTimes(1)
    expect(rect).not.toHaveBeenCalled()
    expect(w.html().replace(' data-jump=""', '')).toBe(html)
  })

  it('leaves cursors of another space alone', async () => {
    const f = fakePresence(team())
    const map = vi.fn((c: CursorLike) => ({ x: c.x, y: c.y }))
    const w = draw(f, { map, space: 'world' })
    f.emitCursor('ada', { x: 1, y: 1, space: 'board' })
    await frame()
    map.mockClear()
    ;(w.vm as any).refresh()
    expect(map).not.toHaveBeenCalled()
    expect(w.findAll('.mp-cursor')).toHaveLength(0)
  })

  it('MPresence passes map and exposes refresh', async () => {
    const f = fakePresence(team())
    let shift = 0
    const w = mountIt(MPresence, { presence: f.presence, map: (c: CursorLike) => ({ x: c.x + shift, y: c.y }) })
    f.emitCursor('ada', { x: 1, y: 2 })
    await frame()
    const el = w.find<HTMLElement>('[data-participant="ada"]').element
    expect(el.style.transform).toBe('translate3d(1px, 2px, 0)')
    shift = 9
    ;(w.vm as any).refresh()
    expect(el.style.transform).toBe('translate3d(10px, 2px, 0)')
  })
})
