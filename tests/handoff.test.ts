import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { createLayoutCore } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import {
  MHandoff,
  MHandoffHandle,
  MHandoffNotice,
  MHandoffTargets,
  bindLayoutDrag,
  createHandoffDrag,
  provideMHandoffTexts,
  useHandoffDrag,
  useHandoffTargets,
  type DoneEventLike,
  type HandoffDrag,
  type HandoffLike,
  type LayoutLike,
  type TargetLike,
  type TransferEventLike,
  type TransferResultLike,
} from '../src/handoff'
import { MLayoutItem } from '../src/layout'
import * as main from '../src'

const T = (id: string, extra: Partial<TargetLike> = {}): TargetLike => ({ id, name: `Écran ${id}`, kind: 'own', kinds: ['board'], ...extra })

/** A handoff made of plain objects: a list of targets you can change, a `send` you settle by hand, event emitters. */
function fakeHandoff(initial: TargetLike[] = []) {
  let list = initial
  const sets = { targets: new Set<(t: TargetLike[]) => void>(), transfer: new Set<(e: TransferEventLike) => void>(), received: new Set<(e: DoneEventLike) => void>(), sent: new Set<(e: DoneEventLike) => void>() }
  const pending: { target: string; opts: { mode?: string } | undefined; settle: (r: TransferResultLike) => void }[] = []
  const send = vi.fn((target: string, opts?: { mode?: 'move' | 'copy' }) =>
    new Promise<TransferResultLike>((resolve) => pending.push({ target, opts, settle: resolve })),
  )
  const cancel = vi.fn()
  const handoff = {
    targets: () => list,
    send,
    cancel,
    on(type: string, fn: (e: never) => void) {
      const set = (sets as unknown as Record<string, Set<unknown>>)[type]!
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as HandoffLike
  return {
    handoff,
    send,
    cancel,
    pending,
    setTargets(next: TargetLike[]) { list = next; sets.targets.forEach((f) => f(next)) },
    emit: {
      transfer: (e: Partial<TransferEventLike>) => sets.transfer.forEach((f) => f({ id: 't1', role: 'source', mode: 'move', peer: { id: 'a', name: 'Écran a', kind: 'own' }, kind: 'board', phase: 'offering', ...e })),
      sent: (e: Partial<DoneEventLike> = {}) => sets.sent.forEach((f) => f({ id: 't1', mode: 'move', peer: { id: 'a', name: 'Écran a', kind: 'own' }, kind: 'board', ...e })),
      received: (e: Partial<DoneEventLike> = {}) => sets.received.forEach((f) => f({ id: 't1', mode: 'move', peer: { id: 'z', name: 'Tablette', kind: 'own' }, kind: 'board', ...e })),
    },
    listeners: () => sets.targets.size + sets.transfer.size + sets.received.size + sets.sent.size,
  }
}

let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}) => {
  const w = mount(comp, { props, slots, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
/** The wrapper, drawn like an app does: the band and notice, the handle below. */
const draw = (f: ReturnType<typeof fakeHandoff>, props: Record<string, unknown> = {}) => {
  let drag!: HandoffDrag
  const w = mountIt(
    MHandoff,
    { handoff: f.handoff, ...props },
    { default: (p: { drag: HandoffDrag }) => { drag = p.drag; return h(MHandoffHandle) } },
  )
  return { w, drag: () => drag }
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }
const rect = (el: Element, x: number, y: number, w = 100, hgt = 48) => {
  el.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + hgt, width: w, height: hgt, x, y, toJSON() {} }) as DOMRect
}
const ptr = (type: string, x = 0, y = 0, extra: Record<string, unknown> = {}) =>
  new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, ...extra })
const fire = (el: Element | Window, type: string, x = 0, y = 0, extra: Record<string, unknown> = {}) => {
  const e = ptr(type, x, y, extra) as MouseEvent & { pointerId?: number; pointerType?: string }
  e.pointerId = 1
  e.pointerType = 'mouse'
  el.dispatchEvent(e)
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  vi.useRealTimers()
})

/** Opens the band by dragging the handle a little, and gives each chip a box: a row of 100 x 48 px chips from y = 20. */
async function openByDrag(f: ReturnType<typeof fakeHandoff>) {
  const ctx = draw(f)
  const handle = ctx.w.find('.mh-handle')
  fire(handle.element, 'pointerdown', 300, 300)
  fire(handle.element, 'pointermove', 300, 260)
  await nextTick()
  ctx.w.findAll('.mh-chip').forEach((c, i) => rect(c.element, 10 + i * 120, 20))
  return { ...ctx, handle }
}

describe('entry points', () => {
  it('keeps the handoff components out of the main entry, and ships the export', () => {
    expect(Object.keys(main).some((k) => k.startsWith('MHandoff'))).toBe(false)
    expect(readFileSync('src/index.ts', 'utf8')).not.toMatch(/handoff/i)
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(pkg.exports['./handoff']).toEqual({ types: './src/handoff/index.ts', default: './src/handoff/index.ts' })
  })
})

describe('useHandoffTargets', () => {
  it('follows the list and unsubscribes with the scope', () => {
    const f = fakeHandoff([T('a')])
    let seen!: ReturnType<typeof useHandoffTargets>
    const w = mountIt(defineComponent({ setup() { seen = useHandoffTargets(f.handoff); return () => h('i') } }), {})
    expect(seen.targets.value.map((t) => t.id)).toEqual(['a'])
    expect(seen.hasTargets.value).toBe(true)
    f.setTargets([])
    expect(seen.hasTargets.value).toBe(false)
    expect(f.listeners()).toBe(1)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })
})

