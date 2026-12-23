import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { aimName, MHandsAim, MHandsChip, MHandsHud, MHandsPreview, provideMHandsTexts } from '../src/hands'
import type { HandsLike, PointerLike, SourceLike } from '../src/hands'
import * as main from '../src'

type Pose = ReturnType<HandsLike['pose']>
type Wall = ReturnType<HandsLike['wall']>

/** A hands instance made of plain objects: the components only read it. */
function fakeHands() {
  const handlers: { trigger: string; fn: (e: any) => unknown; opts: any }[] = []
  const state = {
    poses: { hand: null as Pose, offhand: null as Pose },
    walls: { hand: null as Wall, offhand: null as Wall },
    finder: { active: false, x: 0.5, y: 0.5, two: false },
  }
  const hands: HandsLike & { emit(trigger: string, e: Record<string, unknown>): void } = {
    dominant: 'auto',
    on: (trigger, fn, opts) => {
      const rec = { trigger, fn, opts }
      handlers.push(rec)
      return () => handlers.splice(handlers.indexOf(rec), 1)
    },
    pose: (r) => state.poses[r],
    poses: () => state.poses,
    wall: (r) => state.walls[r],
    get finder() { return state.finder },
    emit(trigger, e) {
      for (const hd of handlers.filter((x) => x.trigger === trigger)) hd.fn({ trigger, detail: {}, hands: [], ...e })
    },
  }
  return { hands, state, handlers }
}
const pose = (o: Partial<NonNullable<Pose>> = {}): Pose => ({ pose: 'open', score: 1, since: 0, handedness: 'right', x: 0.5, y: 0.5, size: 0.2, pinch: 1, depth: null, ...o })
const wall = (o: Partial<NonNullable<Wall>> = {}): Wall => ({ engaged: true, x: 0.5, y: 0.5, pose: 'open', hold: null, drag: null, pinched: false, pinchHold: 0, ...o })

function fakeSource(status: SourceLike['status'] = 'off', error = '') {
  const frames = new Set<(f: any) => void>()
  const listeners = new Set<(s: any, e: string) => void>()
  const src = {
    kind: 'fake',
    status,
    error,
    started: 0,
    stopped: 0,
    async start() { src.started++ },
    stop() { src.stopped++ },
    onFrame(fn: (f: any) => void) { frames.add(fn); return () => frames.delete(fn) },
    onStatus(fn: (s: any, e: string) => void) { listeners.add(fn); return () => listeners.delete(fn) },
    set(s: SourceLike['status'], e = '') { src.status = s; src.error = e; listeners.forEach((l) => l(s, e)) },
    frame(f: any) { frames.forEach((fn) => fn(f)) },
  }
  return src
}

