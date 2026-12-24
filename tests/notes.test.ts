import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { MNotes, MNOTES_TEXTS_EN, type TargetLike } from '../src/notes'
import { fakeNotes, fakeSpatial } from './notes-fake'

const T = (id: string, name: string, meta?: Record<string, unknown>): TargetLike => ({ id, name, kind: 'own', ...(meta ? { meta } : {}) })

let wrappers: VueWrapper[] = []
const mountIt = (props: Record<string, unknown>, stubs?: Record<string, boolean>) => {
  const w = mount(MNotes, { props: props as never, attachTo: document.body, ...(stubs ? { global: { stubs } } : {}) }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { for (let i = 0; i < 3; i++) { await Promise.resolve(); await nextTick() } }
const rect = (el: Element, x: number, y: number, w: number, hgt: number) => {
  el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + hgt, width: w, height: hgt, x, y, toJSON() {} }) as DOMRect
}
const fire = (el: Element | Window, type: string, x = 0, y = 0, extra: Record<string, unknown> = {}) => {
  const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true })
  Object.assign(e, { pointerId: 1, pointerType: 'mouse', ...extra })
  Object.defineProperty(e, 'pointerId', { value: 1 })
  Object.defineProperty(e, 'pointerType', { value: 'mouse' })
  el.dispatchEvent(e)
}
const slots = () => [...document.querySelectorAll<HTMLElement>('.mn-notes__slot')]
const $ = <E extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<E>(sel)!
const click = async (sel: string) => { $(sel).click(); await flush() }

/** The layer is 1000 × 800 and the note 200 × 200 at 400, 320. */
function layOut() {
  rect($('.mn-notes'), 0, 0, 1000, 800)
  rect($('.mn-note'), 400, 320, 200, 200)
}

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-mnote-drag')
  vi.useRealTimers()
})

