import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { FX_IDS, createFxDeck, fxIds, hasFx, playFx, prepareFx, stopFx, type FxId } from '../src/fx'
import { MNotes } from '../src/notes'
import { fakeNotes } from './notes-fake'

/** happy-dom has no 2D canvas: one that takes every call and draws nothing. */
const blankCanvas = () => {
  const ctx: Record<string, unknown> = new Proxy({}, { get: (t: Record<string, unknown>, k: string) => t[k] ?? (() => {}), set: (t: Record<string, unknown>, k: string, v) => { t[k] = v; return true } })
  return vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
}

let host: HTMLElement
let el: HTMLElement
beforeEach(() => {
  host = document.createElement('div')
  host.style.position = 'relative'
  el = document.createElement('div')
  el.style.cssText = 'position:absolute;left:10px;top:10px;width:100px;height:100px'
  el.textContent = 'note'
  host.append(el)
  document.body.append(host)
})
afterEach(() => { host.remove(); vi.restoreAllMocks() })

const frames = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r(null))) }

describe('mastok/fx', () => {
  it('knows which effects go in, which go out', () => {
    expect(FX_IDS).toHaveLength(24)
    expect(fxIds('out')).toEqual([...FX_IDS])
    expect(fxIds('in')).toHaveLength(17)
    expect(hasFx('snap', 'in')).toBe(false)
    expect(hasFx('snap', 'out')).toBe(true)
    expect(hasFx('nope', 'in')).toBe(false)
    expect(hasFx('toString', 'in')).toBe(false)
  })

  it('a deck deals every effect once before any comes back, and never the same one twice in a row', () => {
    const deck = createFxDeck()
    for (const dir of ['in', 'out'] as const) {
      const all = fxIds(dir)
      const first = Array.from({ length: all.length }, () => deck.draw(dir))
      expect([...first].sort()).toEqual([...all].sort())
      let last = first.at(-1)
      for (let i = 0; i < 200; i++) {
        const id = deck.draw(dir)
        expect(id).not.toBe(last)
        last = id
      }
    }
  })

  it('a deck of chosen effects only deals those, and skips the ones that lack the direction', () => {
    const deck = createFxDeck(['pin', 'snap'])
    expect(Array.from({ length: 4 }, () => deck.draw('in'))).toEqual(['pin', 'pin', 'pin', 'pin'])
    expect(new Set(Array.from({ length: 4 }, () => deck.draw('out')))).toEqual(new Set(['pin', 'snap']))
    expect(createFxDeck(['snap']).draw('in')).toBe('plain')
  })

  it('every effect draws its instants and leaves no trace', () => {
    blankCanvas()
    for (const dir of ['in', 'out'] as const) {
      for (const id of fxIds(dir)) {
        const fx = prepareFx(el, dir, { id, reduced: false })
        expect(fx.id).toBe(id)
        for (const p of [0, 0.1, 0.33, 0.5, 0.77, 0.95, 1]) fx.frame(p)
        fx.end()
        expect(host.children, `${dir} ${id}`).toHaveLength(1)
        expect(document.querySelectorAll('svg, [data-mfx]'), `${dir} ${id}`).toHaveLength(0)
        expect(el.style.cssText.replace(/\s/g, ''), `${dir} ${id}`).toBe('position:absolute;left:10px;top:10px;width:100px;height:100px;')
      }
    }
  })

  it('plays to the end: hidden after a way out, shown again by a way in', async () => {
    const out = await playFx(el, 'out', { id: 'pin', speed: 1e6, reduced: false })
    expect(out).toEqual({ id: 'pin', finished: true })
    expect(el.style.visibility).toBe('hidden')
    expect(host.children).toHaveLength(1)
    const back = await playFx(el, 'in', { id: 'fold', speed: 1e6, reduced: false })
    expect(back).toEqual({ id: 'fold', finished: true })
    expect(el.style.visibility).toBe('')
  })

  it('an effect that lacks the direction is replaced by one of the deck; reduced motion plays the plain one', async () => {
    const got = await playFx(el, 'in', { id: 'snap', deck: createFxDeck(['roll']), speed: 1e6, reduced: false })
    expect(got.id).toBe('roll')
    expect((await playFx(el, 'out', { id: 'plane', speed: 1e6, reduced: true })).id).toBe('plain')
  })

  it('is cut short by stopFx and by another effect on the same element', async () => {
    const first = playFx(el, 'out', { id: 'confetti', reduced: false })
    expect(host.children.length).toBeGreaterThan(1)
    stopFx(el)
    expect(await first).toEqual({ id: 'confetti', finished: false })
    expect(host.children).toHaveLength(1)
    expect(el.style.visibility).toBe('')
    const second = playFx(el, 'out', { id: 'blinds', reduced: false })
    const third = playFx(el, 'in', { id: 'plain', speed: 1e6, reduced: false })
    expect((await second).finished).toBe(false)
    expect((await third).finished).toBe(true)
  })

  it('falls back to the plain effect where one cannot be set up (no canvas)', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fx = prepareFx(el, 'out', { id: 'snap', reduced: false })
    expect(fx.id).toBe('plain')
    expect(quiet).toHaveBeenCalled()
    fx.end()
    expect(host.children).toHaveLength(1)
  })
})

describe('MNotes with mastok/fx', () => {
  const flush = async () => { for (let i = 0; i < 3; i++) { await Promise.resolve(); await nextTick() } }

  it('a note made here comes in with an effect of the list, and goes out with one before it is removed', async () => {
    const f = fakeNotes()
    const only: FxId[] = ['pin']
    const w = mount(MNotes, { props: { notes: f.notes, fx: only, reduced: false } as never, attachTo: document.body, global: { stubs: { 'transition-group': false, transition: false } } })
    try {
      f.receive({})
      await flush()
      const slot = () => document.querySelector<HTMLElement>('.mn-notes__slot')
      // the pushpin is laid over the note while it swings
      expect(document.querySelector('.mn-notes [data-mfx]')).not.toBeNull()
      expect(slot()!.style.transform).toContain('rotate(')
      stopFx(slot()!)
      await flush()
      expect(document.querySelector('.mn-notes [data-mfx]')).toBeNull()
      expect(slot()!.style.transform).toBe('')
      document.querySelector<HTMLElement>('.mn-note__close')!.click()
      await flush()
      // still there while it goes out
      expect(slot()).not.toBeNull()
      expect(document.querySelector('.mn-notes [data-mfx]')).not.toBeNull()
      stopFx(slot()!)
      await flush()
      expect(slot()).toBeNull()
      expect(document.querySelector('.mn-notes [data-mfx]')).toBeNull()
    } finally { w.unmount() }
  })

  it('add() gives the focus to the new note once its effect is over', async () => {
    const f = fakeNotes()
    const w = mount(MNotes, { props: { notes: f.notes, fx: ['fold'], reduced: false } as never, attachTo: document.body, global: { stubs: { 'transition-group': false, transition: false } } })
    try {
      const note = (w.vm as unknown as { add: () => { id: string } | null }).add()
      await flush()
      const slot = document.querySelector<HTMLElement>('.mn-notes__slot')!
      expect(slot.dataset.id).toBe(note!.id)
      // hidden behind its copies while it unfolds
      expect(slot.style.visibility).toBe('hidden')
      stopFx(slot)
      await flush()
      expect(slot.style.visibility).toBe('')
      expect(document.activeElement).toBe(slot.querySelector('textarea'))
    } finally { w.unmount() }
  })
})