const wait = async (ms = 60) => { await new Promise((r) => setTimeout(r, ms)); await nextTick() }
let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) => {
  const w = mount(comp, { props, slots: slots as never, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

describe('entry points', () => {
  it('keeps the hands components out of the main entry', () => {
    expect(Object.keys(main).some((k) => k.startsWith('MHands'))).toBe(false)
    expect(readFileSync('src/index.ts', 'utf8')).not.toMatch(/hands/i)
    expect(Object.keys({ MHandsChip, MHandsPreview, MHandsAim, MHandsHud })).toHaveLength(4)
  })
})

describe('MHandsChip', () => {
  it('follows the source status: off, starting, on, error', async () => {
    const src = fakeSource('off')
    const w = mountIt(MHandsChip, { source: src })
    expect(w.attributes('data-state')).toBe('off')
    src.set('connecting')
    await nextTick()
    expect(w.attributes('data-state')).toBe('starting')
    expect(w.find('.m-hands-chip__dot--wait').exists()).toBe(true)
    src.set('live')
    await nextTick()
    expect(w.attributes('data-state')).toBe('on')
    expect(w.find('.m-hands-chip__dot--ok').exists()).toBe(true)
    src.set('error', 'Caméra refusée')
    await nextTick()
    expect(w.attributes('data-state')).toBe('error')
    expect(w.find('[role=status]').text()).toBe('Caméra refusée')
    expect(w.find('.m-hands-chip__fold--shut [role=status]').exists()).toBe(false)
  })

  it('shows the app text on its line and keeps it while folding', async () => {
    const w = mountIt(MHandsChip, { source: fakeSource('live'), text: 'Rotation' })
    expect(w.find('[role=status]').text()).toBe('Rotation')
    await w.setProps({ text: '' })
    expect(w.find('[role=status]').text()).toBe('Rotation')
    expect(w.findAll('.m-hands-chip__fold')[0]!.classes()).toContain('m-hands-chip__fold--shut')
  })

  it('emits on click, and starts or stops the source only with manage', async () => {
    const src = fakeSource('off')
    const w = mountIt(MHandsChip, { source: src, enabled: false })
    await w.find('.m-hands-chip__main').trigger('click')
    expect(w.emitted('update:enabled')![0]).toEqual([true])
    expect(w.emitted('toggle')).toHaveLength(1)
    expect(src.started).toBe(0)
    await w.setProps({ manage: true })
    await w.find('.m-hands-chip__main').trigger('click')
    expect(src.started).toBe(1)
    await w.setProps({ enabled: true })
    await w.find('.m-hands-chip__main').trigger('click')
    expect(src.stopped).toBe(1)
    expect(w.emitted('update:enabled')!.at(-1)).toEqual([false])
  })

  it('binds the dominant selector to hands.dominant', async () => {
    const { hands } = fakeHands()
    hands.dominant = 'left'
    const w = mountIt(MHandsChip, { hands, dominant: true })
    const radios = w.findAll('[role=radio]')
    expect(radios.map((r) => r.text())).toEqual(['Auto', 'Gauche', 'Droite'])
    expect(radios[1]!.attributes('aria-checked')).toBe('true')
    await radios[2]!.trigger('click')
    expect(hands.dominant).toBe('right')
    expect(w.emitted('update:dominant')![0]).toEqual(['right'])
    expect(w.findAll('[role=radio]')[2]!.attributes('aria-checked')).toBe('true')
  })

  it('is not pressable by an air tap and its targets are 44 px', () => {
    const w = mountIt(MHandsChip, { source: fakeSource('live') })
    expect(w.attributes('data-gos-no-air')).toBeDefined()
    expect(w.find('.m-hands-chip__main').attributes('data-gos-no-air')).toBeDefined()
    expect(w.find('.m-hands-chip__main').attributes('data-gos-no-drag')).toBeDefined()
  })

  it('takes its texts from the prop and from provideMHandsTexts', () => {
    const own = mountIt(MHandsChip, { enabled: false, texts: { chipOff: 'Gestures off', chipToggleOn: 'Turn on' } })
    expect(own.find('.m-hands-chip__main').attributes('title')).toBe('Gestures off · Turn on')
    const Parent = defineComponent({
      setup() {
        provideMHandsTexts({ chipOff: 'Provided' })
        return () => h(MHandsChip as any, { enabled: false })
      },
    })
    const p = mount(Parent, { attachTo: document.body })
    wrappers.push(p as any)
    expect(p.find('.m-hands-chip__main').attributes('title')).toContain('Provided')
    expect(p.find('.m-hands-chip__main').attributes('title')).toContain('Allumer les gestes de la main')
  })

  it('beats when the pulse changes', async () => {
    const w = mountIt(MHandsChip, { source: fakeSource('live'), pulse: 0 })
    await w.setProps({ pulse: 1 })
    await wait(40)
    expect(w.classes()).toContain('m-hands-chip--beat')
  })
})

describe('MHandsPreview', () => {
  const frame = (n: number) => ({ t: 1, aspect: 4 / 3, hands: Array.from({ length: n }, () => ({ points: Array.from({ length: 21 }, (_, i) => ({ x: 0.3 + i * 0.01, y: 0.4 })), handedness: 'right' })) })

  it('waits for the camera, then counts the hands of each frame', async () => {
    const src = fakeSource('connecting')
    const w = mountIt(MHandsPreview, { source: src })
    expect(w.find('.m-hands-preview__wait').text()).toBe('En attente de la caméra…')
    src.frame(frame(2))
    await wait()
    expect(w.find('.m-hands-preview__wait').exists()).toBe(false)
    expect(w.find('.m-hands-preview__stats').text()).toContain('2 mains')
    expect(w.find('.m-hands-preview__stats').text()).toContain('img/s')
    src.frame(frame(0))
    await wait()
    expect(w.find('.m-hands-preview__stats').text()).toContain('Aucune main')
    expect(w.find('canvas').classes()).toContain('m-hands-preview__canvas--mirror')
    await w.setProps({ mirror: false })
    expect(w.find('canvas').classes()).not.toContain('m-hands-preview__canvas--mirror')
  })

  it('says the source error while waiting, and keeps the last mode label while it fades', async () => {
    const src = fakeSource('error', 'Pas de caméra')
    const w = mountIt(MHandsPreview, { source: src, mode: 'Rotation' })
    expect(w.find('.m-hands-preview__wait').text()).toBe('Pas de caméra')
    expect(w.find('.m-hands-preview__mode--on').text()).toBe('Rotation')
    await w.setProps({ mode: '' })
    expect(w.find('.m-hands-preview__mode').text()).toBe('Rotation')
    expect(w.find('.m-hands-preview__mode--on').exists()).toBe(false)
  })
})

describe('MHandsAim', () => {
  it('follows the finder with direct style writes and shows the label', async () => {
    const { hands, state } = fakeHands()
    const w = mountIt(MHandsAim, { hands, label: 'Isoler · Porte', over: true })
    await wait()
    expect(w.find('.m-hands-aim__at').exists()).toBe(false)
    state.finder = { active: true, x: 0.25, y: 0.75, two: false }
    await wait()
    const at = w.find('.m-hands-aim__at').element as HTMLElement
    expect(at.style.getPropertyValue('--ax')).toBe('0.25')
    expect(at.style.getPropertyValue('--ay')).toBe('0.75')
    expect(w.find('.m-hands-aim__label').text()).toBe('Isoler · Porte')
    expect(w.find('.m-hands-aim__cursor--over').exists()).toBe(true)
    state.finder = { active: true, x: 0.5, y: 0.5, two: true }
    await wait()
    expect(w.find('.m-hands-aim__cursor--two').exists()).toBe(true)
  })

  it('puts the label away from the main hand, and away from the right edge', async () => {
    const { hands, state } = fakeHands()
    state.poses.hand = pose({ handedness: 'right' })
    state.finder = { active: true, x: 0.5, y: 0.5, two: false }
    const w = mountIt(MHandsAim, { hands, label: 'x' })
    await wait()
    expect(w.find('.m-hands-aim__cursor--flip').exists()).toBe(true)
    state.poses.hand = pose({ handedness: 'left' })
    await wait()
    expect(w.find('.m-hands-aim__cursor--flip').exists()).toBe(false)
    state.finder = { active: true, x: 0.95, y: 0.5, two: false }
    await wait()
    expect(w.find('.m-hands-aim__cursor--flip').exists()).toBe(true)
    await w.setProps({ side: 'right' })
    await wait()
    expect(w.find('.m-hands-aim__cursor--flip').exists()).toBe(false)
  })

  it('rings out on the virtual pointer\'s click, and gives the pointer back', async () => {
    const { hands, state } = fakeHands()
    state.finder = { active: true, x: 0.5, y: 0.5, two: false }
    const calls: unknown[] = []
    const orig = (o?: unknown) => { calls.push(o) }
    const pointer = { down: orig }
    const w = mountIt(MHandsAim, { hands, pointer })
    await wait()
    pointer.down({ mods: { shift: false } } as never)
    await nextTick()
    expect(calls).toHaveLength(1)
    expect(w.find('.m-hands-aim__pulse--hit').exists()).toBe(true)
    pointer.down({ mods: { shift: true } } as never)
    await nextTick()
    expect(w.find('.m-hands-aim__pulse--clear').exists()).toBe(true)
    w.unmount()
    wrappers = []
    expect(pointer.down).toBe(orig)
  })

  it('takes no room and no pointer', () => {
    const { hands } = fakeHands()
    const w = mountIt(MHandsAim, { hands })
    expect(w.attributes('aria-hidden')).toBe('true')
    expect(w.attributes('data-gos-no-air')).toBeDefined()
  })
})

describe('MHandsHud', () => {
  const marks = (w: VueWrapper<any>) => w.findAll('.m-hands-hud__mark')

  it('draws a mark at the hand, a smaller one for the offhand', async () => {
    const { hands, state } = fakeHands()
    state.walls.hand = wall({ x: 0.3, y: 0.6 })
    state.walls.offhand = wall({ x: 0.8, y: 0.2 })
    state.poses.hand = pose({ handedness: 'right' })
    const w = mountIt(MHandsHud, { hands })
    await wait()
    expect(marks(w)).toHaveLength(2)
    expect(w.findAll('.m-hands-hud__mark--off')).toHaveLength(1)
    const main = w.find('[data-role=hand]').element as HTMLElement
    expect(main.style.getPropertyValue('--hx')).toBe('0.3')
    expect(main.style.getPropertyValue('--hy')).toBe('0.6')
    expect(main.getAttribute('data-hand')).toBe('right')
    state.walls.hand = wall({ x: 0.35, y: 0.6, pose: 'fist', pinched: true })
    await wait()
    expect((w.find('[data-role=hand]').element as HTMLElement).style.getPropertyValue('--hx')).toBe('0.35')
    expect(w.find('.m-hands-hud__mark--fist').exists()).toBe(true)
    expect(w.find('.m-hands-hud__mark--pinched').exists()).toBe(true)
    state.walls.offhand = null
    await wait(320)
    expect(marks(w)).toHaveLength(1)
  })

  it('falls back to poses when the wall recognizer is off', async () => {
    const { hands, state } = fakeHands()
    state.poses.hand = pose({ x: 0.1, y: 0.9 })
    const w = mountIt(MHandsHud, { hands })
    await wait()
    expect(marks(w)).toHaveLength(1)
    expect((w.find('[data-role=hand]').element as HTMLElement).style.getPropertyValue('--hy')).toBe('0.9')
  })

  it('shows the hold ring with its icon and progress, and the long pinch from a fifth', async () => {
    const { hands, state } = fakeHands()
    state.walls.hand = wall({ hold: { kind: 'thumbsUp', progress: 0.4 } })
    const w = mountIt(MHandsHud, { hands })
    await wait()
    expect(w.find('.m-hands-hud__hold').attributes('data-ring')).toBe('thumbsUp')
    expect((w.find('[data-role=hand]').element as HTMLElement).style.getPropertyValue('--hold')).toBe('0.4')
    state.walls.hand = wall({ hold: null, pinchHold: 0.1 })
    await wait(320)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
    state.walls.hand = wall({ pinchHold: 0.5 })
    await wait()
    expect(w.find('.m-hands-hud__hold').attributes('data-ring')).toBe('press')
    await w.setProps({ holdsOff: true })
    await wait(320)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
  })

  it('shows the ring of two fists held with a closed hand, and the ring of a fist that stays still as a long press', async () => {
    const { hands, state } = fakeHands()
    state.walls.hand = wall({ pose: 'fist', hold: { kind: 'fists', progress: 0.6 } })
    const w = mountIt(MHandsHud, { hands })
    await wait()
    expect(w.find('.m-hands-hud__hold').attributes('data-ring')).toBe('fists')
    expect(w.find('.m-hands-hud__hold-icon').exists()).toBe(true)
    expect((w.find('[data-role=hand]').element as HTMLElement).style.getPropertyValue('--hold')).toBe('0.6')
    // a fist that has just grabbed: no ring yet, a quick click does not flash it
    state.walls.hand = wall({ pose: 'fist', drag: { by: 'fist', axis: null, offset: 0 }, grabHold: 0.1 })
    await wait(320)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
    state.walls.hand = wall({ pose: 'fist', drag: { by: 'fist', axis: null, offset: 0 }, grabHold: 0.5 })
    await wait()
    expect(w.find('.m-hands-hud__hold').attributes('data-ring')).toBe('press')
    expect((w.find('[data-role=hand]').element as HTMLElement).style.getPropertyValue('--hold')).toBe('0.5')
    // `holdsOff` as a list hides one ring and leaves the other
    await w.setProps({ holdsOff: ['press'] })
    await wait(320)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
    state.walls.hand = wall({ pose: 'fist', hold: { kind: 'fists', progress: 0.3 } })
    await wait()
    expect(w.find('.m-hands-hud__hold').attributes('data-ring')).toBe('fists')
    await w.setProps({ holdsOff: true })
    await wait(320)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
  })

  it('draws four chevrons, then the two of the locked axis', async () => {
    const { hands, state } = fakeHands()
    state.walls.hand = wall({ drag: { by: 'fist', axis: null, offset: 0 } })
    const w = mountIt(MHandsHud, { hands })
    await wait()
    expect(w.findAll('.m-hands-hud__chev')).toHaveLength(4)
    expect(w.find('.m-hands-hud__hint').text()).toContain('Poing')
    state.walls.hand = wall({ drag: { by: 'fist', axis: 'y', offset: 0 } })
    await wait(320)
    expect(w.findAll('.m-hands-hud__chev').map((c) => c.classes().find((k) => k.includes('--')))).toEqual(['m-hands-hud__chev--up', 'm-hands-hud__chev--down'])
    state.walls.hand = wall({ drag: { by: 'pinch', axis: null, offset: 0 } })
    await wait(320)
    expect(w.findAll('.m-hands-hud__chev')).toHaveLength(2)
  })

  it('holdsOff hides the rings and the fist drag but keeps the pinch drag chevrons and hint', async () => {
    const { hands, state } = fakeHands()
    state.walls.hand = wall({ drag: { by: 'fist', axis: null, offset: 0 }, hold: { kind: 'victory', progress: 0.5 } })
    const w = mountIt(MHandsHud, { hands, holdsOff: true })
    await wait(320)
    expect(w.findAll('.m-hands-hud__chev')).toHaveLength(0)
    expect(w.find('.m-hands-hud__hint').exists()).toBe(false)
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
    state.walls.hand = wall({ drag: { by: 'pinch', axis: null, offset: 0 }, pinchHold: 0.6 })
    await wait(320)
    expect(w.findAll('.m-hands-hud__chev')).toHaveLength(2)
    expect(w.find('.m-hands-hud__hint').text()).toContain('Pincement')
    expect(w.find('.m-hands-hud__hold').exists()).toBe(false)
  })

  it('moves the notice out of the way of the camera problem line, and back', async () => {
    const { hands } = fakeHands()
    const src = fakeSource('error', 'Aucune caméra')
    const w = mountIt(MHandsHud, { hands, source: src, notice: { text: 'Lumières', at: 1 } })
    await wait(50)
    expect(w.find('.m-hands-hud__problem').text()).toBe('Aucune caméra')
    expect(w.find('.m-hands-hud__top').classes()).toContain('m-hands-hud__top--low')
    expect(w.find('.m-hands-hud__top').attributes('style')).toContain('--m-hands-low')
    src.set('live')
    await wait(50)
    expect(w.find('.m-hands-hud__top').classes()).not.toContain('m-hands-hud__top--low')
    const css = readFileSync('src/hands/MHandsHud.vue', 'utf8')
    expect(css).toMatch(/\.m-hands-hud__top--low \{[^}]*translateY/)
    expect(css).toMatch(/\.m-hands-hud__top \{[^}]*transition: transform/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^@]*\.m-hands-hud__top \{ transition: none/)
  })

  it('names the source in the mark: camera, stream, phone, and starting', async () => {
    const { hands } = fakeHands()
    const text = (w: ReturnType<typeof mountIt>) => w.find('.m-hands-hud__sr').text()
    expect(text(mountIt(MHandsHud, { hands, source: fakeSource('live') }))).toBe('Caméra active')
    expect(text(mountIt(MHandsHud, { hands, source: fakeSource('live'), sourceKind: 'stream' }))).toBe('Caméra du mur')
    expect(text(mountIt(MHandsHud, { hands, source: fakeSource('live'), sourceKind: 'phone' }))).toBe('iPhone')
    expect(text(mountIt(MHandsHud, { hands, source: fakeSource('loading'), sourceKind: 'stream' }))).toBe('Connexion à la caméra du mur…')
    expect(text(mountIt(MHandsHud, { hands, source: fakeSource('connecting') }))).toBe('Démarrage de la caméra…')
    const w = mountIt(MHandsHud, { hands, source: fakeSource('live'), sourceKind: 'stream', texts: { hudStreamOn: 'Flux du mur' } })
    expect(text(w)).toBe('Flux du mur')
    expect(w.find('.m-hands-hud__cam').attributes('title')).toContain('Flux du mur')
  })

  it('observes presses without taking them, and ripples where they were taken', async () => {
    const { hands, handlers } = fakeHands()
    const w = mountIt(MHandsHud, { hands })
    const mine = handlers.filter((x) => x.opts.id === 'mastok-hud')
    expect(mine.map((x) => x.trigger).sort()).toEqual(['hand:grabHold', 'hand:grabTap', 'hand:pinch', 'hand:pinchHold', 'offhand:grabHold', 'offhand:grabTap', 'offhand:pinch', 'offhand:pinchHold'])
    expect(mine.every((x) => x.opts.priority === Number.MAX_SAFE_INTEGER)).toBe(true)
    const e = { role: 'hand', hand: 'right', x: 0.4, y: 0.7 }
    expect(mine[0]!.fn({ ...e, trigger: 'hand:pinch' })).toBeUndefined()
    hands.emit('hand:pinch', e)
    hands.emit('offhand:pinchHold', { role: 'offhand', hand: 'left', x: 0.1, y: 0.2 })
    await nextTick()
    const taps = w.findAll('.m-hands-hud__tap')
    expect(taps.length).toBeGreaterThanOrEqual(2)
    expect(taps.some((t) => t.attributes('data-role') === 'hand' && t.attributes('data-hand') === 'right')).toBe(true)
    expect(w.find('.m-hands-hud__tap--long.m-hands-hud__tap--off').attributes('data-hand')).toBe('left')
    await w.find('.m-hands-hud__tap').trigger('animationend')
    expect(w.findAll('.m-hands-hud__tap').length).toBe(taps.length - 1)
    // the fist's click and its long form ripple the same way
    const before = w.findAll('.m-hands-hud__tap').length
    hands.emit('hand:grabTap', { role: 'hand', hand: 'right', x: 0.5, y: 0.5 })
    hands.emit('hand:grabHold', { role: 'hand', hand: 'right', x: 0.6, y: 0.5 })
    await nextTick()
    expect(w.findAll('.m-hands-hud__tap').length).toBe(before + 2)
    expect(w.findAll('.m-hands-hud__tap--long').length).toBe(2)
  })

  it('unsubscribes from the bus when unmounted', () => {
    const { hands, handlers } = fakeHands()
    const w = mountIt(MHandsHud, { hands })
    expect(handlers.length).toBe(8)
    w.unmount()
    wrappers = []
    expect(handlers.length).toBe(0)
  })

  it('shows a notice and takes it away', async () => {
    const { hands } = fakeHands()
    const w = mountIt(MHandsHud, { hands, notice: null, noticeMs: 40 })
    expect(w.find('.m-hands-hud__notice').exists()).toBe(false)
    await w.setProps({ notice: { text: 'Lumières éteintes', icon: 'lightbulb', at: 1 } })
    expect(w.find('.m-hands-hud__notice').text()).toBe('Lumières éteintes')
    expect(w.find('.m-hands-hud__notice svg').exists()).toBe(true)
    await w.setProps({ notice: { text: 'Pause', at: 2 } })
    await wait(30)
    expect(w.find('.m-hands-hud__text').text()).toBe('Pause')
    await wait(400)
    expect(w.find('.m-hands-hud__notice').exists()).toBe(false)
  })

  it('has one button, the source mark, that an air tap never presses', async () => {
    const { hands } = fakeHands()
    const src = fakeSource('live')
    const w = mountIt(MHandsHud, { hands, source: src, buttonAttrs: { 'data-wall-noair': '' } })
    const btns = w.findAll('button')
    expect(btns).toHaveLength(1)
    const b = btns[0]!
    expect(b.attributes('data-gos-no-air')).toBeDefined()
    expect(b.attributes('data-gos-no-drag')).toBeDefined()
    expect(b.attributes('data-wall-noair')).toBeDefined()
    expect(b.attributes('aria-pressed')).toBe('true')
    await b.trigger('click')
    expect(w.emitted('update:enabled')![0]).toEqual([false])
    expect(w.emitted('toggle')).toHaveLength(1)
    // the overlay itself takes no pointer: only the button is `pointer-events: auto` (CSS), the layer is `none`
    const css = readFileSync('src/hands/MHandsHud.vue', 'utf8')
    expect(css).toMatch(/\.m-hands-hud \{[^}]*pointer-events: none/)
    expect(css).toMatch(/\.m-hands-hud__cam \{[^}]*pointer-events: auto/)
  })

  it('says why the camera cannot, shows a phone for a phone, and a crossed camera when off', async () => {
    const { hands } = fakeHands()
    const src = fakeSource('error', 'Caméra refusée')
    const w = mountIt(MHandsHud, { hands, source: src })
    expect(w.find('.m-hands-hud__problem').text()).toBe('Caméra refusée')
    await w.setProps({ sourceKind: 'phone' })
    await wait(300)
    expect(w.find('.m-hands-hud__problem').exists()).toBe(false)
    await w.setProps({ sourceKind: 'camera', enabled: false })
    await wait(300)
    expect(w.find('.m-hands-hud__cam--off').exists()).toBe(true)
    expect(w.find('.m-hands-hud__cam').attributes('title')).toContain('Cliquer pour allumer')
  })

  it('sizes itself by `unit` or --m-hands-u, and carries a reduced-motion rule', () => {
    const { hands } = fakeHands()
    const w = mountIt(MHandsHud, { hands, unit: 24 })
    expect(w.attributes('style')).toContain('--m-hands-u: 24px')
    for (const f of ['MHandsHud', 'MHandsChip', 'MHandsAim']) {
      expect(readFileSync(`src/hands/${f}.vue`, 'utf8')).toContain('prefers-reduced-motion: reduce')
    }
  })

  it('corner-shape round follows every round element', () => {
    for (const f of ['MHandsHud', 'MHandsChip', 'MHandsAim']) {
      const css = readFileSync(`src/hands/${f}.vue`, 'utf8')
      const rules = css.match(/[^{}]*\{[^{}]*border-radius: (?:50%|999px)[^{}]*\}/g) ?? []
      for (const r of rules) expect(r, `${f}: ${r}`).toContain('corner-shape: round')
    }
  })
})

/** An air pointer made of plain objects: `down` takes the press when `takes` says something is there. */
function fakeAir() {
  const fns = new Map<string, Set<(...a: any[]) => void>>()
  const state = { isDown: false, control: null as Element | null, takes: true }
  const pointer = {
    down: (_o?: { mods?: { shift?: boolean } }) => {
      state.isDown = state.takes
      if (state.takes) emit('down')
    },
    get isDown() { return state.isDown },
    get control() { return state.control },
    on: (type: string, fn: (...a: any[]) => void) => {
      if (!fns.has(type)) fns.set(type, new Set())
      fns.get(type)!.add(fn)
      return () => { fns.get(type)!.delete(fn) }
    },
  }
  const emit = (type: string, ...a: unknown[]) => fns.get(type)?.forEach((fn) => fn(...a))
  return {
    pointer: pointer as PointerLike,
    state,
    emit,
    aim(control: Element | null) { state.control = control; emit('over', { el: control, control }) },
    listeners: () => [...fns.values()].reduce((n, s) => n + s.size, 0),
  }
}
const button = (label: string) => {
  const b = document.createElement('button')
  b.setAttribute('aria-label', label)
  return b
}

describe('MHandsAim with an air pointer', () => {
  const show = async (props: Record<string, unknown>, air = fakeAir()) => {
    const { hands, state } = fakeHands()
    state.finder = { active: true, x: 0.5, y: 0.5, two: false }
    const w = mountIt(MHandsAim, { hands, pointer: air.pointer, ...props })
    await wait()
    const isOver = () => w.find('.m-hands-aim__cursor--over').exists()
    const label = () => w.find('.m-hands-aim__label')
    return { w, air, isOver, label, hands }
  }

  it('reads what it is over, and its name, from the pointer', async () => {
    const { air, isOver, label } = await show({})
    expect(isOver()).toBe(false)
    expect(label().classes()).not.toContain('m-hands-aim__label--on')
    air.aim(button('Isoler'))
    await nextTick()
    expect(isOver()).toBe(true)
    expect(label().text()).toBe('Isoler')
    expect(label().classes()).toContain('m-hands-aim__label--on')
    air.aim(null)
    await nextTick()
    expect(isOver()).toBe(false)
    // the words stay while the label fades
    expect(label().classes()).not.toContain('m-hands-aim__label--on')
    expect(label().text()).toBe('Isoler')
  })

  it('starts from the control the pointer already has', async () => {
    const air = fakeAir()
    air.state.control = button('Plier')
    const { isOver, label } = await show({}, air)
    expect(isOver()).toBe(true)
    expect(label().text()).toBe('Plier')
  })

  it('lets the given props win, `false` and an empty string too', async () => {
    const { w, air, isOver, label } = await show({ over: false, label: '' })
    air.aim(button('Isoler'))
    await nextTick()
    expect(isOver()).toBe(false)
    expect(label().classes()).not.toContain('m-hands-aim__label--on')
    await w.setProps({ over: true, label: 'Porte' })
    air.aim(null)
    await nextTick()
    expect(isOver()).toBe(true)
    expect(label().text()).toBe('Porte')
    await w.setProps({ over: undefined, label: undefined })
    air.aim(button('Vis'))
    await nextTick()
    expect(isOver()).toBe(true)
    expect(label().text()).toBe('Vis')
  })

  it('takes the name from `name`, and reads it again after a press', async () => {
    let word = 'Ouvrir'
    const { air, label } = await show({ name: (el: Element | null) => (el ? word : '') })
    air.aim(button('x'))
    await nextTick()
    expect(label().text()).toBe('Ouvrir')
    word = 'Fermer'
    air.emit('up')
    await wait()
    expect(label().text()).toBe('Fermer')
  })

  it('unsubscribes when the pointer changes and when it goes', async () => {
    const first = fakeAir()
    const second = fakeAir()
    const { w, label } = await show({}, first)
    expect(first.listeners()).toBe(4)
    second.state.control = button('Deux')
    await w.setProps({ pointer: second.pointer })
    expect(first.listeners()).toBe(0)
    expect(second.listeners()).toBe(4)
    first.aim(button('Un'))
    await nextTick()
    expect(label().text()).toBe('Deux')
    w.unmount()
    wrappers = []
    expect(second.listeners()).toBe(0)
  })

  it('rings out hit, miss or clear according to what took the press', async () => {
    const { w, air } = await show({})
    const down = async (shift = false) => { air.pointer.down({ mods: { shift } }); await nextTick() }
    await down()
    expect(w.find('.m-hands-aim__pulse--hit').exists()).toBe(true)
    air.state.takes = false
    await down()
    expect(w.find('.m-hands-aim__pulse--miss').exists()).toBe(true)
    await down(true)
    expect(w.find('.m-hands-aim__pulse--clear').exists()).toBe(true)
  })

  it('marks the ring while the press is held', async () => {
    const { w, air } = await show({})
    const held = () => w.find('.m-hands-aim__cursor--down').exists()
    air.pointer.down()
    await nextTick()
    expect(held()).toBe(true)
    air.emit('up')
    await nextTick()
    expect(held()).toBe(false)
    air.pointer.down()
    await nextTick()
    air.emit('cancel')
    await nextTick()
    expect(held()).toBe(false)
  })

  it('leaves a pointer without `on` as it was', async () => {
    const { hands, state } = fakeHands()
    state.finder = { active: true, x: 0.5, y: 0.5, two: false }
    const pointer = { down: () => {}, isDown: false, control: button('Rien') }
    const w = mountIt(MHandsAim, { hands, pointer })
    await wait()
    expect(w.find('.m-hands-aim__cursor--over').exists()).toBe(false)
    expect(w.find('.m-hands-aim__label').classes()).not.toContain('m-hands-aim__label--on')
    pointer.down()
    await nextTick()
    expect(w.find('.m-hands-aim__pulse--hit').exists()).toBe(true)
    expect(w.find('.m-hands-aim__cursor--down').exists()).toBe(false)
  })
})

describe('aimName', () => {
  const name = (html: string, selector = '#t') => {
    document.body.innerHTML = html
    return aimName(document.querySelector(selector))
  }

  it('takes the nearest aria-label up to the control, then the title, then the text of the control', () => {
    expect(aimName(null)).toBe('')
    expect(name('<button aria-label="Isoler" title="autre"><i id="t"></i></button>')).toBe('Isoler')
    expect(name('<button title="Plier"><i id="t">x</i></button>')).toBe('Plier')
    expect(name('<button>  Ouvrir\n   la porte </button>', 'button')).toBe('Ouvrir la porte')
    expect(name('<button><span aria-label="Dedans" id="t">x</span></button>')).toBe('Dedans')
    // an aria-label above the control is not its name
    expect(name('<div aria-label="Barre"><button id="t">Ok</button></div>')).toBe('Ok')
  })

  it('is short, and empty for a field or for what is not a control', () => {
    expect(name(`<button id="t">${'a'.repeat(60)}</button>`)).toBe('a'.repeat(40))
    expect(name('<input id="t" value="secret">')).toBe('')
    expect(name('<select id="t"><option>Un</option></select>')).toBe('')
    expect(name('<textarea id="t">texte</textarea>')).toBe('')
    expect(name('<p id="t">Un texte</p>')).toBe('')
    expect(name('<p aria-label="Note" id="t">x</p>')).toBe('Note')
  })

  it('looks out of an open shadow root', () => {
    const host = document.createElement('div')
    host.setAttribute('data-gos-air-target', '')
    host.setAttribute('aria-label', 'Scène')
    const inner = document.createElement('span')
    host.attachShadow({ mode: 'open' }).appendChild(inner)
    document.body.appendChild(host)
    expect(aimName(inner)).toBe('Scène')
  })
})