describe('MNotes', () => {
  it('shows the floating notes and the pinned ones of the page shown', async () => {
    const f = fakeNotes()
    f.put({ text: 'floating' })
    f.put({ text: 'here', pinned: true, page: 'a' })
    f.put({ text: 'elsewhere', pinned: true, page: 'b' })
    f.put({ text: 'everywhere', pinned: true, page: null })
    const w = mountIt({ notes: f.notes, page: 'a' })
    await flush()
    const shown = () => [...document.querySelectorAll<HTMLTextAreaElement>('textarea')].map((t) => t.value)
    expect(shown()).toEqual(['floating', 'here', 'everywhere'])
    await w.setProps({ page: 'b' })
    await flush()
    expect(shown().sort()).toEqual(['elsewhere', 'everywhere', 'floating'])
    await w.setProps({ page: null })
    await flush()
    expect(shown().sort()).toEqual(['everywhere', 'floating'])
  })

  it('places a note at its share of the layer and keeps it named', async () => {
    const f = fakeNotes()
    f.put({ at: { x: 0.25, y: 0.5 }, from: { id: 'p', name: 'Salon' } })
    f.put({ at: { x: 1, y: 1 } })
    mountIt({ notes: f.notes })
    await flush()
    expect(slots()[0]!.style.getPropertyValue('--mn-x')).toBe('0.25')
    expect(slots()[0]!.style.getPropertyValue('--mn-y')).toBe('0.5')
    const notes = [...document.querySelectorAll('.mn-note')]
    expect(notes[0]!.getAttribute('aria-label')).toBe('Note de : Salon')
    expect(notes[0]!.querySelector('.mn-note__from')!.textContent).toBe('De : Salon')
    expect(notes[1]!.getAttribute('aria-label')).toBe('Note')
  })

  it('edits the text as it is typed, as plain text, and Escape leaves the field for the note', async () => {
    const f = fakeNotes()
    f.put({ text: '<img src=x>' })
    mountIt({ notes: f.notes })
    await flush()
    const area = $<HTMLTextAreaElement>('textarea')
    expect(area.value).toBe('<img src=x>')
    expect(document.querySelector('.mn-note img')).toBeNull()
    expect(area.getAttribute('maxlength')).toBe('1000')
    area.value = 'milk'
    area.dispatchEvent(new Event('input'))
    expect(f.called('edit')).toEqual([['edit', 'n1', { text: 'milk' }]])
    area.focus()
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(document.activeElement).toBe($('.mn-note'))
  })

  it('draws a stroke in shares of the body, spaced, sent on release; undo and erase', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    const ink = $('.mn-note__ink')
    rect(ink, 100, 100, 200, 100)
    fire(ink, 'pointerdown', 100, 100)                        // not drawing yet: the layer is not a pen
    fire(window, 'pointerup', 100, 100)
    expect(f.called('stroke')).toEqual([])
    await click('.mn-note__draw')
    expect($('.mn-note__draw').getAttribute('aria-pressed')).toBe('true')
    expect($('.mn-note__undo').getAttribute('aria-disabled')).toBe('true')
    fire(ink, 'pointerdown', 120, 120)
    fire(window, 'pointermove', 120.2, 120)                   // closer than 0.004 of the width: left out
    fire(window, 'pointermove', 200, 150)
    await flush()
    expect(document.querySelector('.mn-note__live')).not.toBeNull()
    fire(window, 'pointerup', 400, 90)                        // outside: kept in the body
    await flush()
    expect(f.called('stroke')).toEqual([['stroke', 'n1', [0.1, 0.2, 0.5, 0.5, 1, 0]]])
    expect(document.querySelector('.mn-note__live')).toBeNull()
    expect($('polyline').getAttribute('points')).toBe('100,200 500,500 1000,0')
    await click('.mn-note__undo')
    expect(f.called('undo')).toHaveLength(1)
    expect(document.querySelector('polyline')).toBeNull()
    fire(ink, 'pointerdown', 150, 150)                        // a tap is a dot
    fire(window, 'pointerup', 150, 150)
    await flush()
    expect(f.called('stroke').at(-1)![2]).toEqual([0.25, 0.5, 0.25, 0.5])
    await click('.mn-note__erase')
    expect(f.called('clear')).toHaveLength(1)
  })

  it('thins a long stroke, drops a cancelled one, and says when the drawing is full', async () => {
    const f = fakeNotes()
    const note = f.put()
    mountIt({ notes: f.notes })
    await flush()
    const ink = $('.mn-note__ink')
    rect(ink, 0, 0, 1000, 1000)
    await click('.mn-note__draw')
    fire(ink, 'pointerdown', 0, 0)
    for (let i = 1; i <= 900; i++) fire(window, 'pointermove', i, i % 2 ? 10 : 0)
    fire(window, 'pointerup', 900, 0)
    const sent = f.called('stroke')[0]![2] as number[]
    expect(sent.length / 2).toBeLessThanOrEqual(400)
    expect(sent.slice(0, 2)).toEqual([0, 0])
    expect(sent.slice(-2)).toEqual([0.9, 0])
    fire(ink, 'pointerdown', 10, 10)
    fire(window, 'pointermove', 90, 90)
    fire(window, 'pointercancel', 90, 90)
    expect(f.called('stroke')).toHaveLength(1)
    f.notes.restore({ v: 1, notes: [{ ...note, strokes: Array.from({ length: 200 }, () => [0, 0, 1, 1]) }] })
    await flush()
    const ink2 = $('.mn-note__ink')
    rect(ink2, 0, 0, 1000, 1000)
    fire(ink2, 'pointerdown', 10, 10)
    fire(window, 'pointerup', 90, 90)
    await flush()
    expect($('.mn-note__notice').textContent).toContain('Croquis plein')
  })

  it('pins on the page shown, a pinned note does not move, and unpins', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes, page: 'a' })
    await flush()
    await click('.mn-note__pin')
    expect(f.called('pin')).toEqual([['pin', 'n1', 'a']])
    expect($('.mn-note__pin').getAttribute('aria-pressed')).toBe('true')
    layOut()
    fire($('.mn-note__bar'), 'pointerdown', 450, 330)
    fire(window, 'pointermove', 600, 500)
    fire(window, 'pointerup', 600, 500)
    expect(f.called('move')).toEqual([])
    await click('.mn-note__pin')
    expect(f.called('unpin')).toHaveLength(1)
  })

  it('moves by its header, follows during the gesture and stays whole in the layer', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    layOut()
    const el = $('.mn-note')
    fire($('.mn-note__bar'), 'pointerdown', 450, 330)
    fire(window, 'pointermove', 452, 330)                     // under the slop
    expect(el.style.translate).toBe('')
    fire(window, 'pointermove', 550, 380)
    expect(el.style.translate).toBe('100px 50px')
    fire(window, 'pointerup', 550, 380)
    expect(el.style.translate).toBe('')
    expect(f.called('move').at(-1)).toEqual(['move', 'n1', { x: 0.5, y: 0.4625 }])
    layOut()
    fire($('.mn-note__bar'), 'pointerdown', 450, 330)
    fire(window, 'pointermove', 5000, -5000)
    fire(window, 'pointerup', 5000, -5000)
    expect(f.called('move').at(-1)).toEqual(['move', 'n1', { x: 0.8, y: 0 }])
    const moves = f.called('move').length
    fire($('.mn-note__bar'), 'pointerdown', 450, 330)
    fire(window, 'pointermove', 600, 600)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    fire(window, 'pointerup', 600, 600)
    expect(f.called('move')).toHaveLength(moves)
    expect($('.mn-note').style.translate).toBe('')
    fire($('.mn-note__close'), 'pointerdown', 450, 330)       // a button is not a handle
    fire(window, 'pointermove', 600, 600)
    expect($('.mn-note').style.translate).toBe('')
  })

  it('sends to a screen: the list, move or a kept copy, waiting, then gone', async () => {
    const f = fakeNotes({ targets: [T('a', 'Salon', { form: 'tv' }), T('b', 'Tablette')] })
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    await click('.mn-note__send')
    expect([...document.querySelectorAll('.mn-note__target')].map((e) => e.textContent!.trim())).toEqual(['Salon', 'Tablette'])
    const keep = $<HTMLInputElement>('.mn-note__keep input')
    expect(keep.disabled).toBe(false)
    keep.click()
    await click('[data-target="a"]')
    expect(f.called('send')).toEqual([['send', 'n1', 'a', 'copy']])
    expect($('.mn-note__send').getAttribute('aria-busy')).toBe('true')
    f.pending[0]!.settle()
    await flush()
    expect($('.mn-note__send').getAttribute('aria-busy')).toBe('false')
    await click('.mn-note__send')
    $<HTMLInputElement>('.mn-note__keep input').click()       // unticked again: it moves
    await click('[data-target="b"]')
    expect(f.called('send').at(-1)).toEqual(['send', 'n1', 'b', 'move'])
    f.pending[1]!.settle()
    await flush()
    expect(document.querySelector('.mn-note')).toBeNull()
  })

  it('a pinned note is always sent as a copy; a failure is said; the menu closes on Escape and outside', async () => {
    const f = fakeNotes({ targets: [T('a', 'Salon')] })
    f.put({ pinned: true })
    mountIt({ notes: f.notes })
    await flush()
    await click('.mn-note__send')
    const keep = $<HTMLInputElement>('.mn-note__keep input')
    expect([keep.checked, keep.disabled]).toEqual([true, true])
    $('.mn-note__menu').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(document.querySelector('.mn-note__menu')).toBeNull()
    await click('.mn-note__send')
    fire(document.body, 'pointerdown')
    await flush()
    expect(document.querySelector('.mn-note__menu')).toBeNull()
    await click('.mn-note__send')
    await click('[data-target="a"]')
    f.pending[0]!.settle({ ok: false, reason: 'timeout' })
    await flush()
    expect($('.mn-note__notice').textContent).toContain('Salon')
  })

  it('says why the other screen did not take the note, by its code, else as before', async () => {
    const f = fakeNotes({ targets: [T('a', 'Salon')] })
    f.put()
    const w = mountIt({ notes: f.notes })
    await flush()
    const after = async (code?: string) => {
      await click('.mn-note__send')
      await click('[data-target="a"]')
      f.pending.at(-1)!.settle({ ok: false, reason: 'failed', ...(code ? { code } : {}) })
      await flush()
      return $('.mn-note__notice').textContent!.trim()
    }
    const said = async (code: string | undefined, text: string) => expect(await after(code)).toContain(text)
    await said('sender-limit', 'Salon a déjà trois notes de cet écran')
    await said('limit', 'Salon a déjà 30 notes')
    await said('invalid', 'Note trop longue ou trop dessinée pour Salon')
    await said('refused', 'Salon a refusé')
    await said(undefined, 'L’envoi vers Salon a échoué')
    await said('something newer', 'L’envoi vers Salon a échoué')
    await w.setProps({ texts: MNOTES_TEXTS_EN })
    await said('sender-limit', 'Salon already has three notes from this screen')
    await said('limit', 'Salon already has 30 notes')
    await said('invalid', 'Note too long or too detailed for Salon')
  })

  it('a copy that arrived says so on the note; a failure still says why', async () => {
    const f = fakeNotes({ targets: [T('a', 'Salon')] })
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    await click('.mn-note__send')
    $<HTMLInputElement>('.mn-note__keep input').click()
    await flush()
    await click('[data-target="a"]')
    f.pending.at(-1)!.settle()
    await flush()
    expect($('.mn-note__notice').textContent).toContain('Copie envoyée à Salon')
    await click('.mn-note__send')
    await click('[data-target="a"]')
    f.pending.at(-1)!.settle({ ok: false, reason: 'timeout' })
    await flush()
    expect($('.mn-note__notice').textContent).not.toContain('Copie envoyée')
  })

  it('a press gives the note the focus: not to the field for a finger that draws, without scrolling', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    const outside = document.body.appendChild(document.createElement('button'))
    const card = $('.mn-note')
    const focus = vi.spyOn(card, 'focus')
    const press = async (sel: string) => {
      outside.focus()
      fire($(sel), 'pointerdown', 0, 0)
      fire(window, 'pointerup', 0, 0)
      await flush()
    }
    await press('.mn-note__bar')
    expect(document.activeElement).toBe(card)
    expect(focus).toHaveBeenLastCalledWith(expect.objectContaining({ preventScroll: true }))
    await click('.mn-note__draw')
    await press('.mn-note__ink')
    expect(document.activeElement).toBe(card)
    await press('.mn-note__foot')
    expect(document.activeElement).toBe(card)
    // already in the note: the field keeps it while its header is pressed
    const area = $<HTMLTextAreaElement>('textarea')
    area.focus()
    fire($('.mn-note__bar'), 'pointerdown')
    fire(window, 'pointerup')
    expect(document.activeElement).toBe(area)
    // the field and the buttons take their own, as the browser does: left alone
    outside.focus()
    fire(area, 'pointerdown')
    expect(document.activeElement).toBe(outside)
  })

  it('the notes already there fade in when the layer appears, not under reduced motion', async () => {
    const calls: [Keyframe[], KeyframeAnimationOptions][] = []
    const proto = HTMLElement.prototype as unknown as { animate?: unknown }
    const before = proto.animate
    proto.animate = function (frames: Keyframe[], options: KeyframeAnimationOptions) {
      calls.push([frames, options])
      return { onfinish: null, oncancel: null }
    }
    try {
      const f = fakeNotes()
      f.put(); f.put()
      mountIt({ notes: f.notes }, { 'transition-group': false })
      await flush()
      expect(calls.map((c) => c[0])).toEqual([[{ opacity: 0 }, { opacity: 1 }], [{ opacity: 0 }, { opacity: 1 }]])
      expect(calls[0]![1].duration).toBe(200)
      calls.length = 0
      mountIt({ notes: f.notes, reduced: true }, { 'transition-group': false })
      await flush()
      expect(calls).toEqual([])
    } finally { proto.animate = before }
  })

  it('without a screen the button says so: dimmed with the handoff, else in the menu', async () => {
    const f = fakeNotes()
    f.put()
    const fns = new Set<() => void>()
    const handoff = { on: (_: 'targets', fn: () => void) => { fns.add(fn); return () => { fns.delete(fn) } } }
    const w = mountIt({ notes: f.notes, handoff })
    await flush()
    const send = $('.mn-note__send')
    expect(send.getAttribute('aria-disabled')).toBe('true')
    expect(send.textContent).toContain('Aucun autre écran')
    await click('.mn-note__send')
    expect(document.querySelector('.mn-note__menu')).toBeNull()
    f.setTargets([T('a', 'Salon')])
    fns.forEach((fn) => fn())
    await flush()
    expect($('.mn-note__send').getAttribute('aria-disabled')).toBe('false')
    await w.setProps({ handoff: null })
    f.setTargets([])
    await flush()
    await click('.mn-note__send')
    expect($('.mn-note__empty').textContent).toBe('Aucun autre écran')
  })

  it('replies to the sender, and says when that screen is gone', async () => {
    const f = fakeNotes({ targets: [] })
    f.put()
    f.put({ from: { id: 'p', name: 'Salon' } })
    mountIt({ notes: f.notes })
    await flush()
    const replies = [...document.querySelectorAll<HTMLElement>('.mn-note__reply')]
    expect(replies.map((b) => b.closest('[inert]') !== null)).toEqual([true, false])
    replies[1]!.click()
    await flush()
    expect([...document.querySelectorAll('.mn-note__notice')][1]!.textContent).toContain('Cet écran n’est plus là')
    f.setTargets([T('p', 'Salon')])
    replies[1]!.click()
    await flush()
    expect(f.called('send')).toEqual([['send', 'n2', 'p', 'move']])
  })

  it('closes a note', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes })
    await flush()
    await click('.mn-note__close')
    expect(f.called('close')).toEqual([['close', 'n1']])
    expect(document.querySelector('.mn-note')).toBeNull()
  })

  it('add() makes a note and focuses its text; events are relayed; listeners leave with it', async () => {
    const f = fakeNotes()
    const w = mountIt({ notes: f.notes })
    const note = (w.vm as any).add({ text: 'hello' })
    await flush()
    expect(note.text).toBe('hello')
    expect(document.activeElement).toBe($('textarea'))
    f.receive({ text: 'from there' })
    await flush()
    expect(w.emitted('received')).toHaveLength(1)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })

  it('the last one touched is in front, a new one too, and a replaced one gets a ring for a moment', async () => {
    vi.useFakeTimers()
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes })
    f.put()
    await flush()
    const z = () => slots().map((s) => Number(s.style.zIndex))
    expect(z()[1]!).toBeGreaterThan(z()[0]!)
    fire(slots()[0]!, 'pointerdown')
    await flush()
    expect(z()[0]!).toBeGreaterThan(z()[1]!)
    f.receive({ id: 'n2', text: 'answer' })
    await flush()
    expect(slots()[1]!.hasAttribute('data-halo')).toBe(true)
    expect(z()[1]!).toBeGreaterThan(z()[0]!)
    vi.advanceTimersByTime(1500)
    await flush()
    expect(slots()[1]!.hasAttribute('data-halo')).toBe(false)
  })

  it('slides in from the edge it came through, fades otherwise without the effects, and only fades under reduced motion', async () => {
    const frames: Keyframe[][] = []
    const proto = HTMLElement.prototype as unknown as { animate?: unknown }
    const before = proto.animate
    proto.animate = function (f: Keyframe[]) {
      frames.push(f)
      const anim = { onfinish: null as null | (() => void), oncancel: null }
      queueMicrotask(() => anim.onfinish?.())
      return anim
    }
    try {
      const f = fakeNotes()
      const w = mountIt({ notes: f.notes, fx: false }, { 'transition-group': false, transition: false })
      f.receive({}, { edge: 'left', pos: 0.5 })
      await flush()
      expect(String(frames.at(-1)![0]!.translate)).toMatch(/px 0px$/)
      f.receive({})
      await flush()
      expect(frames.at(-1)![0]).toEqual({ scale: 0.92, opacity: 0 })
      await click('.mn-note__close')
      expect(frames.at(-1)![1]).toEqual({ scale: 0.94, opacity: 0 })
      await w.setProps({ reduced: true })
      f.receive({}, { edge: 'right', pos: 0.5 })
      await flush()
      expect(frames.at(-1)).toEqual([{ opacity: 0 }, { opacity: 1 }])
      await click('.mn-note__close')
      expect(frames.at(-1)).toEqual([{ opacity: 1 }, { opacity: 0 }])
    } finally { proto.animate = before }
  })

  it('takes texts by prop, in English too', async () => {
    const f = fakeNotes()
    f.put()
    mountIt({ notes: f.notes, texts: { ...MNOTES_TEXTS_EN, draw: 'Doodle' } })
    await flush()
    expect($('.mn-note__close').getAttribute('aria-label')).toBe('Close note')
    expect($('.mn-note__draw').getAttribute('aria-label')).toBe('Doodle')
  })
})

