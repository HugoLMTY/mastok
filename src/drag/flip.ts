// The motion of MFlipGroup, as functions on elements (testable without the component).

const SIZE_PROPS = ['height', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] as const

const timers = new WeakMap<HTMLElement, { stop: () => void }>()

export const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const EASE = 'var(--mfg-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)))'

/** The gap of the flow the element sits in, which opens and closes with it (a negative top margin while it is folded). */
export function flowGap(el: HTMLElement): number {
  const parent = el.parentElement
  if (!parent) return 0
  const cs = getComputedStyle(parent)
  if (!/flex|grid/.test(cs.display)) return 0
  const column = cs.display.includes('flex') ? /^column/.test(cs.flexDirection) : true
  if (!column) return 0
  const gap = parseFloat(cs.rowGap)
  return Number.isFinite(gap) ? gap : 0
}

function clear(el: HTMLElement, props: readonly string[]) {
  for (const p of props) el.style.removeProperty(kebab(p))
}
const kebab = (p: string) => p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

function transitionList(ms: number, props: readonly string[]): string {
  return props.map((p) => `${kebab(p)} ${ms}ms ${EASE}`).join(', ')
}

function finishLater(el: HTMLElement, ms: number, done: () => void) {
  timers.get(el)?.stop()
  let over = false
  const end = () => {
    if (over) return
    over = true
    clearTimeout(t)
    el.removeEventListener('transitionend', onEnd)
    timers.delete(el)
    done()
  }
  const onEnd = (e: Event) => {
    if (e.target === el && (e as TransitionEvent).propertyName === 'opacity') end()
  }
  const t = setTimeout(end, ms + 40)
  el.addEventListener('transitionend', onEnd)
  timers.set(el, { stop: () => { over = true; clearTimeout(t); el.removeEventListener('transitionend', onEnd) } })
}

export function cancelMotion(el: HTMLElement) {
  timers.get(el)?.stop()
  timers.delete(el)
}

const FOLD_PROPS = [...SIZE_PROPS, 'marginTop', 'opacity', 'overflow', 'transition', 'minHeight', 'pointerEvents', 'boxSizing'] as const

/** Folded: no height, no padding, no border, the gap taken back, transparent. */
function fold(el: HTMLElement, gap: number) {
  const s = el.style
  s.boxSizing = 'border-box'
  s.overflow = 'hidden'
  s.minHeight = '0'
  s.height = '0px'
  s.paddingTop = '0px'
  s.paddingBottom = '0px'
  s.borderTopWidth = '0px'
  s.borderBottomWidth = '0px'
  s.marginTop = `${-gap}px`
  s.opacity = '0'
}

// ── List mode: the room opens and closes (height, padding, border, the gap), the others follow the flow. ──

export function listBeforeEnter(el: HTMLElement) {
  cancelMotion(el)
  if (reducedMotion()) return
  // The parent is not known yet (the element is inserted after this hook): the gap is read in `listEnter`; fold with no gap here.
  fold(el, 0)
  el.style.pointerEvents = 'none'
}

export function listEnter(el: HTMLElement, ms: number, done: () => void) {
  if (reducedMotion()) {
    clear(el, FOLD_PROPS)
    return done()
  }
  const gap = flowGap(el)
  // Measure the natural size: lift the fold for a moment (nothing is painted in between).
  clear(el, [...SIZE_PROPS, 'marginTop', 'minHeight'])
  el.style.opacity = '0'
  const natural = el.getBoundingClientRect().height
  const cs = getComputedStyle(el)
  const target = { paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, borderTopWidth: cs.borderTopWidth, borderBottomWidth: cs.borderBottomWidth }
  fold(el, gap)
  void el.offsetHeight
  el.style.transition = transitionList(ms, [...SIZE_PROPS, 'marginTop', 'opacity'])
  el.style.height = `${natural}px`
  el.style.marginTop = '0px'
  el.style.opacity = '1'
  Object.assign(el.style, target)
  finishLater(el, ms, () => {
    clear(el, FOLD_PROPS)
    done()
  })
}

export function listLeave(el: HTMLElement, ms: number, done: () => void) {
  cancelMotion(el)
  if (reducedMotion()) return done()
  const gap = flowGap(el)
  const rect = el.getBoundingClientRect()
  const s = el.style
  s.boxSizing = 'border-box'
  s.height = `${rect.height}px`
  s.overflow = 'hidden'
  s.minHeight = '0'
  s.pointerEvents = 'none'
  void el.offsetHeight
  s.transition = transitionList(ms, [...SIZE_PROPS, 'marginTop', 'opacity'])
  s.height = '0px'
  s.paddingTop = '0px'
  s.paddingBottom = '0px'
  s.borderTopWidth = '0px'
  s.borderBottomWidth = '0px'
  s.marginTop = `${-gap}px`
  s.opacity = '0'
  finishLater(el, ms, done)
}

// ── Grid mode: a leaver is taken out of the flow where it stood and fades; the others glide (Vue's FLIP, `mfg-move`). ──

const GRID_PROPS = ['opacity', 'transform', 'transition', 'pointerEvents', 'position', 'left', 'top', 'width', 'height', 'margin', 'boxSizing'] as const

export function gridBeforeEnter(el: HTMLElement) {
  cancelMotion(el)
  if (reducedMotion()) return
  el.style.opacity = '0'
  el.style.transform = 'scale(0.97)'
}

export function gridEnter(el: HTMLElement, ms: number, done: () => void) {
  if (reducedMotion()) {
    clear(el, GRID_PROPS)
    return done()
  }
  void el.offsetHeight
  el.style.transition = transitionList(ms, ['opacity', 'transform'])
  el.style.opacity = '1'
  el.style.transform = 'none'
  finishLater(el, ms, () => {
    clear(el, GRID_PROPS)
    done()
  })
}

export function gridLeave(el: HTMLElement, ms: number, done: () => void) {
  cancelMotion(el)
  if (reducedMotion()) return done()
  const s = el.style
  // Where it stands, in its offset parent: the container is `position: relative` (`mfg--grid`).
  const left = el.offsetLeft
  const top = el.offsetTop
  const { width, height } = el.getBoundingClientRect()
  s.boxSizing = 'border-box'
  s.position = 'absolute'
  s.margin = '0'
  s.left = `${left}px`
  s.top = `${top}px`
  s.width = `${width}px`
  s.height = `${height}px`
  s.pointerEvents = 'none'
  void el.offsetHeight
  s.transition = transitionList(ms, ['opacity', 'transform'])
  s.opacity = '0'
  s.transform = 'scale(0.97)'
  finishLater(el, ms, done)
}

export function resetMotion(node: Element) {
  const el = node as HTMLElement
  cancelMotion(el)
  clear(el, [...FOLD_PROPS, ...GRID_PROPS])
}