describe('MHandoffHandle', () => {
  it('is hidden without a target and shown with one', async () => {
    const f = fakeHandoff()
    const { w } = draw(f)
    expect(w.find('.mh-handle').exists()).toBe(false)
    f.setTargets([T('a')])
    await nextTick()
    const handle = w.find('.mh-handle')
    expect(handle.exists()).toBe(true)
    expect(handle.attributes('aria-label')).toBe('Envoyer vers un autre écran')
    expect(handle.attributes('aria-expanded')).toBe('false')
    f.setTargets([])
    await nextTick()
    expect(w.find('.mh-handle').exists()).toBe(false)
  })

  it('works alone with the handoff prop (no wrapper)', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoffHandle, { handoff: f.handoff })
    await w.find('.mh-handle').trigger('click')
    expect(w.find('.mh-handle').attributes('aria-expanded')).toBe('true')
  })

  it('a click toggles the band, aria-expanded follows', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w } = draw(f)
    const handle = w.find('.mh-handle')
    await handle.trigger('click')
    expect(handle.attributes('aria-expanded')).toBe('true')
    expect(w.findAll('.mh-chip')).toHaveLength(2)
    await handle.trigger('click')
    expect(handle.attributes('aria-expanded')).toBe('false')
    await vi.advanceTimersByTimeAsync(400)
    expect(w.find('.mh-band').exists()).toBe(false)
  })

  it('does not open the band for a press that stays inside the tolerance', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 100, 100)
    fire(handle.element, 'pointermove', 103, 102)
    fire(handle.element, 'pointerup', 103, 102)
    expect(drag().active).toBe(false)
  })

  it('drag from the handle to a chip sends a move to that target', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = await openByDrag(f)
    expect(drag().active).toBe(true)
    expect(drag().dragging).toBe(true)
    fire(w.find('.mh-handle').element, 'pointermove', 150, 40)   // over the second chip (x 130..230)
    await nextTick()
    expect(drag().over).toBe('b')
    expect(w.find('[data-target="b"]').attributes('data-state')).toBe('over')
    fire(w.find('.mh-handle').element, 'pointerup', 150, 40)
    await flush()
    expect(f.send).toHaveBeenCalledTimes(1)
    expect(f.send).toHaveBeenCalledWith('b', { mode: 'move' })
    expect(w.find('[data-target="b"]').attributes('data-state')).toBe('sending')
  })

  it('Alt during the drag makes it a copy', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = await openByDrag(f)
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 50, 40, { altKey: true })
    expect(drag().mode).toBe('copy')
    await nextTick()
    expect(w.find('.mh-chip').attributes('aria-label')).toBe('Copier vers Écran a')
    fire(el, 'pointerup', 50, 40, { altKey: true })
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
  })

  it('Alt released before the drop goes back to a move', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = await openByDrag(f)
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 50, 40, { altKey: true })
    fire(el, 'pointerup', 50, 40)
    await flush()
    expect(drag().mode).toBe('move')
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'move' })
  })

  it('the switch makes it a copy', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = await openByDrag(f)
    const opts = w.findAll('.mh-switch__opt')
    expect(opts.map((o) => o.text())).toEqual(['Déplacer', 'Copier'])
    expect(opts[0]!.attributes('aria-pressed')).toBe('true')
    await opts[1]!.trigger('click')
    expect(opts[1]!.attributes('aria-pressed')).toBe('true')
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 50, 40)
    fire(el, 'pointerup', 50, 40)
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
  })

  it('releasing outside any chip sends nothing and closes', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = await openByDrag(f)
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 700, 500)
    expect(drag().over).toBeNull()
    fire(el, 'pointerup', 700, 500)
    await flush()
    expect(f.send).not.toHaveBeenCalled()
    expect(drag().active).toBe(false)
  })

  it('Escape cancels: nothing is sent, and the release that follows sends nothing either', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = await openByDrag(f)
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 50, 40)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(drag().active).toBe(false)
    fire(el, 'pointerup', 50, 40)
    await flush()
    expect(f.send).not.toHaveBeenCalled()
  })

  it('a pointercancel closes without sending', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = await openByDrag(f)
    fire(w.find('.mh-handle').element, 'pointercancel')
    expect(drag().active).toBe(false)
    expect(f.send).not.toHaveBeenCalled()
  })
})

