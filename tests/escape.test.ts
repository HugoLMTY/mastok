import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPanels, markOpener, type Panels } from 'gesture-os/panels'
import { panelsKey, usePanelOpener, vPanelOpener } from 'gesture-os/panels/vue'
import { MFloat, markFloatOpener, useFloatOpener, vFloatOpener } from '../src'

let panels: Panels
let wrappers: VueWrapper[] = []
const original = Object.getOwnPropertyDescriptors(HTMLElement.prototype)
let clock = 1000

beforeEach(() => {
  panels = createPanels({ autosave: false })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 200 })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 100 })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  panels.destroy()
  document.body.innerHTML = ''
  for (const k of ['offsetWidth', 'offsetHeight'] as const)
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

/** One press of Escape, `gap` ms after the previous one (the ladder reads `timeStamp`). */
function esc(gap = 100, target: EventTarget = document.body) {
  clock += gap
  const ev = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
  Object.defineProperty(ev, 'timeStamp', { value: clock })
  target.dispatchEvent(ev)
}

/** Three windows: `plain`, `again` (reopenable), `opened` (its button marked `v-float-opener`), each shown while its flag is set. */
function view() {
  const shown = { plain: ref(true), again: ref(true), opened: ref(true) }
  const closed: string[] = []
  const win = (id: string, extra: Record<string, unknown> = {}) =>
    shown[id as keyof typeof shown].value
      ? h(
          MFloat as never,
          {
            id,
            title: id,
            ...extra,
            onClose: () => {
              closed.push(id)
              shown[id as keyof typeof shown].value = false
            },
          },
          { default: () => 'content' },
        )
      : null
  const View = defineComponent({
    setup: () => () => [
      withDirectives(h('button', { class: 'opener' }, 'open'), [[vFloatOpener, 'opened']]),
      win('plain'),
      win('again', { reopenable: true }),
      win('opened'),
    ],
  })
  const w = mount(View, { global: { provide: { [panelsKey as symbol]: panels } }, attachTo: hostIn() })
  wrappers.push(w)
  return { w, shown, closed }
}

describe('MFloat and Escape', () => {
  it('the opener helpers are gesture-os under Mastok names', () => {
    expect(vFloatOpener).toBe(vPanelOpener)
    expect(useFloatOpener).toBe(usePanelOpener)
    expect(markFloatOpener).toBe(markOpener)
  })

  it('twice collapses every window (v-model:open follows), three times closes the reopenable ones with `close`', async () => {
    const { w, shown, closed } = view()
    await nextTick()
    esc(1000)
    await nextTick()
    expect(['plain', 'again', 'opened'].map((id) => panels.get(id)!.state.collapsed)).toEqual([false, false, false])
    esc()
    await nextTick()
    expect(['plain', 'again', 'opened'].map((id) => panels.get(id)!.state.collapsed)).toEqual([true, true, true])
    const opens = w.findAllComponents(MFloat as never).map((c) => (c as VueWrapper).emitted('update:open')?.at(-1))
    expect(opens).toEqual([[false], [false], [false]])
    esc()
    await nextTick()
    expect(closed.sort()).toEqual(['again', 'opened'])
    expect(shown.plain.value).toBe(true)
    expect(panels.get('plain')!.state.visible).toBe(true)
    expect(w.findAllComponents(MFloat as never)).toHaveLength(1)
  })

  it('a slow third press, or a field, does not close', async () => {
    const { closed } = view()
    await nextTick()
    esc(1000)
    esc()
    esc(800)
    await nextTick()
    expect(closed).toEqual([])
    const input = document.createElement('input')
    document.body.appendChild(input)
    esc(1000)
    esc()
    esc(100, input)
    await nextTick()
    expect(closed).toEqual([])
  })

  it('collapsible false: the double Escape, the double tap and Enter leave it expanded', async () => {
    const View = defineComponent({
      setup: () => () => h(MFloat as never, { id: 'ask', title: 'Delete?', collapsible: false }, { default: () => 'sure?' }),
    })
    const w = mount(View, { global: { provide: { [panelsKey as symbol]: panels } }, attachTo: hostIn() })
    wrappers.push(w)
    await nextTick()
    esc(1000)
    esc()
    await nextTick()
    expect(panels.get('ask')!.state.collapsed).toBe(false)
    const bar = w.find('.m-float__bar')
    await bar.trigger('keydown', { key: 'Enter' })
    expect(panels.get('ask')!.state.collapsed).toBe(false)
    expect(w.find('[aria-label*="Replier"], [aria-label*="Collapse"]').exists()).toBe(false)
    panels.get('ask')!.collapse()
    expect(panels.get('ask')!.state.collapsed).toBe(true) // the app still can
  })
})
