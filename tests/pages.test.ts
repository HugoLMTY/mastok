import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPages, type PageDef, type Pages } from 'gesture-os/pages'
import { pagesKey, providePages } from 'gesture-os/pages/vue'
import { MPages, MPagesNav, MPAGES_DEFAULT_TEXTS, provideMPagesTexts } from '../src/pages'
import { provideMLayoutIcons } from '../src/layout'

const FIVE: PageDef[] = [
  { id: 'home', name: 'Maison', icon: 'house' },
  { id: 'media', name: 'Musique', icon: 'music' },
  { id: 'clock', name: 'Horloge' },
  { id: 'play', name: 'Jeu', icon: 'sparkles' },
  { id: 'waves', name: 'Vagues' },
]

let pages: Pages
let wrappers: VueWrapper[] = []
beforeEach(() => {
  pages = createPages({ pages: FIVE })
  document.body.innerHTML = '<div id="host"></div>'
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  pages.destroy()
})

function track(props: Record<string, unknown> = {}, seen: string[] = []) {
  const w = mount(MPages as any, {
    props: { pages, ...props },
    slots: {
      default: (s: { page: PageDef; index: number; active: boolean }) => {
        seen.push(s.page.id)
        return h('p', { class: 'content', 'data-active': String(s.active) }, `${s.index}:${s.page.id}`)
      },
    },
    attachTo: document.getElementById('host')!,
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const sections = (w: VueWrapper<any>) => w.findAll('.mpg__page')
const bar = (props: Record<string, unknown> = {}, slots: Record<string, any> = {}) => {
  const w = mount(MPagesNav as any, { props: { pages, ...props }, slots, attachTo: document.getElementById('host')! }) as VueWrapper<any>
  wrappers.push(w)
  return w
}

describe('MPages', () => {
  it('draws every page through the default slot with its page, rank and active flag', () => {
    const w = track()
    expect(sections(w).map((s) => s.attributes('data-mpg-page'))).toEqual(FIVE.map((p) => p.id))
    expect(w.findAll('.content').map((c) => c.text())).toEqual(['0:home', '1:media', '2:clock', '3:play', '4:waves'])
    expect(w.findAll('.content').map((c) => c.attributes('data-active'))).toEqual(['true', 'false', 'false', 'false', 'false'])
    expect(sections(w)[1]!.attributes('aria-label')).toBe('Musique')
  })

  it('active follows pages.go, and the track moves by whole pages', async () => {
    const w = track()
    const trackEl = () => w.find('.mpg__track').attributes('style') ?? ''
    expect(trackEl()).toContain('translate3d(0%')
    pages.go('clock')
    await nextTick()
    expect(w.findAll('.content').map((c) => c.attributes('data-active'))).toEqual(['false', 'false', 'true', 'false', 'false'])
    expect(trackEl()).toContain('translate3d(-200%')
  })

  it('axis y moves the track vertically', async () => {
    const w = track({ axis: 'y' })
    pages.go('media')
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(0, -100%')
    expect(w.classes()).toContain('mpg--y')
  })

  it('the pages off screen are inert, the current one is not', async () => {
    const w = track()
    const inert = () => sections(w).map((s) => s.attributes('inert') !== undefined)
    expect(inert()).toEqual([false, true, true, true, true])
    pages.go('play')
    await nextTick()
    expect(inert()).toEqual([true, true, true, false, true])
  })

  it('keepMounted false mounts the current page and its two neighbours only', async () => {
    const seen: string[] = []
    const w = track({ keepMounted: false }, seen)
    expect(w.findAll('.content').map((c) => c.text())).toEqual(['0:home', '1:media'])
    pages.go('clock')
    await nextTick()
    expect(w.findAll('.content').map((c) => c.text())).toEqual(['1:media', '2:clock', '3:play'])
    expect(sections(w).length).toBe(5)
  })

  it('the offset follows dragTo, and there is no glide while it is pulled', async () => {
    const w = track()
    pages.go('media')
    await nextTick()
    pages.beginDrag()
    pages.dragTo(0.25)
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-125%')
    expect(w.classes()).toContain('mpg--drag')
    const shown = () => sections(w).map((s) => s.classes().includes('mpg__page--shown'))
    expect(shown()).toEqual([false, true, true, false, false])      // the current page and the one the pull brings in
    pages.dragTo(-0.5)
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-50%')
    expect(shown()).toEqual([true, true, false, false, false])
    pages.endDrag({ cancel: true })
    await nextTick()
    expect(w.classes()).not.toContain('mpg--drag')
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-100%')
  })

  it('a drag released past the share changes page', async () => {
    const w = track()
    pages.beginDrag()
    pages.dragTo(0.6)
    pages.endDrag()
    await nextTick()
    expect(pages.current).toBe('media')
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-100%')
  })

  it('a page that goes before the current one settles the track with no glide', async () => {
    const w = track()
    pages.go('clock')
    await nextTick()
    pages.setPages(FIVE.filter((p) => p.id !== 'home'))
    await nextTick()
    expect(pages.current).toBe('clock')
    expect(w.classes()).toContain('mpg--still')
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-100%')
    expect(w.findAll('.content').map((c) => c.attributes('data-active'))).toEqual(['false', 'true', 'false', 'false'])
  })

  it('a page that comes in or leaves after the current one changes nothing for the track', async () => {
    const w = track()
    const before = w.find('.mpg__track').attributes('style')
    pages.setPages([...FIVE, { id: 'extra', name: 'Extra' }])
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toBe(before)
    expect(sections(w).length).toBe(6)
    pages.setPages(FIVE)
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toBe(before)
  })

  it('the shown page that goes away is replaced by one that fades in', async () => {
    const w = track()
    pages.go('media')
    await nextTick()
    pages.setPages(FIVE.filter((p) => p.id !== 'media'))
    await nextTick()
    expect(pages.current).toBe('clock')
    const clock = () => sections(w).find((s) => s.attributes('data-mpg-page') === 'clock')!
    expect(clock().classes()).toContain('mpg__page--fade')
    expect(w.classes()).toContain('mpg--still')                      // it takes the place, the track does not travel
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-100%')
    await clock().trigger('animationend')
    expect(clock().classes()).not.toContain('mpg__page--fade')
  })

  it('the last page, shown, that goes away: the one before fades in and the track does not glide over the empty room', async () => {
    const w = track()
    pages.go('waves')
    await nextTick()
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-400%')
    pages.setPages(FIVE.filter((p) => p.id !== 'waves'))
    await nextTick()
    expect(pages.current).toBe('play')
    expect(w.classes()).toContain('mpg--still')
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(-300%')
    expect(sections(w).find((s) => s.attributes('data-mpg-page') === 'play')!.classes()).toContain('mpg__page--fade')
  })

  it('a list that changes while the track is pulled ends the pull and settles', async () => {
    const w = track()
    pages.beginDrag()
    pages.dragTo(0.3)
    await nextTick()
    pages.setPages(FIVE.filter((p) => p.id !== 'clock'))
    await nextTick()
    expect(w.classes()).not.toContain('mpg--drag')
    expect(w.classes()).toContain('mpg--still')
    expect(w.find('.mpg__track').attributes('style')).toContain('translate3d(0%')
  })

  it('the duration is the prop, in the variable', () => {
    const w = track({ ms: 300 })
    expect(w.attributes('style')).toContain('--mpg-ms: 300ms')
  })

  it('uses the controller providePages gave, and exposes el and pages', () => {
    const Child = defineComponent({
      setup: () => () => h(MPages as any, null, { default: (s: any) => h('i', { class: 'c' }, s.page.id) }),
    })
    const Parent = defineComponent({
      setup() {
        providePages({ pages: [{ id: 'a' }, { id: 'b' }] })
        return () => h(Child)
      },
    })
    const w = mount(Parent, { attachTo: document.getElementById('host')! })
    wrappers.push(w as any)
    expect(w.findAll('.c').map((c) => c.text())).toEqual(['a', 'b'])
    const inner = w.findComponent(MPages as any) as VueWrapper<any>
    expect(inner.vm.el).toBeInstanceOf(HTMLElement)
    expect(typeof inner.vm.pages.go).toBe('function')
  })

  it('the pager turns a pointer drag into a change of page, and pager false does not', async () => {
    const w = track()
    const el = w.element as HTMLElement
    Object.defineProperty(el, 'clientWidth', { value: 400, configurable: true })
    const fire = (type: string, x: number) =>
      window.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 0, button: 0, isPrimary: true }))
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    fire('pointermove', 280)
    fire('pointermove', 100)
    await nextTick()
    expect(pages.drag.active).toBe(true)
    fire('pointerup', 100)
    await nextTick()
    expect(pages.current).toBe('media')

    // cancelDrag() gives up a pull that is on, and one that has not started yet
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    fire('pointermove', 280)
    fire('pointermove', 100)
    expect(pages.drag.active).toBe(true)
    w.vm.cancelDrag()
    expect(pages.drag.active).toBe(false)
    fire('pointerup', 100)
    expect(pages.current).toBe('media')
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    w.vm.cancelDrag()
    fire('pointermove', 100)
    expect(pages.drag.active).toBe(false)
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    fire('pointermove', 280)
    fire('pointermove', 100)
    expect(pages.drag.active).toBe(true)                             // the pager is still there after a cancel
    fire('pointerup', 100)
    expect(pages.current).toBe('clock')

    wrappers.pop()!.unmount()
    const off = track({ pager: false })
    off.element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    expect(pages.drag.active).toBe(false)
  })
})

describe('MPagesNav', () => {
  it('has one button per page shown, the current one marked, and a name for each', () => {
    const w = bar()
    const btns = w.findAll('button')
    expect(btns.length).toBe(5)
    expect(btns.map((b) => b.attributes('aria-current'))).toEqual(['page', undefined, undefined, undefined, undefined])
    expect(btns[0]!.attributes('aria-label')).toBe('Aller à Maison')
    expect(w.find('nav').attributes('aria-label')).toBe('Pages')
    expect(btns.every((b) => b.attributes('type') === 'button')).toBe(true)
  })

  it('a click goes to the page and restarts the idle timer', async () => {
    const touch = vi.spyOn(pages, 'touch')
    const w = bar()
    await w.findAll('button')[2]!.trigger('click')
    expect(pages.current).toBe('clock')
    expect(touch).toHaveBeenCalled()
    expect(w.findAll('button').map((b) => b.attributes('aria-current'))).toEqual([undefined, undefined, 'page', undefined, undefined])
  })

  it('shows the initials when the page has no icon or the icon is unknown', () => {
    const Icon = defineComponent({ props: { size: Number, strokeWidth: Number }, setup: () => () => h('svg', { class: 'ic' }) })
    const w = bar({ icons: (n: string) => (n === 'house' ? Icon : undefined) })
    const btns = w.findAll('button')
    expect(btns[0]!.find('.ic').exists()).toBe(true)
    expect(btns[1]!.find('.ic').exists()).toBe(false)
    expect(btns[1]!.text()).toBe('MU') // `music` has no component
    expect(btns[2]!.text()).toBe('HO')
    expect(btns[4]!.text()).toBe('VA')
  })

  it('takes the icons of provideMLayoutIcons', () => {
    const Icon = defineComponent({ props: { size: Number, strokeWidth: Number }, setup: () => () => h('svg', { class: 'ic' }) })
    const Root = defineComponent({
      setup() {
        provideMLayoutIcons(() => Icon)
        return () => h(MPagesNav as any, { pages })
      },
    })
    const w = mount(Root, { attachTo: document.getElementById('host')! })
    wrappers.push(w as any)
    expect(w.findAll('.ic').length).toBe(3)
  })

  it('a page that is off has no button, and one that comes back does', async () => {
    const w = bar()
    pages.setPages(FIVE.map((p) => (p.id === 'clock' ? { ...p, on: false } : p)))
    await nextTick()
    expect(w.findAll('button').map((b) => b.attributes('data-mpg-nav'))).toEqual(['home', 'media', 'play', 'waves'])
    pages.setPages(FIVE)
    await nextTick()
    expect(w.findAll('button').length).toBe(5)
  })

  it('the slot icon gets the page and whether it is active', () => {
    const w = bar({}, { icon: (s: { page: PageDef; active: boolean }) => h('b', { class: 'mine' }, `${s.page.id}:${s.active}`) })
    expect(w.findAll('.mine').map((b) => b.text())).toEqual(['home:true', 'media:false', 'clock:false', 'play:false', 'waves:false'])
  })

  it('provided and own texts replace the default ones', () => {
    expect(MPAGES_DEFAULT_TEXTS.go).toBe('Aller à {name}')
    const Root = defineComponent({
      setup() {
        provideMPagesTexts({ label: 'Pages of the wall', go: 'Go to {name}' })
        return () => h(MPagesNav as any, { pages })
      },
    })
    const w = mount(Root, { attachTo: document.getElementById('host')! })
    wrappers.push(w as any)
    expect(w.find('nav').attributes('aria-label')).toBe('Pages of the wall')
    expect(w.findAll('button')[1]!.attributes('aria-label')).toBe('Go to Musique')
    const own = bar({ texts: { go: 'Open {name}' } })
    expect(own.findAll('button')[0]!.attributes('aria-label')).toBe('Open Maison')
    expect(own.find('nav').attributes('aria-label')).toBe('Pages')
  })

  it('works with the provided controller too', () => {
    const w = mount(MPagesNav as any, { global: { provide: { [pagesKey as symbol]: pages } }, attachTo: document.getElementById('host')! })
    wrappers.push(w as any)
    expect(w.findAll('button').length).toBe(5)
  })
})