describe('MHandoffTargets', () => {
  it('keeps the end of target names that only differ by it', async () => {
    const f = fakeHandoff([
      T('a', { name: 'Chrome sur Mac Studio · 4F2A' }),
      T('b', { name: 'Chrome sur Mac Studio · 91C7' }),
      T('c', { name: 'Téléphone de Marc' }),
    ])
    const { w } = draw(f)
    await w.find('.mh-handle').trigger('click')
    const chips = w.findAll('.mh-chip')
    expect(chips.map((c) => (c.find('[data-name-tail]').exists() ? c.find('[data-name-tail]').text() : null))).toEqual(['4F2A', '91C7', null])
    expect(chips[0]!.find('.mh-chip__name').text()).toBe('Chrome sur Mac Studio · 4F2A')
    expect(chips[0]!.find('.mh-chip__name').attributes('title')).toBe('Chrome sur Mac Studio · 4F2A')
    expect(chips[0]!.attributes('aria-label')).toBe('Envoyer vers Chrome sur Mac Studio · 4F2A')
  })

  it('draws one chip per target: form icon, name, bridge mark, names for assistive tech', async () => {
    const f = fakeHandoff([T('a', { meta: { form: 'phone' } }), T('b', { kind: 'bridge', meta: { form: 'tv' } }), T('c', { meta: { form: 'nope' } })])
    const { w } = draw(f)
    await w.find('.mh-handle').trigger('click')
    const chips = w.findAll('.mh-chip')
    expect(chips.map((c) => c.find('.mh-chip__name').text())).toEqual(['Écran a', 'Écran b', 'Écran c'])
    expect(chips.map((c) => c.attributes('aria-label'))).toEqual(['Envoyer vers Écran a', 'Envoyer vers Écran b', 'Envoyer vers Écran c'])
    const shape = (i: number) => chips[i]!.find('.mh-chip__form').html()
    expect(shape(0)).toContain('M12 18h.01')                 // smartphone
    expect(shape(1)).toContain('m17 2-5 5-5-5')              // tv
    expect(shape(2)).toContain('y1="21"')                    // monitor: an unknown form is a desktop
    expect(chips[0]!.find('.mh-chip__bridge').exists()).toBe(false)
    expect(chips[1]!.find('.mh-chip__bridge').exists()).toBe(true)
    expect(chips[1]!.text()).toContain('Écran d’un autre compte')
  })

  it('texts can be replaced (the prop and provideMHandoffTexts)', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoffTargets, { handoff: f.handoff, texts: { sendTo: 'Send to {name}' } })
    await nextTick()
    expect(w.find('.mh-chip').exists()).toBe(false)           // closed: nothing
    const App = defineComponent({
      setup() {
        provideMHandoffTexts({ sendTo: 'Send to {name}', modeCopy: 'Copy' })
        return () => h(MHandoff, { handoff: f.handoff }, { default: () => h(MHandoffHandle) })
      },
    })
    const app = mountIt(App, {})
    await app.find('.mh-handle').trigger('click')
    expect(app.find('.mh-chip').attributes('aria-label')).toBe('Send to Écran a')
    expect(app.findAll('.mh-switch__opt')[1]!.text()).toBe('Copy')
  })

  it('a chip click sends (a move), Alt-click copies', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w } = draw(f)
    await w.find('.mh-handle').trigger('click')
    await w.find('[data-target="a"]').trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
    f.pending[0]!.settle({ ok: true, id: 't', mode: 'move' })
    await flush()
    await vi.advanceTimersByTimeAsync(800)
    await w.find('.mh-handle').trigger('click')
    await w.find('[data-target="b"]').trigger('click', { altKey: true })
    expect(f.send).toHaveBeenLastCalledWith('b', { mode: 'copy' })
  })

  it('keyboard: the first chip takes the focus, arrows move, Escape closes and gives the focus back', async () => {
    const f = fakeHandoff([T('a'), T('b'), T('c')])
    const { w, drag } = draw(f)
    const handle = w.find('.mh-handle').element as HTMLElement
    handle.focus()
    await w.find('.mh-handle').trigger('click', { detail: 0 })
    await flush()
    const chips = w.findAll('.mh-chip').map((c) => c.element as HTMLElement)
    expect(document.activeElement).toBe(chips[0])
    await w.findAll('.mh-chip')[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(chips[1])
    chips[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    expect(document.activeElement).toBe(chips[2])
    chips[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(chips[0])            // wraps
    chips[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(document.activeElement).toBe(chips[2])
    // Enter on a button is a click
    await w.find('[data-target="c"]').trigger('click', { detail: 0 })
    expect(f.send).toHaveBeenCalledWith('c', { mode: 'move' })
    f.pending[0]!.settle({ ok: false, id: null, reason: 'refused' })
    await flush()
    chips[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(drag().active).toBe(false)
    expect(document.activeElement).toBe(handle)
  })

  it('chip states: sending, then done and the band closes; failed stays', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const { w, drag } = draw(f)
    await w.find('.mh-handle').trigger('click')
    const state = (id: string) => w.find(`[data-target="${id}"]`).attributes('data-state')
    expect([state('a'), state('b')]).toEqual(['idle', 'idle'])

    await w.find('[data-target="a"]').trigger('click')
    expect(state('a')).toBe('sending')
    expect(drag().sending).toBe('a')
    expect(w.find('[data-target="b"]').attributes('aria-disabled')).toBe('true')
    f.emit.transfer({ phase: 'failed', reason: 'refused', peer: { id: 'a', name: 'Écran a', kind: 'own' } })
    f.pending[0]!.settle({ ok: false, id: 't1', reason: 'refused' })
    await flush()
    expect(state('a')).toBe('failed')
    expect(drag().active).toBe(true)
    expect(drag().last).toMatchObject({ target: 'a', mode: 'move', result: { ok: false, reason: 'refused' } })

    await w.find('[data-target="b"]').trigger('click')
    f.pending[1]!.settle({ ok: true, id: 't2', mode: 'move' })
    await flush()
    expect(state('b')).toBe('done')
    expect(drag().active).toBe(true)
    await vi.advanceTimersByTimeAsync(700)
    expect(drag().active).toBe(false)
    expect(drag().last?.result.ok).toBe(true)
  })

  it('chips follow the transfer events too (a send started elsewhere)', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = draw(f)
    await w.find('.mh-handle').trigger('click')
    f.emit.transfer({ phase: 'offering' })
    await nextTick()
    expect(w.find('[data-target="a"]').attributes('data-state')).toBe('sending')
    f.emit.transfer({ phase: 'cancelled' })
    await nextTick()
    expect(w.find('[data-target="a"]').attributes('data-state')).toBe('idle')
  })

  it('a note on its way leaves the chips and `sending` alone', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await w.find('.mh-handle').trigger('click')
    f.emit.transfer({ kind: 'note', phase: 'offering' })
    await flush()
    expect(w.find('[data-target="a"]').attributes('data-state')).toBe('idle')
    expect(drag().sending).toBeNull()
    f.emit.transfer({ kind: 'note', phase: 'failed', reason: 'failed' })
    await flush()
    expect(w.find('[data-target="a"]').attributes('data-state')).toBe('idle')
  })

  it('a send that throws is a failure, not an unhandled rejection', async () => {
    const f = fakeHandoff([T('a')])
    f.send.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    const drag = createHandoffDrag(f.handoff)
    const r = await drag.send('a')
    expect(r).toMatchObject({ ok: false, reason: 'failed', message: 'boom' })
    expect(drag.states.a).toBe('failed')
    drag.dispose()
  })

  it('placement bottom and no band without targets', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoff, { handoff: f.handoff, placement: 'bottom' }, { default: () => h(MHandoffHandle) })
    await w.find('.mh-handle').trigger('click')
    expect(w.find('.mh-band').classes()).toContain('mh-band--bottom')
    f.setTargets([])
    await nextTick()
    expect(w.find('.mh-band').exists()).toBe(false)
  })
})

