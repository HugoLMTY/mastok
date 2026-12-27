import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createSpace, type Space, type SpacePage } from 'gesture-os/space'
import { MSpacePage, MSPACE_TEXTS_EN } from '../src/space'

// The corner grip of a window on a touch screen: Mastok's own arc (MResizeHandle), a drawing only. happy-dom does not evaluate
// `(pointer: coarse)` in CSS, so what shows with a finger or a mouse is checked in a browser.

let apps: Apps<any>
let space: Space | null = null
let wrappers: VueWrapper[] = []

const VIEW = { width: 1000, height: 700 }
vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.height : 0 })

beforeEach(() => {
  apps = createApps()
  space = null
  document.body.innerHTML = '<div id="host"></div>'
  apps.register({ id: 'clock', name: 'Clock', mount: () => ({ unmount: () => {} }) } as any)
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  space?.destroy()
  apps.destroy()
})

const PAGE: SpacePage = {
  v: 1,
  elements: [{ id: 'a', kind: 'window', app: 'clock', width: 300, height: 200, at: { to: 'page', corner: 'top-left', x: 20, y: 20 } }],
}
const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }
async function page(profile: any = 'desktop') {
  space = createSpace({ page: PAGE, profile, view: VIEW, apps })
  space.on('commit', (e) => space!.setPage(e.page))
  const w = mount(MSpacePage as any, {
    props: { space, drawer: false, texts: MSPACE_TEXTS_EN },
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: false, 'transition-group': false } },
  }) as VueWrapper<any>
  wrappers.push(w)
  await settle()
  return w
}
const grip = (w: VueWrapper<any>) => w.find('[data-gos-space="a"] .msp-grip').element as HTMLElement

describe('the corner grip of a window', () => {
  it('is the arc of MResizeHandle, not an arrow icon', async () => {
    const w = await page()
    expect(grip(w).querySelector('.m-resize .m-resize__arc path')).not.toBeNull()
    expect(grip(w).querySelectorAll('svg')).toHaveLength(1)
  })

  it('is a drawing: inert, not focusable, with the one name of the page texts', async () => {
    const w = await page()
    expect(grip(w).hasAttribute('inert')).toBe(true)
    const handle = grip(w).querySelector('.m-resize')!
    expect(handle.getAttribute('aria-label')).toBe('Resize Clock')
    expect(handle.getAttribute('aria-keyshortcuts')).toBeNull()
    expect(w.findAll('[aria-label="Resize Clock"]')).toHaveLength(1)
  })

  it('is off while the window is maximised, and the same node comes back', async () => {
    const w = await page()
    const handle = grip(w).querySelector('.m-resize')
    expect(grip(w).hasAttribute('data-msp-off')).toBe(false)
    space!.max('a')
    await settle()
    expect(grip(w).hasAttribute('data-msp-off')).toBe(true)
    space!.max('a')
    await settle()
    expect(grip(w).hasAttribute('data-msp-off')).toBe(false)
    expect(grip(w).querySelector('.m-resize')).toBe(handle)
  })

  it('is off on a profile whose windows cannot be resized', async () => {
    const w = await page('phone')
    expect(space!.can('resize', 'a')).toBe(false)
    expect(grip(w).hasAttribute('data-msp-off')).toBe(true)
  })
})
