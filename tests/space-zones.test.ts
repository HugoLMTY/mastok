import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, provide, type App } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createLayout } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { createSpace, type Space, type SpacePage } from 'gesture-os/space'
import { MSpacePage } from '../src/space'
import { MLayout } from '../src/layout'
import { createMastok } from '../src/locale'

let apps: Apps<any>
let space: Space | null = null
let wrappers: VueWrapper[] = []
let warn: ReturnType<typeof vi.spyOn>
const unmounts: Array<() => void> = []

const Glyph = defineComponent({ props: { size: Number, strokeWidth: Number }, render: () => h('i', { class: 'glyph' }) })
const VIEW = { width: 1000, height: 700 }
// happy-dom has no layout: the stage reads the size of its host from `clientWidth` / `clientHeight`.
vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.height : 0 })

/** The application draws a node as a zone `dock` of its own: in its element, or in the one the page gives while it is out. */
function registerDock(id: string, name: string) {
  apps.register({
    id,
    name,
    icon: 'wrench',
    mount(el: HTMLElement, ctx: any) {
      const dock = document.createElement('nav')
      dock.className = `dock-${id}`
      el.appendChild(dock)
      const place = ctx.place('dock')
      const arrange = () => {
        const target = place.el ?? el
        if (dock.parentNode !== target) target.appendChild(dock)
      }
      const off = place.on(arrange)
      arrange()
      ;(el as any).__place = place
      return { unmount() { off(); dock.remove() } }
    },
  } as any)
}

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  apps = createApps()
  space = null
  document.body.innerHTML = '<div id="host"></div>'
  registerDock('tools', 'Outils')
  registerDock('other', 'Autre')
})
afterEach(() => {
  warn.mockRestore()
  unmounts.splice(0).forEach((f) => f())
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  space?.destroy()
  apps.destroy()
})

const win = (id: string, app: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  id, kind: 'window' as const, app, width: 300, height: 200, at: { to: 'page' as const, corner: 'top-left' as const, x, y }, ...extra,
})
const zone = (id: string, owner: string, width: number | null, height: number | null) => ({
  id, kind: 'zone' as const, owner, zone: 'dock', width, height, at: { to: 'page' as const, corner: 'top-left' as const, x: 400, y: 400 },
})
const PAGE: SpacePage = { v: 1, elements: [win('a', 'tools', 20, 20), win('b', 'other', 500, 20)] }