describe('MHandoffNotice', () => {
  const draw1 = (f: ReturnType<typeof fakeHandoff>, props: Record<string, unknown> = {}) =>
    mountIt(MHandoffNotice, { handoff: f.handoff, ...props })
  const line = (w: VueWrapper<any>) => w.find('.mh-notice').exists() ? w.find('.mh-notice').text() : null

  it('says what was sent (a move, a copy) and what was received', async () => {
    const f = fakeHandoff()
    const w = draw1(f)
    expect(w.attributes('role')).toBe('status')
    expect(line(w)).toBeNull()
    f.emit.sent()
    await nextTick()
    expect(line(w)).toBe('Envoyé vers Écran a')
    f.emit.sent({ mode: 'copy' })
    await nextTick()
    expect(line(w)).toBe('Copié vers Écran a')
    f.emit.received()
    await nextTick()
    expect(line(w)).toBe('Reçu de Tablette')
  })

  it('says nothing about a note: it tells itself', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoffNotice, { handoff: f.handoff })
    f.emit.sent({ kind: 'note' })
    f.emit.received({ kind: 'note' })
    f.emit.transfer({ kind: 'note', phase: 'failed', reason: 'failed' })
    await flush()
    expect(w.find('.mh-notice').exists()).toBe(false)
  })

  it('says why a send failed, one line per reason, and nothing for a cancel', async () => {
    const f = fakeHandoff()
    const w = draw1(f)
    const cases: [string, string][] = [
      ['timeout', 'Écran a n’a pas répondu'],
      ['refused', 'Écran a a refusé'],
      ['unsupported-kind', 'Écran a ne peut pas afficher ce contenu'],
      ['no-target', 'Écran a n’est plus disponible'],
      ['failed', 'L’envoi vers Écran a a échoué'],
      ['too-big', 'Ce contenu est trop volumineux pour Écran a'],
      ['busy', 'Un envoi est déjà en cours'],
      ['no-view', 'Rien à envoyer pour le moment'],
    ]
    for (const [reason, text] of cases) {
      f.emit.transfer({ phase: 'failed', reason: reason as never })
      await nextTick()
      expect(line(w), reason).toBe(text)
      expect(w.find('.mh-notice').attributes('data-kind')).toBe('error')
    }
    await vi.advanceTimersByTimeAsync(5000)
    expect(line(w)).toBeNull()
    f.emit.transfer({ phase: 'failed', reason: 'cancelled' })
    f.emit.transfer({ phase: 'cancelled' })
    f.emit.transfer({ phase: 'failed', reason: 'refused', role: 'target' })   // the other screen's own failure
    await nextTick()
    expect(line(w)).toBeNull()
  })

  it('explain replaces the text of a failure, and falls back when it gives nothing', async () => {
    const f = fakeHandoff()
    const explain = vi.fn((e: TransferEventLike) => (e.reason === 'failed' ? e.message : null))
    const w = draw1(f, { explain })
    f.emit.transfer({ phase: 'failed', reason: 'failed', message: 'Plus de 5 Mo : {name}' })
    await nextTick()
    expect(line(w)).toBe('Plus de 5 Mo : {name}')   // as is: no {name} filling
    expect(w.find('.mh-notice').attributes('data-kind')).toBe('error')
    expect(explain).toHaveBeenCalledWith(expect.objectContaining({ reason: 'failed', message: 'Plus de 5 Mo : {name}' }))
    f.emit.transfer({ phase: 'failed', reason: 'failed' })   // no message: null
    await nextTick()
    expect(line(w)).toBe('L’envoi vers Écran a a échoué')
    f.emit.transfer({ phase: 'failed', reason: 'refused', message: 'x' })   // explain gives null for another reason
    await nextTick()
    expect(line(w)).toBe('Écran a a refusé')
    for (const v of [undefined, '']) {
      w.unmount(); wrappers = []
      const w2 = draw1(f, { explain: () => v })
      f.emit.transfer({ phase: 'failed', reason: 'timeout' })
      await nextTick()
      expect(line(w2)).toBe('Écran a n’a pas répondu')
    }
  })

  it('does not call explain for a cancel, a target-side event or a success; no prop changes nothing', async () => {
    const f = fakeHandoff()
    const explain = vi.fn(() => 'raison')
    const w = draw1(f, { explain })
    f.emit.transfer({ phase: 'failed', reason: 'cancelled' })
    f.emit.transfer({ phase: 'cancelled' })
    f.emit.transfer({ phase: 'failed', reason: 'refused', role: 'target' })
    f.emit.transfer({ phase: 'done' })
    f.emit.transfer({ phase: 'failed' })   // no reason
    f.emit.sent()
    f.emit.received()
    await nextTick()
    expect(explain).not.toHaveBeenCalled()
    expect(line(w)).toBe('Reçu de Tablette')
    f.emit.transfer({ phase: 'failed', reason: 'busy', message: 'ignored' })
    await nextTick()
    expect(line(w)).toBe('raison')
    expect(explain).toHaveBeenCalledTimes(1)
    const plain = draw1(f)
    f.emit.transfer({ phase: 'failed', reason: 'failed', message: 'ignored' })
    await nextTick()
    expect(line(plain)).toBe('L’envoi vers Écran a a échoué')
  })

  it('hides after the delay (a prop), a newer line restarts it, 0 keeps it', async () => {
    const f = fakeHandoff()
    const w = draw1(f, { duration: 1000 })
    f.emit.sent()
    await nextTick()
    await vi.advanceTimersByTimeAsync(800)
    f.emit.received()
    await nextTick()
    await vi.advanceTimersByTimeAsync(800)
    expect(line(w)).toBe('Reçu de Tablette')
    await vi.advanceTimersByTimeAsync(300)
    expect(line(w)).toBeNull()

    const keep = draw1(f, { duration: 0 })
    f.emit.sent()
    await nextTick()
    await vi.advanceTimersByTimeAsync(60000)
    expect(line(keep)).toBe('Envoyé vers Écran a')
  })

  it('unsubscribes at unmount', () => {
    const f = fakeHandoff()
    const w = draw1(f)
    expect(f.listeners()).toBe(3)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })
})

describe('MHandoff', () => {
  it('forwards explain to its notice', async () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(MHandoff, { handoff: f.handoff, explain: (e: TransferEventLike) => e.message })
    f.emit.transfer({ phase: 'failed', reason: 'failed', message: 'Trop lourd pour l’app' })
    await nextTick()
    expect(w.find('.mh-notice').text()).toBe('Trop lourd pour l’app')
  })

  it('leaves no listener on the handoff once unmounted, and no window listener', async () => {
    const f = fakeHandoff([T('a')])
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    const { w } = draw(f)
    await w.find('.mh-handle').trigger('click')
    expect(add.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(1)
    expect(f.listeners()).toBeGreaterThan(0)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
    expect(remove.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(1)
    add.mockRestore()
    remove.mockRestore()
  })

  it('a handle placed below shares the wrapper controller', async () => {
    const f = fakeHandoff([T('a')])
    const { w, drag } = draw(f)
    await w.find('.mh-handle').trigger('click')
    expect(drag().active).toBe(true)
    expect(w.find('.mh-band').exists()).toBe(true)
  })
})

describe('controller', () => {
  it('start / move / end by hand (the input a hand tracker would feed), with a custom hit test', async () => {
    const f = fakeHandoff([T('a')])
    const hit = vi.fn((p: { x: number; y: number }) => (p.x > 100 ? 'a' : null))
    const drag = createHandoffDrag(f.handoff, { hit, closeDelay: 0 })
    drag.start({ x: 0, y: 0 })
    expect(drag.over).toBeNull()
    drag.move({ x: 150, y: 5 }, { alt: true })
    expect(drag.over).toBe('a')
    expect(drag.point).toEqual({ x: 150, y: 5 })
    const done = drag.end()
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'copy' })
    expect(await done).toMatchObject({ ok: true })
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
    expect(drag.active).toBe(false)
    drag.dispose()
    expect(f.listeners()).toBe(0)
  })

  it('cancel while sending cancels the transfer; a second send waits for the first', async () => {
    const f = fakeHandoff([T('a'), T('b')])
    const drag = createHandoffDrag(f.handoff)
    drag.toggle()
    void drag.send('a')
    expect(await drag.send('b')).toBeNull()
    drag.cancel()
    expect(f.cancel).toHaveBeenCalled()
    expect(drag.active).toBe(false)
    drag.dispose()
  })

  it('useHandoffDrag disposes with the scope', () => {
    const f = fakeHandoff([T('a')])
    const w = mountIt(defineComponent({ setup() { useHandoffDrag(f.handoff); return () => h('i') } }), {})
    expect(f.listeners()).toBe(1)
    w.unmount()
    wrappers = []
    expect(f.listeners()).toBe(0)
  })
})

