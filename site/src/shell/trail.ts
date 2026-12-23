// Wires the breadcrumb to the browser: one trail per tab, in sessionStorage, never in the address.
import { shallowRef, watch } from 'vue'
import { hrefOf } from './registry'
import { parse, route, type Route } from './route'
import { parseTrail, stepTrail, type TrailState } from './trail-core'

const KEY = 'mastok.docs.trail'

/** The canonical path of a route: `null` for the home page, `undefined` for a page that does not exist. */
function pathOf(at: Route) {
  if (at.view === 'home') return null
  if (at.view === 'missing') return undefined
  return hrefOf(at.view === 'component' ? at.page : at.type).slice(2)
}

function read() {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

function write({ trail, ahead }: TrailState) {
  try {
    if (trail.length || ahead.length) sessionStorage.setItem(KEY, JSON.stringify({ trail, ahead }))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Private mode: the trail lives in memory.
  }
}

export const trail = shallowRef<TrailState>(parseTrail(read(), (path) => !!pathOf(parse(`#/${path}`))))

function step(follow: boolean) {
  const path = pathOf(route.value)
  if (path === undefined) return
  trail.value = stepTrail(trail.value, path, follow)
  write(trail.value)
}

/** The hash of the in-page link just pressed: the next page, if it is that one, continues the trail. */
let pending: string | undefined

document.addEventListener(
  'click',
  (event) => {
    pending = undefined
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const a = (event.target as Element).closest?.('a')
    // Not an SVG `<a>`, which has no `hash`.
    if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== '_self') || !a.hash.startsWith('#/')) return
    if (a.href.split('#')[0] !== location.href.split('#')[0]) return
    if (a.closest('.s-main') && !a.closest('[data-trail-jump]')) pending = a.hash
  },
  true,
)

watch(route, () => {
  const follow = pending !== undefined && pending === location.hash
  pending = undefined
  step(follow)
})

step(false)