function make(page: SpacePage = PAGE, profile: any = 'desktop'): Space {
  space = createSpace({ page, profile, view: VIEW, apps })
  space.on('commit', (e) => space!.setPage(e.page))
  return space
}
const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }
function draw(props: Record<string, unknown> = {}, slots: Record<string, any> = {}, global: Record<string, any> = {}) {
  const w = mount(MSpacePage as any, {
    props: { space, ...props },
    slots,
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: false, 'transition-group': false }, ...global },
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const node = (w: VueWrapper<any>, id: string) => w.find(`[data-gos-space="${id}"]`).element as HTMLElement
const dockOf = (id: string) => document.querySelector(`.dock-${id}`) as HTMLElement
const RECT = { x: 40, y: 160, width: 120, height: 40 }
/** Takes the zone `dock` of window `a` out of it: a grab, a move far beyond the 48 px that hold it in, and a drop (or not). */
async function takeOut(drop = true) {
  const g = space!.grabZone('a', 'dock', { at: { x: 60, y: 180 }, rect: RECT, pointer: '1', layer: 'page' })!
  expect(g).toBeTruthy()
  g.move({ x: 60, y: 480 })
  await settle()
  if (drop) { g.drop(); await settle() }
  return g
}

describe('MSpacePage: the frame of a zone taken out of its window', () => {
  it('draws a languette, a body that is the application\'s and a button, and gives the node of the application to the body', async () => {
    make()
    const w = draw()
    await settle()
    const mine = dockOf('tools')
    expect(node(w, 'a').contains(mine)).toBe(true)
    const g = await takeOut(false)
    const z = w.find('.msp-zone')
    expect(z.exists()).toBe(true)
    expect(z.attributes('data-gos-kind')).toBe('zone')
    expect(z.attributes('data-gos-grab')).toBe('detach')
    const tab = z.find('.msp-zone__tab')
    const body = z.find('.msp-zone__body')
    expect(tab.exists() && body.exists()).toBe(true)
    expect(body.attributes('data-gos-no-grab')).toBeDefined()
    // the languette is the stage's handle; neither the body nor the button is
    expect(tab.attributes('data-gos-handle')).toBeDefined()
    expect(body.attributes('data-gos-handle')).toBeUndefined()
    expect(z.find('.msp-zone__home').attributes('data-gos-handle')).toBeUndefined()
    expect(body.element.contains(dockOf('tools'))).toBe(true)
    expect(dockOf('tools')).toBe(mine)
    // mastok puts nothing of its own in the body, and no glass on it
    expect(body.element.children).toHaveLength(1)
    expect(tab.find('svg circle').exists()).toBe(true)
    g.drop()
    await settle()
    // dropped: it stays
    expect(w.find('.msp-zone').exists()).toBe(true)
    expect(w.find('.msp-zone__body').element.contains(dockOf('tools'))).toBe(true)
    expect(warn).not.toHaveBeenCalled()
  })

  it('puts it back with the button, whose label names the window', async () => {
    make()
    const w = draw()
    await settle()
    await takeOut()
    const btn = w.find('.msp-zone__btn')
    expect(btn.attributes('aria-label')).toBe('Remettre dans Outils')
    expect(btn.attributes('data-gos-no-grab')).toBeDefined()
    expect(btn.attributes('disabled')).toBeUndefined()
    await btn.trigger('click')
    await settle()
    expect(w.find('.msp-zone').exists()).toBe(false)
    expect(node(w, 'a').querySelector('.msp-body')!.contains(dockOf('tools'))).toBe(true)
    expect(space!.page.elements.some((e) => e.kind === 'zone')).toBe(false)
  })

  it('says the name of the window in English', async () => {
    make()
    const w = draw({}, {}, { plugins: [createMastok({ locale: 'en' })] })
    await settle()
    await takeOut()
    expect(w.find('.msp-zone__btn').attributes('aria-label')).toBe('Put back in Outils')
  })

  it('names the window by the title it was given', async () => {
    make({ v: 1, elements: [win('a', 'tools', 20, 20, { options: { title: 'Dessin' } })] })
    const w = draw()
    await settle()
    await takeOut()
    expect(w.find('.msp-zone__btn').attributes('aria-label')).toBe('Remettre dans Dessin')
  })

  it('does not offer the button where the profile does not let the page edit (the wall)', async () => {
    make({ v: 1, elements: [win('a', 'tools', 20, 20), zone('z', 'a', 200, 56)] }, 'wall')
    const w = draw()
    await settle()
    const btn = w.find('.msp-zone__btn')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('disabled')).toBeDefined()
    expect(btn.classes()).toContain('msp-zone__btn--off')
    expect(btn.attributes('tabindex')).toBe('-1')
  })

  it('is a row (`x`) for a wide rectangle and a column (`y`) for a tall one, with the glyph that goes with it', async () => {
    make({ v: 1, elements: [win('a', 'tools', 20, 20), zone('z', 'a', 300, 56), zone('y', 'a', 56, 300)] })
    const w = draw()
    await settle()
    expect(node(w, 'z').getAttribute('data-msp-axis')).toBe('x')
    expect(node(w, 'y').getAttribute('data-msp-axis')).toBe('y')
    const circles = (id: string) => [...node(w, id).querySelectorAll('.msp-zone__tab circle')].map((c) => `${c.getAttribute('cx')},${c.getAttribute('cy')}`)
    expect(circles('z')).toContain('9,12') // grip-vertical
    expect(circles('y')).toContain('12,9') // grip-horizontal
  })

  it('replaces the content of the languette with the slot zone, which can send the zone home', async () => {
    make()
    const seen: any[] = []
    const w = draw({}, {
      zone: (a: any) => { seen.push(a); return h('button', { class: 'mine', onClick: a.home }, a.zone.zone) },
    })
    await settle()
    await takeOut()
    const tab = w.find('.msp-zone__tab')
    expect(tab.find('.mine').text()).toBe('dock')
    expect(tab.find('svg').exists()).toBe(false)
    expect(seen.at(-1).canHome).toBe(true)
    expect(seen.at(-1).placed.id).toBe(seen.at(-1).zone.id)
    await tab.find('.mine').trigger('click')
    await settle()
    expect(w.find('.msp-zone').exists()).toBe(false)
  })

  it('leaves the node of a window the same object when a zone of it goes out and comes back', async () => {
    make()
    const w = draw()
    await settle()
    const before = node(w, 'a')
    const body = before.querySelector('.msp-body')
    await takeOut()
    expect(node(w, 'a')).toBe(before)
    await w.find('.msp-zone__btn').trigger('click')
    await settle()
    expect(node(w, 'a')).toBe(before)
    expect(before.querySelector('.msp-body')).toBe(body)
    expect(warn).not.toHaveBeenCalled()
  })

  it('says when dropping now puts the zone back, on the zone and on its window', async () => {
    make()
    const w = draw()
    await settle()
    await takeOut()
    const zid = space!.page.elements.find((e) => e.kind === 'zone')!.id
    const held = space!.grab(zid, { at: { x: 410, y: 410 }, pointer: '2' })!
    // as far as the window's own rectangle: within 16 px of it, the grab says it would go home
    const r = space!.rectOf('a')!
    const z = space!.rectOf(zid)!
    held.move({ x: 410 + (r.x + 10 - z.x), y: 410 + (r.y + 10 - z.y) })
    await settle()
    expect(node(w, zid).hasAttribute('data-gos-attach')).toBe(true)
    expect(node(w, 'a').hasAttribute('data-gos-attach')).toBe(true)
    held.cancel()
    await settle()
    expect(node(w, 'a').hasAttribute('data-gos-attach')).toBe(false)
  })
})

