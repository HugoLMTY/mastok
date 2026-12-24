import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { MCursorChat, MPresence, MPresenceCursors, type ChatMessageLike, type CursorChatLike, type CursorLike, type ParticipantLike, type PresenceLike } from '../src/presence'
import * as entry from '../src/presence'

const P = (id: string, extra: Partial<ParticipantLike> = {}): ParticipantLike => ({
  id, name: `Nom ${id}`, color: '#3366cc', role: 'full', owner: false, self: false, cursor: null, following: null, kind: 'own', ...extra,
})

function fakePresence(list: ParticipantLike[]) {
  const cursorFns = new Set<(e: { id: string; cursor: CursorLike | null }) => void>()
  const presence = {
    get self() { return list.find((p) => p.self)! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor: vi.fn(), follow: vi.fn(), setRole: vi.fn(),
    on(type: string, fn: never) {
      if (type !== 'cursor') return () => {}
      cursorFns.add(fn)
      return () => { cursorFns.delete(fn) }
    },
  } as unknown as PresenceLike
  return { presence, emitCursor(id: string, c: CursorLike | null) { const p = list.find((x) => x.id === id); if (p) p.cursor = c; cursorFns.forEach((f) => f({ id, cursor: c })) } }
}

function fakeChat() {
  let map = new Map<string, ChatMessageLike>()
  let mineMsg: ChatMessageLike | null = null
  const subs = new Set<(e: { id: string; message: ChatMessageLike | null }) => void>()
  const chat = {
    type: vi.fn(() => true), send: vi.fn(() => true), clear: vi.fn(),
    mine: () => mineMsg, messages: () => map, get: (id: string) => map.get(id), maxLength: 80,
    on: (_t: 'message', fn: (e: { id: string; message: ChatMessageLike | null }) => void) => { subs.add(fn); return () => { subs.delete(fn) } },
  } satisfies CursorChatLike
  return {
    chat, subs,
    set(id: string, message: ChatMessageLike | null, mine = false) {
      map = new Map(map)
      if (message) map.set(id, message); else map.delete(id)
      if (mine) mineMsg = message
      subs.forEach((f) => f({ id, message }))
    },
    preset(id: string, message: ChatMessageLike) { map = new Map(map).set(id, message) },
  }
}
const msg = (id: string, text: string, typing = false): ChatMessageLike => ({ id, text, typing, at: 1 })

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

const team = () => [P('me', { self: true, kind: 'self', color: '#16a34a' }), P('ada', { name: 'Ada', color: '#d4143c', cursor: { x: 0.5, y: 0.5 } }), P('bob', { name: 'Bob' })]

describe('MPresenceCursors chat bubbles', () => {
  const setup = (chat: CursorChatLike | null, list = team()) => {
    const f = fakePresence(list)
    const w = mount(MPresenceCursors, { props: { presence: f.presence, chat }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    return { f, w }
  }

  it('shows a label without a message and a bubble with one, then the label again', async () => {
    const c = fakeChat()
    const { w } = setup(c.chat)
    await flush()
    expect(w.find('.mp-cursor__label').text()).toBe('Ada')
    expect(w.find('.mp-bubble').exists()).toBe(false)
    c.set('ada', msg('ada', 'salut'))
    await flush()
    expect(w.find('.mp-bubble__text').text()).toBe('salut')
    expect(w.find('.mp-bubble__name').text()).toBe('Ada')
    expect(w.find('.mp-cursor__label').exists()).toBe(false)
    c.set('ada', msg('ada', 'salut tout le monde'))
    await flush()
    expect(w.find('.mp-bubble__text').text()).toBe('salut tout le monde')
    c.set('ada', null)
    await flush()
    expect(w.find('.mp-bubble').exists()).toBe(false)
    expect(w.find('.mp-cursor__label').text()).toBe('Ada')
  })

  it('measures a bubble again when its text grows, and puts it left of the arrow', async () => {
    // jsdom has no layout: a tag is 8 px per character in the 800 px overlay, and the cursor is in its middle
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return (this.textContent ?? '').length * 8 } })
    try {
      const c = fakeChat()
      const { w } = setup(c.chat)
      const side = async () => { await flush(); await new Promise((r) => setTimeout(r, 40)); return w.find('.mp-cursor').attributes('data-side') }
      expect(await side()).toBeUndefined()
      c.set('ada', msg('ada', 'oui'))
      expect(await side()).toBeUndefined()
      c.set('ada', msg('ada', 'un message bien plus long, qui ne tient pas à droite'))
      expect(await side()).toBe('left')
      c.set('ada', msg('ada', 'non'))
      expect(await side()).toBeUndefined()
    } finally {
      delete (HTMLElement.prototype as any).offsetWidth
    }
  })

  it('reads the messages already there when the prop is set, and uses the colour and ink', async () => {
    const c = fakeChat()
    c.preset('ada', msg('ada', 'déjà là'))
    const { w } = setup(c.chat)
    await flush()
    expect(w.find('.mp-bubble__text').text()).toBe('déjà là')
    expect((w.find('.mp-cursor').element as HTMLElement).style.getPropertyValue('--mp-ink')).toBe('#fff')
  })

  it('keeps a cursor that carries a message despite hideAfter, and brings back a faded one for a message', async () => {
    vi.useFakeTimers()
    try {
      const c = fakeChat()
      const f = fakePresence(team())
      const w = mount(MPresenceCursors, { props: { presence: f.presence, chat: c.chat, hideAfter: 1000 }, attachTo: document.body }) as VueWrapper<any>
      wrappers.push(w)
      await flush()
      c.set('ada', msg('ada', 'je tape', true))
      vi.advanceTimersByTime(5000)
      await flush()
      expect(w.find('.mp-bubble__text').text()).toBe('je tape')   // a message: the still cursor stays
      c.set('ada', null)
      vi.advanceTimersByTime(1500)
      await flush()
      expect(w.find('.mp-cursor').exists()).toBe(false)           // the message gone: it fades after hideAfter
      c.set('ada', msg('ada', 'revenu'))
      await flush()
      expect(w.find('.mp-bubble__text').text()).toBe('revenu')     // a message brings the faded cursor back where it was
    } finally { vi.useRealTimers() }
  })

  it('marks a message being typed with a caret', async () => {
    const c = fakeChat()
    const { w } = setup(c.chat)
    c.set('ada', msg('ada', 'sal', true))
    await flush()
    expect(w.find('.mp-bubble').attributes('data-typing')).toBeDefined()
    expect(w.find('.mp-bubble__caret').exists()).toBe(true)
    c.set('ada', msg('ada', 'salut', false))
    await flush()
    expect(w.find('.mp-bubble').attributes('data-typing')).toBeUndefined()
    expect(w.find('.mp-bubble__caret').exists()).toBe(false)
  })

  it('draws no bubble for a participant whose cursor is not shown, nor mine', async () => {
    const c = fakeChat()
    const { w } = setup(c.chat)
    c.set('bob', msg('bob', 'invisible'))
    c.set('me', msg('me', 'moi'))
    await flush()
    expect(w.find('.mp-bubble').exists()).toBe(false)
  })

  it('does not re-render the cursor list for a text change', async () => {
    const c = fakeChat()
    const { w } = setup(c.chat)
    await flush()
    const el = w.find('.mp-cursor').element
    c.set('ada', msg('ada', 'a'))
    c.set('ada', msg('ada', 'ab'))
    await flush()
    expect(w.find('.mp-cursor').element).toBe(el)
  })

  it('unsubscribes when the chat changes or the component goes', async () => {
    const c = fakeChat()
    const f = fakePresence(team())
    const w = mount(MPresenceCursors, { props: { presence: f.presence, chat: c.chat }, attachTo: document.body }) as VueWrapper<any>
    expect(c.subs.size).toBe(1)
    await w.setProps({ chat: null })
    expect(c.subs.size).toBe(0)
    await w.setProps({ chat: c.chat })
    expect(c.subs.size).toBe(1)
    w.unmount()
    expect(c.subs.size).toBe(0)
  })
})