describe('MNotes towards a screen edge', () => {
  beforeEach(() => vi.useFakeTimers())
  const drag = (to: [number, number]) => {
    fire($('.mn-note__bar'), 'pointerdown', 450, 330)
    fire(window, 'pointermove', ...to)
  }
  async function setUp() {
    const f = fakeNotes()
    f.put()
    const s = fakeSpatial()
    mountIt({ notes: f.notes, spatial: s.spatial })
    await flush()
    layOut()
    // Vue skips a second listener of an event as old as it: the fake clock has to move on from the mount
    vi.advanceTimersByTime(10)
    return { f, s }
  }

  it('aims the note, drags it spatially and names it until the transfer ends', async () => {
    const { f, s } = await setUp()
    drag([900, 340])
    expect(f.called('aim')).toEqual([['aim', 'n1']])
    expect(s.calls[0]).toEqual(['start', { x: 900, y: 340 }, { view: f.notes.view, mode: 'move' }])
    expect(document.documentElement.hasAttribute('data-mnote-drag')).toBe(true)
    fire(window, 'pointermove', 990, 340)
    s.aim('right')
    fire(window, 'pointerup', 995, 340)
    expect(s.calls.at(-1)).toEqual(['end', { x: 995, y: 340 }])
    expect(f.aimed).toBe('n1')                                // the note is still named while it is sent
    expect($('.mn-note').dataset.leave).toBe('right')
    s.settle({ ok: true, id: 't', mode: 'move' })
    await flush()
    expect(f.aimed).toBeNull()
    vi.advanceTimersByTime(700)
    expect(document.documentElement.hasAttribute('data-mnote-drag')).toBe(false)
  })

  it('stays where released when the release goes nowhere or fails, and says why', async () => {
    const { f, s } = await setUp()
    drag([900, 340])
    s.aim('right', 'Salon')
    fire(window, 'pointerup', 995, 340)
    s.settle({ ok: false, id: 't', reason: 'timeout' })
    await flush()
    expect($('.mn-note').dataset.leave).toBeUndefined()
    expect($('.mn-note__notice').textContent).toContain('Salon')
    expect(f.called('move')).toHaveLength(1)
    expect(f.aimed).toBeNull()
  })

  it('is cancelled by Escape and by a cancelled pointer', async () => {
    const { f, s } = await setUp()
    drag([900, 340])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(s.calls.at(-1)).toEqual(['cancel'])
    expect(f.aimed).toBeNull()
    layOut()
    drag([900, 340])
    fire(window, 'pointercancel', 900, 340)
    expect(s.calls.filter((c) => c[0] === 'cancel')).toHaveLength(2)
    expect(f.called('move')).toEqual([])
  })
})
