import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPanels, markObstacle, type Panels } from 'gesture-os/panels'
import { panelsKey, usePanelObstacle, vPanelObstacle } from 'gesture-os/panels/vue'
import { MFloat, markFloatObstacle, useFloatObstacle, vFloatObstacle } from '../src'

let panels: Panels
let wrappers: VueWrapper[] = []
const original = Object.getOwnPropertyDescriptors(HTMLElement.prototype)
// The bottom bar of a view: 600 × 60 at (100, 500) in an 800 × 600 host at the page's corner.
const BAR = { left: 100, top: 500, width: 600, height: 60 }

beforeEach(() => {
  panels = createPanels({ autosave: false })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 200 })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 100 })
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value(this: HTMLElement) {
      const b = this.classList.contains('bar') ? BAR : { left: 0, top: 0, width: 0, height: 0 }
      return { ...b, x: b.left, y: b.top, right: b.left + b.width, bottom: b.top + b.height, toJSON: () => b }
    },
  })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  panels.destroy()
  document.body.innerHTML = ''
  for (const k of ['offsetWidth', 'offsetHeight', 'getBoundingClientRect'] as const)
    Object.defineProperty(HTMLElement.prototype, k, original[k] ?? { configurable: true, value: undefined })
})

function hostIn() {
  const host = document.createElement('div')
  Object.defineProperty(host, 'clientWidth', { value: 800 })
  Object.defineProperty(host, 'clientHeight', { value: 600 })
  document.body.appendChild(host)
  panels.setHost(host)
  return host
}

/** A view with a bottom bar marked `v-float-obstacle` (`marked` false: not an obstacle) and one window. */
function view(marked = ref<boolean | { gap?: number; snap?: boolean }>(true)) {
  const View = defineComponent({
    setup: () => () => [
      withDirectives(h('nav', { class: 'bar' }), [[vFloatObstacle, marked.value]]),
      h(MFloat as never, { id: 'w', title: 'Windy' }, { default: () => 'content' }),
    ],
  })
  const w = mount(View, { global: { provide: { [panelsKey as symbol]: panels } }, attachTo: hostIn() })
  wrappers.push(w)
  return { w, marked, panel: () => panels.get('w')! }
}

describe('MFloat obstacles', () => {
  it('are gesture-os obstacles under Mastok names', () => {
    expect(vFloatObstacle).toBe(vPanelObstacle)
    expect(useFloatObstacle).toBe(usePanelObstacle)
    expect(markFloatObstacle).toBe(markObstacle)
  })

  it('v-float-obstacle: no window over the element, and it goes back once the element is no obstacle', async () => {
    const { marked, panel } = view(ref(false))
    await nextTick()
    panel().moveTo(300, 420)
    expect(panel().rect.y).toBe(420)
    marked.value = true
    await nextTick()
    expect(panels.obstacles.get(panels.obstacles.keys().next().value!)?.rect).toEqual({ x: 100, y: 500, width: 600, height: 60 })
    expect([panel().rect.x, panel().rect.y]).toEqual([300, 392]) // 8 px above the bar
    marked.value = false
    await nextTick()
    expect(panels.obstacles.size).toBe(0)
    expect(panel().rect.y).toBe(420)
  })

  it('options: the gap, and no magnet with snap false', async () => {
    const { marked, panel } = view(ref({ gap: 16 }))
    await nextTick()
    panel().moveTo(300, 420)
    expect(panel().rect.y).toBe(384)
    // Dropped 10 px above, 6 px off the bar's left edge: stuck to it and lined up.
    panel().moveTo(106, 374, { snap: true })
    expect([panel().rect.x, panel().rect.y]).toEqual([100, 384])
    marked.value = { gap: 16, snap: false }
    await nextTick()
    panel().moveTo(106, 374, { snap: true })
    expect([panel().rect.x, panel().rect.y]).toEqual([106, 374])
  })

  it('a key step into the element bumps the window like the host edge, refused with reason obstacle', async () => {
    const { w, panel } = view()
    await nextTick()
    panel().moveTo(300, 392)
    panel().moveBy(0, 16, { source: 'key' })
    await nextTick()
    const float = w.findComponent(MFloat as never) as VueWrapper<any>
    expect(float.attributes('data-mf-bump')).toBe('bottom')
    expect(float.emitted('refused')!.at(-1)![0]).toMatchObject({ kind: 'move', edge: 'bottom', reason: 'obstacle', granted: 0 })
    expect(panel().rect.y).toBe(392)
  })

  it('the element leaving the page unmarks it', async () => {
    const shown = ref(true)
    const View = defineComponent({
      setup: () => () => [
        shown.value ? withDirectives(h('nav', { class: 'bar' }), [[vFloatObstacle]]) : null,
        h(MFloat as never, { id: 'w', title: 'Windy' }, { default: () => 'content' }),
      ],
    })
    wrappers.push(mount(View, { global: { provide: { [panelsKey as symbol]: panels } }, attachTo: hostIn() }))
    await nextTick()
    expect(panels.obstacles.size).toBe(1)
    shown.value = false
    await nextTick()
    expect(panels.obstacles.size).toBe(0)
  })
})