describe('bindLayoutDrag', () => {
  /** A stub layout: `on(trigger, handler)`; `fire` plays a stream. */
  function stubLayout() {
    const handlers = new Map<string, Set<(e: any) => boolean | void>>()
    const layout: LayoutLike = {
      on(trigger, fn) {
        const set = handlers.get(trigger) ?? new Set()
        handlers.set(trigger, set)
        set.add(fn)
        return () => { set.delete(fn) }
      },
    }
    return { layout, fire: (trigger: string, e: Record<string, unknown>) => [...(handlers.get(trigger) ?? [])].map((fn) => fn({ item: trigger.split(':')[0], ...e })), size: () => [...handlers.values()].reduce((n, s) => n + s.size, 0) }
  }

  it('wires the phases to the controller, and returns the unsubscribe', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.x === 50 ? 'a' : null), closeDelay: 0 })
    const s = stubLayout()
    const off = bindLayoutDrag(s.layout, 'send', drag)
    expect(s.fire('send:drag', { phase: 'start', at: { x: 10, y: 10 }, dx: 0, dy: 0, id: 7 })).toEqual([true])
    expect(drag.active).toBe(true)
    s.fire('send:drag', { phase: 'move', at: { x: 50, y: 10 }, id: 7, mods: { alt: true } })
    expect(drag.over).toBe('a')
    expect(drag.mode).toBe('copy')
    s.fire('send:drag', { phase: 'end', at: { x: 50, y: 10 }, id: 7, cancelled: false, mods: { alt: true } })
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
    f.pending[0]!.settle({ ok: true, id: 'x', mode: 'copy' })
    await flush()

    // a cancelled end closes and sends nothing
    s.fire('send:drag', { phase: 'start', at: { x: 10, y: 10 }, id: 8 })
    s.fire('send:drag', { phase: 'end', cancelled: true, id: 8 })
    expect(drag.active).toBe(false)
    expect(f.send).toHaveBeenCalledTimes(1)

    // another pointer's stream is ignored
    s.fire('send:drag', { phase: 'start', at: { x: 10, y: 10 }, id: 9 })
    s.fire('send:drag', { phase: 'end', at: { x: 50, y: 10 }, id: 1 })
    expect(drag.active).toBe(true)
    expect(f.send).toHaveBeenCalledTimes(1)

    off()
    expect(s.size()).toBe(0)
    drag.dispose()
  })

  it('fits the real layout of gesture-os by type', () => {
    // compile-time: the layout of gesture-os is a LayoutLike
    const check = (l: ReturnType<typeof createLayoutCore>): LayoutLike => l
    expect(typeof check).toBe('function')
  })

  const spec = {
    version: 1,
    narrow: 600,
    zones: { bottom: { kind: 'dock', items: ['send'] } },
    items: { send: { type: 'action', icon: 'send', label: 'Envoyer', drag: true } },
  }
  const core = (() => { try { return createLayoutCore(spec as never) } catch { return null } })()
  const newLibrary = core !== null && core.view().zones.some((z) => z.entries.some((e) => e.type === 'item' && (e.item as { drag?: boolean }).drag === true))
  // Needs the gesture-os release that brings `drag` to the layout (not in 0.5.3): skipped there.
  it.skipIf(!newLibrary)('with the real layout core of the new gesture-os: a drag stream reaches the controller', async () => {
    const f = fakeHandoff([T('a')])
    const drag = createHandoffDrag(f.handoff, { hit: (p) => (p.x === 50 ? 'a' : null), closeDelay: 0 })
    const off = bindLayoutDrag(core as never, 'send', drag)
    const emit = (core as unknown as { emit(i: string, g: string, input: object): boolean }).emit.bind(core)
    expect(emit('send', 'drag', { phase: 'start', at: { x: 10, y: 10 }, id: 1 })).toBe(true)
    expect(drag.active).toBe(true)
    emit('send', 'drag', { phase: 'move', at: { x: 50, y: 10 }, dx: 40, dy: 0, id: 1 })
    expect(drag.over).toBe('a')
    emit('send', 'drag', { phase: 'end', at: { x: 50, y: 10 }, id: 1, mods: { alt: true } })
    await flush()
    expect(f.send).toHaveBeenCalledWith('a', { mode: 'copy' })
    off()
    drag.dispose()
    core?.destroy()
  })
})

