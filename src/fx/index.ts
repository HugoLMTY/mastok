/*
  mastok/fx: a collection of ways for an element to come in and to go out (a pushpin, a paper plane, a genie, an old
  TV…), one drawn at random each time. Made for the sticky notes, usable on any positioned block.

    await playFx(el, 'in')                  a way in, drawn from the deck
    const { finished } = await playFx(el, 'out', { id: 'plane' })
    if (finished) el.remove()

  Every effect is a function of p, from 0 to 1: prepareFx() gives that function to drive one by hand. The element must
  sit in a positioned parent: props and copies are laid there, right after it, and what leaves is cut by that parent's
  overflow. After an 'out' that ran to its end the element is left with `visibility: hidden`: remove it, or play an 'in'
  on it. Under reduced motion every effect is the plain fade.
*/
import { cl, rnd } from './math'
import { blinds, bounce, genie, plain, swirl } from './motion'
import { beam, blade, burn, comic, crawl, crt, iris, lines, pipe, rain, snap, warp } from './nods'
import { confetti, crumple, fold, pin, plane, roll, wind } from './paper'
import { makeStage, type FxDirection, type FxFrame, type FxVariant } from './stage'

const VARIANTS = {
  plain, pin, fold, roll, plane, wind, crumple, confetti,
  bounce, blinds, swirl, genie,
  iris, crt, warp, crawl, snap, rain, beam, pipe, blade, lines, burn, comic,
} satisfies Record<string, FxVariant>

export type FxId = keyof typeof VARIANTS
export type { FxDirection, FxFrame, FxSetup, FxStage, FxVariant } from './stage'

/** Every effect, in the order of the guide. */
export const FX_IDS = Object.keys(VARIANTS) as readonly FxId[]

const variantOf = (id: FxId): FxVariant => VARIANTS[id]

/** Whether an effect exists in that direction: some only go out. */
export const hasFx = (id: string, dir: FxDirection): id is FxId => Object.hasOwn(VARIANTS, id) && !!variantOf(id as FxId)[dir]

/** The effects that exist in that direction. */
export const fxIds = (dir: FxDirection): FxId[] => FX_IDS.filter((id) => hasFx(id, dir))

export type FxDeck = {
  /** The next effect for that direction: every one is dealt once, in a random order, before any comes back. */
  draw(dir: FxDirection): FxId
}

/** A deck of effects (all of them, or only `ids`), shuffled again each time it runs out. */
export function createFxDeck(ids: readonly FxId[] = FX_IDS, random: () => number = rnd): FxDeck {
  const piles: Record<FxDirection, FxId[]> = { in: [], out: [] }
  const last: Partial<Record<FxDirection, FxId>> = {}
  return {
    draw(dir) {
      const pile = piles[dir]
      if (pile.length === 0) {
        const all = ids.filter((id) => hasFx(id, dir))
        if (all.length === 0) return 'plain'
        for (let i = all.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1))
          const a = all[i] as FxId
          all[i] = all[j] as FxId
          all[j] = a
        }
        // the first of a new shuffle is not the one just played
        if (all.length > 1 && all[all.length - 1] === last[dir]) all.unshift(all.pop() as FxId)
        pile.push(...all)
      }
      const id = pile.pop() as FxId
      last[dir] = id
      return id
    },
  }
}

const deck = createFxDeck()

export type FxOptions = {
  /** The effect to play. Without it (or when it lacks that direction), one is drawn from `deck`. */
  id?: FxId | null
  /** The deck to draw from. Default: one deck of every effect, shared by the page. */
  deck?: FxDeck
  /** 1 by default; 0.5 plays at half speed. */
  speed?: number
  /** Where the paper's colour, ink and corner radius are read: an element, or a selector inside `el`. Default: `el`. */
  paper?: Element | string | null
  /** true or false decides; otherwise `prefers-reduced-motion` does. Reduced, every effect is the plain fade. */
  reduced?: boolean
}

export type FxRun = {
  /** The effect that was set up. */
  id: FxId
  /** Its duration at speed 1. */
  ms: number
  frame: FxFrame
  /** Removes every trace of the effect from the page. */
  end(): void
}

export type FxResult = { id: FxId; /** false when it was cut short by stopFx() or by another effect on the element. */ finished: boolean }

const running = new WeakMap<HTMLElement, () => void>()

const prefersReduced = (): boolean => {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/** Sets an effect up on `el` without running it; its first instant is drawn. An effect that cannot be set up here falls back to the plain one. */
export function prepareFx(el: HTMLElement, dir: FxDirection, options: FxOptions = {}): FxRun {
  stopFx(el)
  el.style.visibility = ''
  const wanted: FxId = options.reduced ?? prefersReduced() ? 'plain' : options.id && hasFx(options.id, dir) ? options.id : (options.deck ?? deck).draw(dir)
  const setUp = (id: FxId): FxRun => {
    const [ms, setup] = variantOf(id)[dir] as readonly [number, (st: ReturnType<typeof makeStage>) => FxFrame]
    const st = makeStage(el, dir, options.paper)
    try {
      const frame = setup(st)
      frame(0)
      return { id, ms, frame, end: () => st.cleanup() }
    } catch (err) {
      st.cleanup()
      throw err
    }
  }
  try {
    return setUp(wanted)
  } catch (err) {
    if (wanted === 'plain') throw err
    console.error(err)
    return setUp('plain')
  }
}

/** Cuts the effect running on `el`, if any, and puts the element back as it was. */
export function stopFx(el: HTMLElement): void {
  running.get(el)?.()
}

/** Plays an effect on `el`. Resolves when it ends, or when it is cut short. */
export function playFx(el: HTMLElement, dir: FxDirection, options: FxOptions = {}): Promise<FxResult> {
  const fx = prepareFx(el, dir, options)
  const dur = fx.ms / (options.speed && options.speed > 0 ? options.speed : 1)
  return new Promise((resolve) => {
    const t0 = performance.now()
    let raf = 0
    const end = (finished: boolean) => {
      cancelAnimationFrame(raf)
      running.delete(el)
      fx.end()
      if (dir === 'out' && finished) el.style.visibility = 'hidden'
      resolve({ id: fx.id, finished })
    }
    const tick = (now: number) => {
      const p = cl((now - t0) / dur)
      try { fx.frame(p) } catch (err) { console.error(err); end(true); return }
      if (p >= 1) end(true)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    running.set(el, () => end(false))
  })
}