describe('MCursorChat', () => {
  const setup = (props: Record<string, unknown> = {}, chatObj = fakeChat()) => {
    const state = reactive({ ...props })
    const Host = defineComponent({
      setup: (_p, { expose }) => {
        let inner: any
        expose({ get chat() { return inner } })
        return () => h('div', { class: 'view', style: 'position:relative' }, [h(MCursorChat, { ref: (r: any) => { inner = r }, chat: chatObj.chat, ...state })])
      },
    })
    const w = mount(Host, { attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    const view = w.find('.view').element as HTMLElement
    const move = () => view.dispatchEvent(new MouseEvent('pointermove', { clientX: 100, clientY: 60, bubbles: true }))
    const key = (k: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) => {
      const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init })
      target.dispatchEvent(e)
      return e
    }
    return { w, view, move, key, c: chatObj, input: () => (document.querySelector('.mp-chat input') ?? undefined) as HTMLInputElement | undefined, state, api: () => w.vm.chat }
  }

  it('opens on / with the pointer inside, focuses the input, and prevents the key', async () => {
    const t = setup()
    t.move()
    const e = t.key('/')
    await flush()
    expect(e.defaultPrevented).toBe(true)
    const i = t.input()!
    expect(i).toBeTruthy()
    expect(document.activeElement).toBe(i)
    expect(i.getAttribute('maxlength')).toBe('80')
    expect(i.getAttribute('enterkeyhint')).toBe('send')
    expect(i.getAttribute('aria-label')).toBe('Message à votre curseur')
    expect(i.getAttribute('placeholder')).toBe('Écrire un message')
  })

  it('does not open with the pointer outside, from an input, with modifiers, disabled, or with no shortcut', async () => {
    const t = setup()
    t.key('/')
    await flush()
    expect(t.input()).toBeUndefined() // pointer never inside
    t.move()
    const field = document.createElement('input'); document.body.appendChild(field)
    t.key('/', {}, field)
    t.key('/', { ctrlKey: true })
    t.key('/', { metaKey: true })
    t.key('/', { altKey: true })
    t.key('/', { repeat: true })
    const area = document.createElement('div'); area.setAttribute('role', 'textbox'); document.body.appendChild(area)
    t.key('/', {}, area)
    await flush()
    expect(t.input()).toBeUndefined()
    t.view.dispatchEvent(new Event('pointerleave'))
    t.key('/')
    await flush()
    expect(t.input()).toBeUndefined()
    const d = setup({ disabled: true }); d.move(); d.key('/'); await flush()
    expect(d.input()).toBeUndefined()
    const n = setup({ shortcut: false }); n.move(); n.key('/'); await flush()
    expect(n.input()).toBeUndefined()
    const o = setup({ shortcut: '.' }); o.move(); o.key('/'); await flush()
    expect(o.input()).toBeUndefined()
    o.key('.'); await flush()
    expect(o.input()).toBeTruthy()
  })

  it('does nothing without a chat', async () => {
    const t = setup({ chat: null })
    t.move(); t.key('/'); await flush()
    expect(t.input()).toBeUndefined()
  })

  async function typed(t: ReturnType<typeof setup>, text: string) {
    t.move(); t.key('/'); await flush()
    const i = t.input()!
    i.value = text
    i.dispatchEvent(new Event('input'))
    await flush()
    return i
  }

  it('sends the text live with type()', async () => {
    const t = setup()
    await typed(t, 'bonjour')
    expect(t.c.chat.type).toHaveBeenLastCalledWith('bonjour')
  })

  it('Enter sends and closes; empty Enter clears', async () => {
    const t = setup()
    const i = await typed(t, 'ok')
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    expect(t.c.chat.send).toHaveBeenCalledTimes(1)
    expect(t.input()).toBeUndefined()
    t.w.unmount()
    const u = setup()
    const j = await typed(u, '  ')
    j.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(u.c.chat.send).not.toHaveBeenCalled()
    expect(u.c.chat.clear).toHaveBeenCalled()
  })

  it('Escape clears and closes', async () => {
    const t = setup()
    const i = await typed(t, 'oups')
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(t.c.chat.clear).toHaveBeenCalledTimes(1)
    expect(t.c.chat.send).not.toHaveBeenCalled()
    expect(t.input()).toBeUndefined()
  })

  it('blur sends when there is text, clears when not', async () => {
    const t = setup()
    const i = await typed(t, 'salut')
    i.dispatchEvent(new Event('blur'))
    await flush()
    expect(t.c.chat.send).toHaveBeenCalledTimes(1)
    expect(t.input()).toBeUndefined()
    t.w.unmount()
    const u = setup()
    const j = await typed(u, '')
    j.dispatchEvent(new Event('blur'))
    await flush()
    expect(u.c.chat.send).not.toHaveBeenCalled()
    expect(u.c.chat.clear).toHaveBeenCalled()
  })

  it('keeps keydowns inside the input from reaching the window', async () => {
    const t = setup()
    const i = await typed(t, 'x')
    const seen = vi.fn()
    window.addEventListener('keydown', seen)
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    window.removeEventListener('keydown', seen)
    expect(seen).not.toHaveBeenCalled()
  })

  it('exposes open() and close(); open() works with no pointer and with a position', async () => {
    const t = setup()
    t.api().open()
    await flush()
    expect(t.input()).toBeTruthy()
    t.api().close()
    await flush()
    expect(t.input()).toBeUndefined()
    t.api().open({ x: 10, y: 20 })
    await flush()
    expect(t.input()).toBeTruthy()
    expect(document.querySelector<HTMLElement>('.mp-chat__bubble')!.style.transform).toContain('translate3d(24px, 38px')
  })

  it('shows my sent message as a bubble until it goes', async () => {
    const t = setup()
    t.move()
    t.c.set('me', msg('me', 'envoyé'), true)
    await flush()
    expect(document.querySelector('.mp-chat__text')!.textContent).toBe('envoyé')
    expect(t.input()).toBeUndefined()
    t.c.set('me', null, true)
    await flush()
    expect(document.querySelector('.mp-chat__text')).toBeNull()
  })

  it('closes when it becomes disabled', async () => {
    const t = setup()
    await typed(t, 'a')
    t.state.disabled = true
    await flush()
    expect(t.input()).toBeUndefined()
  })
})

describe('MPresence with a chat', () => {
  it('draws the input overlay and exposes openChat', async () => {
    const c = fakeChat()
    const f = fakePresence(team())
    const w = mount(MPresence, { props: { presence: f.presence, chat: c.chat }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    expect(w.findComponent(MCursorChat).exists()).toBe(true)
    w.vm.openChat({ x: 5, y: 5 })
    await flush()
    expect(document.querySelector('.mp-chat input')).toBeTruthy()
    const none = mount(MPresence, { props: { presence: f.presence }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(none)
    expect(none.findComponent(MCursorChat).exists()).toBe(false)
    expect(entry.MCursorChat).toBe(MCursorChat)
  })
})