describe('MLayoutItem: a drag handle', () => {
  const view = (extra: Record<string, unknown> = {}) => ({
    id: 'send', type: 'action', label: 'Envoyer', icon: 'send', enabled: true, active: false, armed: false, focused: false, modified: false,
    badge: null, badgeColor: null, color: null, tint: null, compact: false, expands: false, key: null, title: null, ariaLabel: null, ...extra,
  })
  const make = (item: object, withItem = false) => {
    const emit = vi.fn(() => true)
    const layout: Record<string, unknown> = { emit }
    if (withItem) layout.item = () => () => {}
    const w = mount(MLayoutItem as any, { props: { item, zone: 'bottom' }, global: { provide: { [layoutKey as symbol]: layout } }, attachTo: document.body }) as VueWrapper<any>
    wrappers.push(w)
    return { w, emit, el: w.find('button').element }
  }
  const calls = (emit: ReturnType<typeof vi.fn>) => (emit.mock.calls as unknown as [string, string, any][]).filter((c) => c[1] === 'drag').map((c) => c[2])

  it('a press that moves past the tolerance emits start, move, end with the shapes of gesture-os', () => {
    const { w, emit, el } = make(view({ drag: true }))
    expect(w.find('button').classes()).toContain('ml-item--drag')
    fire(el, 'pointerdown', 100, 100)
    fire(el, 'pointermove', 103, 101)                // inside 5 px
    expect(calls(emit)).toHaveLength(0)
    fire(el, 'pointermove', 110, 100, { altKey: true })
    fire(el, 'pointermove', 140, 120)
    fire(el, 'pointerup', 140, 120)
    const c = calls(emit)
    expect(c.map((x) => x.phase)).toEqual(['start', 'move', 'end'])
    expect(c[0]).toMatchObject({ at: { x: 110, y: 100 }, dx: 10, dy: 0, id: 1, zone: 'bottom', source: 'mouse', mods: { alt: true } })
    expect(c[1]).toMatchObject({ at: { x: 140, y: 120 }, dx: 40, dy: 20, mods: { alt: false } })
    expect(c[2]).toMatchObject({ phase: 'end', cancelled: false, at: { x: 140, y: 120 } })
  })

  it('the touch tolerance is larger', () => {
    const { emit, el } = make(view({ drag: true }))
    const touch = (type: string, x: number) => { const e = ptr(type, x, 0) as any; e.pointerId = 3; e.pointerType = 'touch'; el.dispatchEvent(e) }
    touch('pointerdown', 0)
    touch('pointermove', 11)
    expect(calls(emit)).toHaveLength(0)
    touch('pointermove', 13)
    expect(calls(emit)[0]).toMatchObject({ phase: 'start', source: 'touch', id: 3 })
  })

  it('Escape and pointercancel end it as cancelled; the release after an Escape ends nothing', () => {
    const { emit, el } = make(view({ drag: true }))
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointermove', 30, 0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    fire(el, 'pointerup', 30, 0)
    expect(calls(emit).map((x) => [x.phase, x.cancelled])).toEqual([['start', undefined], ['end', true]])
    emit.mockClear()
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointermove', 30, 0)
    fire(el, 'pointercancel', 30, 0)
    expect(calls(emit).map((x) => [x.phase, x.cancelled])).toEqual([['start', undefined], ['end', true]])
  })

  it('a press without movement taps; a drag taps nothing', () => {
    const { w, emit, el } = make(view({ drag: true }))
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointerup', 0, 0)
    el.dispatchEvent(Object.assign(new MouseEvent('click', { bubbles: true, detail: 1 })))
    expect(emit).toHaveBeenCalledWith('send', 'tap', expect.objectContaining({ source: 'mouse', zone: 'bottom' }))
    emit.mockClear()
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointermove', 40, 0)
    fire(el, 'pointerup', 40, 0)
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(emit.mock.calls.some((c: any[]) => c[1] === 'tap')).toBe(false)
    expect(w.exists()).toBe(true)
  })

  it('a drag nobody takes sends no move and no end, and is no tap', () => {
    const { emit, el } = make(view({ drag: true }))
    emit.mockReturnValue(false as never)
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointermove', 40, 0)
    fire(el, 'pointermove', 60, 0)
    fire(el, 'pointerup', 60, 0)
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(emit.mock.calls.map((c: any[]) => c[1])).toEqual(['drag'])
  })

  it('the keyboard still taps', () => {
    const { emit, el } = make(view({ drag: true }))
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    expect(emit).toHaveBeenCalledWith('send', 'tap', { source: 'key', zone: 'bottom' })
  })

  it('nothing changes for an item without drag, or when gesture-os\'s own DOM layout reads the press', () => {
    for (const [item, dom] of [[view(), false], [view({ drag: false }), false], [view({ drag: true }), true]] as const) {
      const { emit, el, w } = make(item, dom)
      expect(w.find('button').classes().includes('ml-item--drag')).toBe((item as { drag?: boolean }).drag === true)
      fire(el, 'pointerdown', 0, 0)
      fire(el, 'pointermove', 40, 0)
      fire(el, 'pointerup', 40, 0)
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(emit).not.toHaveBeenCalled()
    }
  })

  it('a handle that unmounts mid-drag ends the stream as cancelled', () => {
    const { w, emit, el } = make(view({ drag: true }))
    fire(el, 'pointerdown', 0, 0)
    fire(el, 'pointermove', 40, 0)
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(calls(emit).map((x) => x.phase)).toEqual(['start', 'end'])
    expect(calls(emit)[1]!.cancelled).toBe(true)
  })
})

