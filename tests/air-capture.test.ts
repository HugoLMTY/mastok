import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createLayout, type Layout } from 'gesture-os/layout'
import { createPanels, type Panels } from 'gesture-os/panels'
import { panelsKey } from 'gesture-os/panels/vue'
import { createSpace, type Space } from 'gesture-os/space'
import { MLayout } from '../src/layout'
import { MSpaceDrawer } from '../src/space'
import teardown from './fixtures/teardown.json'

/*
  An air pointer (`createAirPointer`) sends synthetic events: `setPointerCapture` refuses its id with `NotFoundError`. It
  keeps the press on the pressed element itself, so a drag must go on with the `pointermove`s that element gets.
*/

let wrappers: VueWrapper<any>[] = []
let layout: Layout | null = null
let panels: Panels | null = null
let space: Space | null = null

function refuseCapture() {
  const capture = vi.fn(() => { throw new DOMException('no such pointer', 'NotFoundError') })
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { value: capture, configurable: true, writable: true })
  return capture
}
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'setPointerCapture')

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout?.destroy()
  panels?.destroy()
  space?.destroy()
  layout = panels = space = null
  document.body.innerHTML = ''
  if (original) Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', original)
  else delete (HTMLElement.prototype as { setPointerCapture?: unknown }).setPointerCapture
  vi.restoreAllMocks()
})

const send = async (el: Element, type: string, y: number) => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9500, pointerType: 'mouse', button: 0, clientX: 100, clientY: y }))
  await nextTick()
}

describe('a pointer whose capture is refused', () => {
  it('still pulls the bottom sheet closed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const host = document.createElement('div')
    document.body.appendChild(host)
    panels = createPanels({ autosave: false })
    layout = createLayout(host, teardown, { mode: 'vue3d', narrow: true, panels, state: () => ({}) })
    const w = mount(MLayout as any, { props: { layout }, slots: { 'panel-layers': () => h('p', 'layers') }, global: { provide: { [panelsKey as symbol]: panels } }, attachTo: host }) as VueWrapper<any>
    wrappers.push(w)
    await nextTick()
    panels.get('layers')!.show()
    await nextTick()
    await nextTick()
    const grab = w.find('.ml-sheet__grab').element
    const capture = refuseCapture()

    await send(grab, 'pointerdown', 400)
    expect(capture).toHaveBeenCalled()
    await send(grab, 'pointermove', 460)
    expect(w.find('.ml-sheet').classes()).toContain('is-dragging')
    await send(grab, 'pointermove', 700)
    await send(grab, 'pointerup', 700)
    await nextTick()
    expect(w.find('.ml-sheet').classes()).not.toContain('is-dragging')
    expect(panels.get('layers')!.state.visible).toBe(false)
  })

  it('still pulls the drawer open, and a click lost off the handle does not eat the next one', async () => {
    space = createSpace({ page: { v: 1, elements: [] } })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const w = mount(MSpaceDrawer as any, { props: { space }, attachTo: host }) as VueWrapper<any>
    wrappers.push(w)
    await nextTick()
    const handle = w.find('.msp-drawer__handle')
    Object.defineProperty(w.find('.msp-drawer__sheet').element, 'offsetHeight', { value: 400, configurable: true })
    const capture = refuseCapture()

    await send(handle.element, 'pointerdown', 500)
    expect(capture).toHaveBeenCalled()
    await send(handle.element, 'pointermove', 100)
    expect(w.find('.msp-drawer').classes()).toContain('msp-drawer--dragging')
    await send(handle.element, 'pointerup', 100)
    expect(w.find('.msp-drawer').classes()).toContain('msp-drawer--open')
    // no click follows: the release was not over the handle. The next press must count.
    await send(handle.element, 'pointerdown', 100)
    await send(handle.element, 'pointerup', 100)
    await handle.trigger('click')
    expect(w.find('.msp-drawer').classes()).not.toContain('msp-drawer--open')
  })
})