/** The real thing: the application draws an `MLayout` with a dock that may leave, in a window of the page. */
describe('MLayout in a window of MSpacePage', () => {
  const SPEC = {
    version: 1,
    zones: { bottom: { kind: 'dock', side: 'bottom', label: 'Outils', place: 'page', items: ['pencil', 'eraser'] } },
    items: {
      pencil: { type: 'action', icon: 'pencil', label: 'Crayon' },
      eraser: { type: 'action', icon: 'eraser', label: 'Gomme' },
    },
  }
  beforeEach(() => {
    apps.register({
      id: 'draw',
      name: 'Dessin',
      icon: 'pencil',
      mount(el: HTMLElement, ctx: any) {
        const host = document.createElement('div')
        host.style.cssText = 'position:relative;width:100%;height:100%'
        el.appendChild(host)
        const layout = createLayout(host, SPEC, { place: ctx.place, narrow: false })
        const app: App = createApp(defineComponent({
          setup() {
            provide(layoutKey, layout)
            return () => h(MLayout as any, { layout, icons: () => Glyph })
          },
        }))
        app.mount(host)
        unmounts.push(() => layout.destroy())
        return { unmount() { app.unmount(); layout.destroy(); host.remove() } }
      },
    } as any)
  })

  it('takes the zone out by its handle, draws it in the frame, and puts it back with the button', async () => {
    make({ v: 1, elements: [win('a', 'draw', 20, 20)] })
    const w = draw()
    await settle()
    const stage = w.find('.msp__stage').element as HTMLElement
    const zoneEl = () => document.querySelector('[data-ml-zone="bottom"]') as HTMLElement
    const before = zoneEl()
    ;(before as any).__mark = 1
    const grip = before.querySelector('[data-ml-grip]') as HTMLButtonElement
    expect(grip).toBeTruthy()
    expect(grip.getAttribute('aria-label')).toBe('Sortir outils de la fenêtre')
    expect(node(w, 'a').contains(before)).toBe(true)

    const ev = (type: string, x: number, y: number, target: Element = stage) => {
      const e = new Event(type, { bubbles: true, cancelable: true })
      Object.assign(e, { button: 0, pointerId: 3, pointerType: 'mouse', clientX: x, clientY: y })
      target.dispatchEvent(e)
      return e
    }
    // happy-dom has no layout: every rectangle is 0 x 0, so the press is "at" the origin and the zone sticks out as soon as it moves 48 px
    const down = ev('pointerdown', 60, 180, grip)
    expect(down.defaultPrevented).toBe(true)
    ev('pointermove', 60, 300)
    ev('pointermove', 60, 480)
    await settle()
    const frame = w.find('.msp-zone')
    expect(frame.exists()).toBe(true)
    expect(zoneEl()).toBe(before)
    expect((zoneEl() as any).__mark).toBe(1)
    expect(frame.find('.msp-zone__body').element.contains(zoneEl())).toBe(true)
    expect(node(w, 'a').contains(zoneEl())).toBe(false)
    expect(zoneEl().querySelector('[data-ml-grip]')).toBeNull()
    expect(zoneEl().closest('.ml-place')!.classList.contains('ml-place--out')).toBe(true)

    ev('pointerup', 60, 480)
    await settle()
    expect(w.find('.msp-zone').exists()).toBe(true)
    expect(frame.find('.msp-zone__body').element.contains(zoneEl())).toBe(true)

    await w.find('.msp-zone__btn').trigger('click')
    await settle()
    expect(w.find('.msp-zone').exists()).toBe(false)
    expect(zoneEl()).toBe(before)
    expect(node(w, 'a').querySelector('.msp-body')!.contains(zoneEl())).toBe(true)
    expect(zoneEl().querySelector('[data-ml-grip]')).not.toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('has no handle in a profile where the page does not let a zone out (the wall)', async () => {
    make({ v: 1, elements: [win('a', 'draw', 20, 20)] }, 'wall')
    draw()
    await settle()
    expect(document.querySelector('[data-ml-zone="bottom"]')).not.toBeNull()
    expect(document.querySelector('[data-ml-grip]')).toBeNull()
  })
})