describe('a handoff that comes and goes (the source can change)', () => {
  const live = (f: ReturnType<typeof fakeHandoff>) => f.listeners()

  it('useHandoffDrag follows a ref: null, then an object, then another, then null; one identity, no listener left behind', () => {
    const a = fakeHandoff([T('a')]), b = fakeHandoff([T('b')])
    const src = shallowRef<HandoffLike | null>(null)
    let drag!: HandoffDrag
    const w = mountIt(defineComponent({ setup() { drag = useHandoffDrag(src); return () => h('i') } }), {})
    const same = drag
    expect(drag.handoff).toBeNull()
    drag.start({ x: 1, y: 1 })                           // nothing to send to: harmless
    expect(drag.active).toBe(false)
    drag.toggle()
    expect(drag.active).toBe(false)
    drag.cancel()

    src.value = a.handoff
    expect(drag.handoff).toBe(a.handoff)
    expect(drag).toBe(same)
    expect(live(a)).toBe(1)

    src.value = b.handoff
    expect(drag.handoff).toBe(b.handoff)
    expect(live(a)).toBe(0)                              // nothing left on the old object
    expect(live(b)).toBe(1)

    src.value = null
    expect(drag.handoff).toBeNull()
    expect(live(b)).toBe(0)
    src.value = a.handoff
    expect(live(a)).toBe(1)
    w.unmount()
    wrappers = []
    expect(live(a)).toBe(0)
    expect(drag).toBe(same)
  })

  it('a getter works too, and the controller sends to the handoff it follows now', async () => {
    const a = fakeHandoff([T('a')]), b = fakeHandoff([T('a')])
    const src = shallowRef<HandoffLike | undefined>(a.handoff)
    let drag!: HandoffDrag
    mountIt(defineComponent({ setup() { drag = useHandoffDrag(() => src.value, { hit: () => 'a', closeDelay: 0 }); return () => h('i') } }), {})
    src.value = b.handoff
    drag.start({ x: 0, y: 0 })
    void drag.end({ x: 0, y: 0 })
    expect(a.send).not.toHaveBeenCalled()
    expect(b.send).toHaveBeenCalledWith('a', { mode: 'move' })
  })

  it('a drag in progress is cancelled when the source changes or goes away: nothing is sent, back to idle', async () => {
    for (const next of ['other', null] as const) {
      const a = fakeHandoff([T('a')]), b = fakeHandoff([T('a')])
      const src = shallowRef<HandoffLike | null>(a.handoff)
      let drag!: HandoffDrag
      const w = mountIt(defineComponent({ setup() { drag = useHandoffDrag(src, { hit: () => 'a' }); return () => h('i') } }), {})
      drag.start({ x: 5, y: 5 }, { alt: true })
      expect(drag.active).toBe(true)
      expect(drag.over).toBe('a')
      src.value = next === 'other' ? b.handoff : null
      expect(drag.active).toBe(false)
      expect(drag.dragging).toBe(false)
      expect(drag.over).toBeNull()
      expect(drag.point).toBeNull()
      expect(await drag.end({ x: 5, y: 5 })).toBeNull()
      expect(a.send).not.toHaveBeenCalled()
      expect(b.send).not.toHaveBeenCalled()
      w.unmount()
      wrappers = []
    }
  })

  it('a send on its way is cancelled on the old handoff, and its late answer does not touch the new state', async () => {
    const a = fakeHandoff([T('a')]), b = fakeHandoff([T('a')])
    const src = shallowRef<HandoffLike | null>(a.handoff)
    let drag!: HandoffDrag
    mountIt(defineComponent({ setup() { drag = useHandoffDrag(src); return () => h('i') } }), {})
    drag.toggle()
    const late = drag.send('a')
    expect(drag.sending).toBe('a')
    src.value = b.handoff
    expect(a.cancel).toHaveBeenCalledTimes(1)
    expect(drag.sending).toBeNull()
    expect(drag.active).toBe(false)
    a.pending[0]!.settle({ ok: true, id: 'x', mode: 'move' })
    await late
    expect(drag.last).toBeNull()
    expect(drag.states).toEqual({})
    expect(b.send).not.toHaveBeenCalled()
    // the new handoff is usable at once
    void drag.send('a')
    expect(b.send).toHaveBeenCalledTimes(1)
  })

  it('the plain createHandoffDrag(object) is unchanged: it needs no Vue scope; setHandoff swaps by hand', () => {
    const a = fakeHandoff([T('a')]), b = fakeHandoff([T('a')])
    const drag = createHandoffDrag(a.handoff)
    expect(drag.handoff).toBe(a.handoff)
    expect(live(a)).toBe(1)
    drag.setHandoff(b.handoff)
    expect(live(a)).toBe(0)
    expect(live(b)).toBe(1)
    drag.setHandoff(undefined)
    expect(drag.handoff).toBeNull()
    expect(createHandoffDrag(null).handoff).toBeNull()
    drag.dispose()
    drag.setHandoff(a.handoff)                           // disposed: ignored
    expect(live(a)).toBe(0)
  })

  it('MHandoff with no handoff renders its slot only; then the handoff comes and everything works, with no remount', async () => {
    const f = fakeHandoff([T('a')])
    let drag!: HandoffDrag
    const w = mountIt(MHandoff, { handoff: null }, { default: (p: { drag: HandoffDrag }) => { drag = p.drag; return [h('b', { class: 'slot' }), h(MHandoffHandle)] } })
    const first = drag
    expect(w.find('.slot').exists()).toBe(true)
    expect(w.find('.mh-handle').exists()).toBe(false)
    expect(w.find('.mh-band').exists()).toBe(false)
    const slotEl = w.find('.slot').element

    await w.setProps({ handoff: f.handoff })
    expect(drag).toBe(first)
    expect(w.find('.slot').element).toBe(slotEl)
    expect(w.find('.mh-handle').exists()).toBe(true)
    await w.find('.mh-handle').trigger('click')
    expect(w.findAll('.mh-chip')).toHaveLength(1)
    f.emit.sent({ mode: 'copy' })
    await nextTick()
    expect(w.find('.mh-notice').text()).toBe('Copié vers Écran a')

    const g = fakeHandoff([T('x'), T('y')])
    await w.setProps({ handoff: g.handoff })
    expect(drag.active).toBe(false)                      // the band was open on the old one: closed
    expect(f.listeners()).toBe(0)
    await w.find('.mh-handle').trigger('click')
    expect(w.findAll('.mh-chip').map((c) => c.attributes('data-target'))).toEqual(['x', 'y'])

    await w.setProps({ handoff: undefined })
    expect(w.find('.mh-handle').exists()).toBe(false)
    expect(w.find('.mh-band').exists()).toBe(false)
    expect(g.listeners()).toBe(0)
    expect(w.find('.slot').element).toBe(slotEl)
  })

  it('MHandoffHandle and MHandoffTargets alone follow their handoff prop too', async () => {
    const a = fakeHandoff([T('a')]), b = fakeHandoff([T('b')])
    const w = mountIt(MHandoffHandle, { handoff: null })
    expect(w.find('.mh-handle').exists()).toBe(false)
    await w.setProps({ handoff: a.handoff })
    await w.find('.mh-handle').trigger('click')
    expect(w.find('.mh-handle').attributes('aria-expanded')).toBe('true')
    await w.setProps({ handoff: b.handoff })
    expect(a.listeners()).toBe(0)
    await w.find('.mh-handle').trigger('click')
    expect(w.find('.mh-handle').attributes('aria-expanded')).toBe('true')
    const t = mountIt(MHandoffTargets, { handoff: null })
    await t.setProps({ handoff: b.handoff })
    expect(b.listeners()).toBeGreaterThan(0)
  })
})

