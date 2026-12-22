import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { providePanels } from 'gesture-os/panels/vue'
import type { Panels, PanelPlace } from 'gesture-os/panels'
import { MFloat } from '../src'

/** A place the test moves by hand: the page's side of a panel that leaves its window. */
function fakePlace(zone: string) {
  const host = document.createElement('div')
  host.id = 'page-zone'
  document.body.appendChild(host)
  const subs = new Set<() => void>()
  let out = false
  const place: PanelPlace & { set(o: boolean): void } = {
    zone,
    get el() { return out ? host : null },
    get out() { return out },
    can: () => true,
    grab: () => null,
    home: () => { place.set(false); return true },
    on(fn) { subs.add(fn); return () => subs.delete(fn) },
    set(o: boolean) { out = o; subs.forEach((f) => f()) },
  }
  return { place, host }
}

let wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

/** The app: provides the controller (with a place when `fake` is given), holds a host and a float with a counter inside. */
function setup(props: Record<string, unknown>, fake?: ReturnType<typeof fakePlace>) {
  let panels!: Panels
  const Counter = defineComponent({
    setup() {
      const n = ref(0)
      return () => h('button', { class: 'counter', onClick: () => n.value++ }, `n=${n.value}`)
    },
  })
  const App = defineComponent({
    setup() {
      panels = providePanels({ autosave: false, ...(fake ? { place: () => fake.place } : {}) })
      return () => h('div', { class: 'host' }, [h(MFloat as never, { id: 'p', title: 'Layers', ...props }, { default: () => h(Counter) })])
    },
  })
  const w = mount(App, { attachTo: document.body })
  wrappers.push(w)
  return { w, panels }
}

const root = () => document.querySelector<HTMLElement>('.m-float')!

describe('MFloat place', () => {
  it('without place the DOM is the one it always had: a single root in its parent, no new attribute', async () => {
    const { w } = setup({})
    await nextTick()
    expect(w.element.className).toBe('host')
    expect(root().parentElement).toBe(w.element)
    expect(root().hasAttribute('data-gos-out')).toBe(false)
    expect(root().querySelector('[data-gos-handle]')).toBeNull()
    expect(w.element.firstElementChild).toBe(root())
    expect(w.element.childNodes[0]).toBe(root())
  })

  it('hands the prop to the panel definition', () => {
    for (const place of ['page', 'view'] as const) {
      const fake = fakePlace('panel:p')
      const { panels, w } = setup({ place }, fake)
      expect(panels.get('p')!.def.place).toBe(place)
      w.unmount()
      wrappers = []
    }
    const { panels } = setup({})
    expect(panels.get('p')!.def.place).toBeUndefined()
  })

  it('draws the same node in the place while out, and back in its parent after', async () => {
    const fake = fakePlace('panel:p')
    const { w } = setup({ place: 'page' }, fake)
    await nextTick()
    const el = root()
    const parent = el.parentElement!
    expect(parent).toBe(w.element)
    expect(el.querySelector('button[aria-pressed]')).not.toBeNull() // the pin button

    fake.place.set(true)
    await nextTick()
    await nextTick()
    expect(root()).toBe(el)
    expect(el.parentElement).toBe(fake.host)
    expect(el.hasAttribute('data-gos-out')).toBe(true)
    expect(el.querySelector('.m-float__bar')!.hasAttribute('data-gos-handle')).toBe(true)
    expect(el.querySelector('button[aria-pressed]')).toBeNull()

    fake.place.set(false)
    await nextTick()
    await nextTick()
    expect(root()).toBe(el)
    expect(el.parentElement).toBe(parent)
    expect(el.hasAttribute('data-gos-out')).toBe(false)
    expect(el.querySelector('.m-float__bar')!.hasAttribute('data-gos-handle')).toBe(false)
    expect(el.querySelector('button[aria-pressed]')).not.toBeNull()
  })

  it('keeps the content\'s own state through the round trip', async () => {
    const fake = fakePlace('panel:p')
    setup({ place: 'page' }, fake)
    await nextTick()
    const counter = () => document.querySelector<HTMLButtonElement>('.counter')!
    const node = counter()
    counter().click(); counter().click()
    await nextTick()
    expect(counter().textContent).toBe('n=2')

    fake.place.set(true)
    await nextTick(); await nextTick()
    expect(counter()).toBe(node)
    expect(fake.host.contains(node)).toBe(true)
    counter().click()
    await nextTick()
    expect(counter().textContent).toBe('n=3')

    fake.place.set(false)
    await nextTick(); await nextTick()
    expect(counter()).toBe(node)
    expect(counter().textContent).toBe('n=3')
  })

  it('collapses and closes while out', async () => {
    const fake = fakePlace('panel:p')
    const { panels, w } = setup({ place: 'page' }, fake)
    await nextTick()
    fake.place.set(true)
    await nextTick(); await nextTick()
    const collapse = root().querySelector<HTMLButtonElement>('button[aria-expanded]')!
    collapse.click()
    await nextTick()
    expect(root().hasAttribute('data-gos-collapsed')).toBe(true)
    root().querySelector<HTMLButtonElement>('.m-float__actions > button:last-of-type')!.click() // ✕
    await new Promise((r) => setTimeout(r, 30))
    await nextTick()
    expect(panels.get('p')!.state.visible).toBe(false)
    expect(document.querySelector('.m-float')).toBeNull()
    expect(w.element.querySelector('.m-float')).toBeNull()
  })
})