describe('the mode at the release wins', () => {
  it('controller: Alt only at the release is a copy, with or without a point; Alt let go before is a move', async () => {
    const f = fakeHandoff([T('a')])
    const hit = () => 'a'
    for (const withPoint of [true, false]) {
      const drag = createHandoffDrag(f.handoff, { hit, closeDelay: 0 })
      drag.start({ x: 0, y: 0 })
      drag.move({ x: 1, y: 1 }, { alt: false })
      void drag.end(withPoint ? { x: 2, y: 2 } : undefined, { alt: true })
      expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
      f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'copy' })
      await flush()

      drag.start({ x: 0, y: 0 })
      drag.move({ x: 1, y: 1 }, { alt: true })
      expect(drag.mode).toBe('copy')
      void drag.end(withPoint ? { x: 2, y: 2 } : undefined, { alt: false })
      expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
      f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'move' })
      await flush()
      drag.dispose()
    }
  })

  it('bindLayoutDrag: Alt only on the final event is a copy (even with no point); Alt released before is a move', async () => {
    const f = fakeHandoff([T('a')])
    const handlers: ((e: any) => boolean | void)[] = []
    const layout: LayoutLike = { on(_t, fn) { handlers.push(fn); return () => {} } }
    const drag = createHandoffDrag(f.handoff, { hit: () => 'a', closeDelay: 0 })
    bindLayoutDrag(layout, 'send', drag)
    const fire1 = (e: Record<string, unknown>) => handlers.forEach((fn) => fn({ item: 'send', ...e }))
    fire1({ phase: 'start', at: { x: 0, y: 0 }, id: 1 })
    fire1({ phase: 'move', at: { x: 5, y: 5 }, id: 1, mods: {} })
    fire1({ phase: 'end', at: { x: 6, y: 6 }, id: 1, mods: { alt: true } })
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'copy' })
    await flush()

    fire1({ phase: 'start', at: { x: 0, y: 0 }, id: 2 })
    fire1({ phase: 'move', at: { x: 5, y: 5 }, id: 2, mods: { alt: true } })
    fire1({ phase: 'end', id: 2, mods: { alt: false } })     // released without a point, Alt already up
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
    f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'move' })
    await flush()

    fire1({ phase: 'start', at: { x: 0, y: 0 }, id: 3 })
    fire1({ phase: 'end', id: 3, mods: { alt: true } })        // no point at all, Alt at the release
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    drag.dispose()
  })

  it('the pointer path of the handle: Alt only at pointerup is a copy; Alt let go before is a move', async () => {
    const f = fakeHandoff([T('a')])
    const { w } = await openByDrag(f)
    const el = w.find('.mh-handle').element
    fire(el, 'pointermove', 50, 40)
    fire(el, 'pointerup', 50, 40, { altKey: true })
    await flush()
    expect(f.send).toHaveBeenLastCalledWith('a', { mode: 'copy' })
    f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'copy' })
    await vi.advanceTimersByTimeAsync(1000)

    const g = fakeHandoff([T('a')])
    const second = await openByDrag(g)
    const el2 = second.w.find('.mh-handle').element
    fire(el2, 'pointermove', 50, 40, { altKey: true })
    fire(el2, 'pointerup', 50, 40, { altKey: false })
    await flush()
    expect(g.send).toHaveBeenLastCalledWith('a', { mode: 'move' })
  })
})

describe('modeFor: the application decides the mode per target', () => {
  const bridged = [T('own'), T('far', { kind: 'bridge' })]
  const rule = (t: TargetLike, requested: 'move' | 'copy') => (t.kind === 'bridge' ? 'copy' : requested)

  it('default: the requested mode, as before', async () => {
    const f = fakeHandoff(bridged)
    const drag = createHandoffDrag(f.handoff)
    expect(drag.modeOf('far')).toBe('move')
    expect(drag.modeOf('far', 'copy')).toBe('copy')
    drag.toggle()
    void drag.send('far')
    expect(f.send).toHaveBeenCalledWith('far', { mode: 'move' })
    drag.dispose()
  })

  it('forces a copy for a bridge target on a drop, a release and send; leaves the others alone', async () => {
    const f = fakeHandoff(bridged)
    const drag = createHandoffDrag(f.handoff, { modeFor: rule, closeDelay: 0, hit: (p) => (p.x > 50 ? 'far' : 'own') })
    drag.start({ x: 0, y: 0 })
    void drag.end({ x: 100, y: 0 })                                  // a release on the bridge chip, no Alt
    expect(f.send).toHaveBeenLastCalledWith('far', { mode: 'copy' })
    f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'copy' })
    await flush()
    expect(drag.last).toMatchObject({ target: 'far', mode: 'copy' })

    drag.start({ x: 0, y: 0 })
    void drag.end({ x: 10, y: 0 })                                   // the same release on an own screen: a move
    expect(f.send).toHaveBeenLastCalledWith('own', { mode: 'move' })
    f.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'move' })
    await flush()

    drag.toggle()
    void drag.send('far', 'move')                                    // an explicit mode goes through the rule too
    expect(f.send).toHaveBeenLastCalledWith('far', { mode: 'copy' })
    drag.dispose()
  })

  it('MHandoff options: the chip says copy while aimed, a click and the release send a copy, the notice says "Copié vers"', async () => {
    const g = fakeHandoff(bridged)
    const ctx = draw(g, { options: { modeFor: rule } })
    const handle = ctx.w.find('.mh-handle')
    fire(handle.element, 'pointerdown', 300, 300)
    fire(handle.element, 'pointermove', 300, 260)
    await nextTick()
    ctx.w.findAll('.mh-chip').forEach((c, i) => rect(c.element, 10 + i * 120, 20))
    expect(ctx.w.find('[data-target="own"]').attributes('aria-label')).toBe('Envoyer vers Écran own')
    expect(ctx.w.find('[data-target="far"]').attributes('aria-label')).toBe('Copier vers Écran far')
    expect(ctx.w.find('[data-target="far"]').attributes('data-mode')).toBe('copy')
    expect(ctx.w.find('[data-target="own"]').attributes('data-mode')).toBe('move')
    expect(ctx.drag().mode).toBe('move')                              // the requested mode is not rewritten

    fire(handle.element, 'pointermove', 150, 40)                      // over the second chip
    fire(handle.element, 'pointerup', 150, 40)
    await flush()
    expect(g.send).toHaveBeenLastCalledWith('far', { mode: 'copy' })
    g.emit.sent({ mode: 'copy', peer: { id: 'far', name: 'Écran far', kind: 'bridge' } })
    await nextTick()
    expect(ctx.w.find('.mh-notice').text()).toBe('Copié vers Écran far')
    g.pending.at(-1)!.settle({ ok: true, id: 'x', mode: 'copy' })
    await vi.advanceTimersByTimeAsync(1000)

    // keyboard: the band opened without a pointer, Enter on a chip is a click
    const k = fakeHandoff(bridged)
    const kb = draw(k, { options: { modeFor: rule } })
    await kb.w.find('.mh-handle').trigger('click')
    await kb.w.find('[data-target="far"]').trigger('click')
    expect(k.send).toHaveBeenLastCalledWith('far', { mode: 'copy' })
    k.pending.at(-1)!.settle({ ok: true, id: 'y', mode: 'copy' })
    await vi.advanceTimersByTimeAsync(1000)
    await kb.w.find('.mh-handle').trigger('click')
    await kb.w.find('[data-target="own"]').trigger('click')
    expect(k.send).toHaveBeenLastCalledWith('own', { mode: 'move' })
  })

  it('without modeFor, a bridge chip keeps the mode of the switch', async () => {
    const f = fakeHandoff(bridged)
    const ctx = draw(f)
    await ctx.w.find('.mh-handle').trigger('click')
    expect(ctx.w.find('[data-target="far"]').attributes('aria-label')).toBe('Envoyer vers Écran far')
    await ctx.w.find('[data-target="far"]').trigger('click')
    expect(f.send).toHaveBeenLastCalledWith('far', { mode: 'move' })
  })
})
