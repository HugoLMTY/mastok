import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type Apps } from 'gesture-os/apps'
import { createSpace, resolveSpaceProfile, SPACE_PROFILES, type Space, type SpacePage } from 'gesture-os/space'
import { MSpaceDrawer, MSpacePage, MSPACE_TEXTS_EN, MSPACE_TEXTS_FR, provideSpace, useSpace } from '../src/space'
import { createMastok } from '../src/locale'

let apps: Apps<any>
let space: Space | null = null
let wrappers: VueWrapper[] = []
let drawn: string[] = []

const VIEW = { width: 1000, height: 700 }
// happy-dom has no layout: the stage reads the size of its host from `clientWidth` / `clientHeight`.
const sizes = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get')
const heights = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get')
sizes.mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
heights.mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.height : 0 })

beforeEach(() => {
  apps = createApps()
  space = null
  drawn = []
  document.body.innerHTML = '<div id="host"></div>'
  for (const [id, name, icon] of [['clock', 'Horloge', 'clock'], ['notes', 'Notes', 'file-text'], ['sky', 'Ciel', 'cloud']] as const) {
    apps.register({
      id,
      name,
      icon,
      mount(el: HTMLElement) {
        const d = document.createElement('i')
        d.className = `app-${id}`
        el.appendChild(d)
        drawn.push(`${id}:mount`)
        return { unmount: () => { d.remove(); drawn.push(`${id}:unmount`) } }
      },
    } as any)
  }
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  space?.destroy()
  apps.destroy()
  vi.useRealTimers()
})

const win = (id: string, app: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  id, kind: 'window' as const, app, width: 300, height: 200, at: { to: 'page' as const, corner: 'top-left' as const, x, y }, ...extra,
})
const control = (id: string, name: string, x = 8, y = 8) => ({
  id, kind: 'control' as const, control: name, width: null, height: null, at: { to: 'view' as const, corner: 'bottom-left' as const, x, y },
})
const PAGE: SpacePage = { v: 1, elements: [win('a', 'clock', 20, 20), win('b', 'notes', 340, 20), win('c', 'sky', 20, 240)] }

/** A space whose commits are applied at once, as an app that keeps the page would. */
function make(page: SpacePage = PAGE, profile: any = 'desktop'): Space {
  space = createSpace({ page, profile, view: VIEW, apps })
  space.on('commit', (e) => space!.setPage(e.page))
  return space
}
const settle = async () => { await flushPromises(); await nextTick(); await flushPromises() }
function page(props: Record<string, unknown> = {}, slots: Record<string, any> = {}, global: Record<string, any> = {}) {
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
const bar = (w: VueWrapper<any>, id: string) => node(w, id).querySelector('.msp-bar') as HTMLElement
const btn = (el: Element, label: RegExp) => [...el.querySelectorAll('button')].find((b) => label.test(b.getAttribute('aria-label') ?? ''))!

describe('the frame of a window', () => {
  it('draws one frame per window, with its name and its two buttons', async () => {
    make()
    const w = page()
    await settle()
    for (const [id, name] of [['a', 'Horloge'], ['b', 'Notes'], ['c', 'Ciel']] as [string, string][]) {
      expect(bar(w, id).querySelector('.msp-bar__title')!.textContent).toBe(name)
      expect(btn(bar(w, id), /^Agrandir/)).toBeTruthy()
      expect(btn(bar(w, id), new RegExp(`^Fermer ${name}$`))).toBeTruthy()
    }
    // the application is mounted in the body the stage gives it
    expect(w.find('[data-gos-space="a"] .msp-body .app-clock').exists()).toBe(true)
    // the buttons start no grab
    expect(btn(bar(w, 'a'), /^Fermer/).hasAttribute('data-gos-no-grab')).toBe(true)
  })

  it('uses the window title option, then the definition name, and a Lucide window without a registry', async () => {
    make({ v: 1, elements: [win('a', 'clock', 20, 20, { options: { title: 'Paris' } })] })
    const w = page()
    await settle()
    expect(bar(w, 'a').querySelector('.msp-bar__title')!.textContent).toBe('Paris')
    w.unmount()
    space!.destroy()
    space = createSpace({ page: { v: 1, elements: [win('z', 'unknown', 20, 20)] }, view: VIEW })
    const bare = page()
    await settle()
    expect(bar(bare, 'z').querySelector('.msp-bar__title')!.textContent).toBe('unknown')
    expect(bar(bare, 'z').querySelector('.msp-bar__glyph svg')).toBeTruthy()
  })

  it('closes and maximises through the controller, and the app receives commit', async () => {
    const s = make()
    const commits: string[] = []
    s.on('commit', (e) => commits.push(`${e.reason}:${e.id}`))
    const w = page()
    await settle()
    btn(bar(w, 'b'), /^Agrandir/).click()
    await settle()
    expect(commits).toContain('max:b')
    expect(s.page.elements.find((e) => e.id === 'b')).toMatchObject({ max: true })
    expect(btn(bar(w, 'b'), /^Rétablir/)).toBeTruthy()
    btn(bar(w, 'c'), /^Fermer/).click()
    await settle()
    expect(commits).toContain('close:c')
    expect(s.page.elements.some((e) => e.id === 'c')).toBe(false)
    expect(w.find('[data-gos-space="c"]').exists()).toBe(false)
  })

  it('does not offer maximise when the controller would refuse it, and keeps its place', async () => {
    make(PAGE, resolveSpaceProfile('desktop', { edit: 'none' }))
    const w = page()
    await settle()
    const max = btn(bar(w, 'a'), /^Agrandir/)
    expect(max.disabled).toBe(true)
    expect(max.classList.contains('msp-bar__btn--off')).toBe(true)
    expect(max.getAttribute('aria-hidden')).toBe('true')
    expect(max.isConnected).toBe(true)
    expect(space!.can('max', 'a')).toBe(false)
  })

  it('hides the close button with closable=false', async () => {
    make()
    const w = page({ closable: false })
    await settle()
    expect(btn(bar(w, 'a'), /^Fermer/)).toBeUndefined()
  })

  it('draws no bar with frame=false', async () => {
    make()
    const w = page({ frame: false })
    await settle()
    expect(w.find('.msp--bare').exists()).toBe(true)
    expect(w.findAll('.msp-bar button')).toHaveLength(0)
    expect(w.find('[data-gos-space="a"] .msp-body .app-clock').exists()).toBe(true)
  })

  it('has the slots bar, title, actions, paused and window', async () => {
    make()
    const w = page({}, {
      title: ({ window: x }: any) => `T-${x.id}`,
      actions: () => h('button', { class: 'extra', type: 'button' }, 'x'),
      window: ({ window: x }: any) => h('i', { class: 'veil' }, x.id),
    })
    await settle()
    expect(bar(w, 'a').querySelector('.msp-bar__title')!.textContent).toBe('T-a')
    expect(bar(w, 'a').querySelectorAll('.extra')).toHaveLength(1)
    // the extra button is before the default ones
    const labels = [...bar(w, 'a').querySelectorAll('.msp-bar__actions > button')].map((b) => b.className)
    expect(labels[0]).toBe('extra')
    expect(node(w, 'a').querySelector('.msp-over .veil')!.textContent).toBe('a')
    w.unmount()
    const w2 = page({}, { bar: ({ window: x, front }: any) => h('b', { class: 'mine' }, `${x.id}:${front}`) })
    await settle()
    expect(bar(w2, 'c').querySelector('.mine')).toBeTruthy()
    expect(bar(w2, 'c').querySelectorAll('button')).toHaveLength(0)
  })
})

describe('what the stage owns stays', () => {
  it('keeps the DOM element of a window when the order, the profile and the size change', async () => {
    const s = make()
    const w = page()
    await settle()
    const before = ['a', 'b', 'c'].map((id) => node(w, id))
    const bodies = ['a', 'b', 'c'].map((id) => node(w, id).querySelector('.msp-body'))
    const order = [...w.find('.msp__stage').element.children]
    s.raise('a')
    await settle()
    s.setProfile('tablet')
    await settle()
    s.setProfile('phone')
    await settle()
    s.setProfile('desktop')
    s.resizeTo('b', { width: 400, height: 260 })
    await settle()
    s.max('c', true)
    await settle()
    expect(['a', 'b', 'c'].map((id) => node(w, id))).toEqual(before)
    before.forEach((el, i) => expect(node(w, ['a', 'b', 'c'][i]!)).toBe(el))
    ;['a', 'b', 'c'].forEach((id, i) => expect(node(w, id).querySelector('.msp-body')).toBe(bodies[i]))
    // never reordered
    expect([...w.find('.msp__stage').element.children]).toEqual(order)
    // the application was mounted once per window
    expect(drawn.filter((d) => d.endsWith(':mount'))).toHaveLength(3)
    expect(drawn.filter((d) => d.endsWith(':unmount'))).toHaveLength(0)
  })

  it('marks the front window, the maximised one and the paused ones', async () => {
    const s = make(PAGE, resolveSpaceProfile('desktop', { animated: 1, mounted: 2 }))
    const w = page()
    await settle()
    // c is last in the list: in front and animated; b is frozen; a is not mounted
    expect(node(w, 'c').hasAttribute('data-msp-front')).toBe(true)
    expect(node(w, 'b').hasAttribute('data-msp-front')).toBe(false)
    expect(node(w, 'c').getAttribute('data-gos-mount')).toBe('animated')
    expect(node(w, 'b').getAttribute('data-gos-mount')).toBe('frozen')
    expect(node(w, 'a').getAttribute('data-gos-mount')).toBe('unmounted')
    s.raise('a')
    await settle()
    expect(node(w, 'a').hasAttribute('data-msp-front')).toBe(true)
    expect(node(w, 'c').hasAttribute('data-msp-front')).toBe(false)
  })

  it('shows the Paused chip on a frozen window, and the thumbnail on an unmounted one', async () => {
    apps.register({
      id: 'photo',
      name: 'Photo',
      mount(el: HTMLElement) { return { unmount() { el.textContent = '' }, thumbnail: () => 'data:image/png;base64,AAAA' } },
    } as any)
    make({ v: 1, elements: [win('a', 'photo', 20, 20), win('b', 'notes', 340, 20), win('c', 'sky', 20, 240)] }, resolveSpaceProfile('desktop', { animated: 1, mounted: 2 }))
    const w = page()
    await settle()
    const chip = (id: string) => node(w, id).querySelector('.msp-chip')!
    expect(chip('b').textContent).toContain('En pause')
    expect(chip('c').textContent).toBe('')
    expect(chip('a').textContent).toContain('En pause')
    // the window that is not mounted: a thumbnail if there is one, else the glyph of its application
    space!.raise('a')
    space!.raise('b')
    await settle()
    const unmounted = ['a', 'b', 'c'].find((id) => node(w, id).getAttribute('data-gos-mount') === 'unmounted')!
    expect(unmounted).toBeTruthy()
    if (!node(w, unmounted).hasAttribute('data-gos-thumb')) expect(node(w, unmounted).querySelector('.msp-away__glyph')).toBeTruthy()
  })

  it('has a custom paused chip slot', async () => {
    make(PAGE, resolveSpaceProfile('desktop', { animated: 1, mounted: 3 }))
    const w = page({}, { paused: () => h('em', { class: 'sleeping' }, 'zzz') })
    await settle()
    expect(node(w, 'a').querySelector('.msp-chip .sleeping')!.textContent).toBe('zzz')
    expect(node(w, 'c').querySelector('.msp-chip .sleeping')).toBeNull()
  })

  it('leaves a ghost of a closed window for 200 ms', async () => {
    vi.useFakeTimers()
    const s = make()
    const w = page()
    await settle()
    expect(w.findAll('.msp-ghost')).toHaveLength(0)
    s.close('b')
    await settle()
    expect(w.find('[data-gos-space="b"]').exists()).toBe(false)
    expect(w.findAll('.msp-ghost')).toHaveLength(1)
    expect(w.find('.msp-ghost .msp-bar__title').text()).toBe('Notes')
    vi.advanceTimersByTime(400)
    await nextTick()
    expect(w.findAll('.msp-ghost')).toHaveLength(0)
  })

  it('makes no ghost under reduced motion', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    const s = make()
    const w = page()
    await settle()
    s.close('b')
    await settle()
    expect(w.findAll('.msp-ghost')).toHaveLength(0)
    vi.unstubAllGlobals()
    sizes.mockImplementation(function (this: HTMLElement) { return this.classList?.contains('msp__stage') ? VIEW.width : 0 })
  })

  it('marks what a grab is stuck to', async () => {
    const s = make()
    const w = page()
    await settle()
    // a drag that ends against another window's side: the controller tells `to`, the page marks the target
    const g = s.grab('b', { at: { x: 400, y: 30 } })!
    g.move({ x: 400 - 10, y: 30 + 6 })
    await settle()
    const targets = space!.grabs()[0]?.to ?? []
    for (const id of ['a', 'c']) expect(node(w, id).hasAttribute('data-msp-target')).toBe(targets.includes(id))
    expect(node(w, 'b').hasAttribute('data-gos-grab')).toBe(true)
    g.cancel()
    await settle()
    expect(node(w, 'a').hasAttribute('data-msp-target')).toBe(false)
  })
})

describe('the controls of the page', () => {
  const CONTROLS: SpacePage = {
    v: 1,
    elements: [win('a', 'clock', 20, 20), win('b', 'notes', 340, 20), control('n', 'windows', 8, 8), control('l', 'layout', 200, 8), control('p', 'add', 500, 8), control('u', 'mystery', 600, 8)],
  }
  const ctl = (w: VueWrapper<any>, id: string) => node(w, id).querySelector('.msp-ctl') as HTMLElement

  it('draws windows, layout and add, and nothing for an unknown name', async () => {
    make(CONTROLS)
    const w = page()
    await settle()
    expect(ctl(w, 'n').querySelector('.msp-ctl__label')!.textContent).toBe('2 fenêtres')
    expect(ctl(w, 'n').querySelector('button')!.getAttribute('aria-label')).toBe('Fenêtres')
    expect(ctl(w, 'l').querySelectorAll('input[type=radio]')).toHaveLength(2)
    expect(ctl(w, 'p').querySelector('button')!.getAttribute('aria-label')).toBe('Ajouter une application')
    expect(ctl(w, 'u').children).toHaveLength(0)
    expect(ctl(w, 'u').textContent).toBe('')
  })

  it('says 1 fenêtre in the singular', async () => {
    make({ v: 1, elements: [win('a', 'clock', 20, 20), control('n', 'windows')] })
    const w = page()
    await settle()
    expect(ctl(w, 'n').querySelector('.msp-ctl__label')!.textContent).toBe('1 fenêtre')
  })

  it('lists the windows in a panel, brings one forward, closes one', async () => {
    const s = make(CONTROLS)
    const refused = vi.fn()
    s.on('refused', refused)
    const w = page()
    await settle()
    ctl(w, 'n').querySelector('button')!.click()
    await settle()
    const items = w.findAll('.msp-pop__item')
    expect(items.map((i) => i.find('.msp-pop__name').text())).toEqual(['Notes', 'Horloge'])
    // the front window is marked, a press on another brings it forward
    expect(items[0]!.find('.msp-pop__main').attributes('aria-current')).toBe('true')
    await items[1]!.find('.msp-pop__main').trigger('click')
    await settle()
    expect(s.page.elements.filter((e) => e.kind === 'window').at(-1)!.id).toBe('a')
    expect(w.find('.msp-pop').exists()).toBe(false)
    // a plain press says nothing refused
    expect(refused).not.toHaveBeenCalled()
  })

  it('switches between Auto and Perso through the controller, read on the page', async () => {
    const s = make({ ...CONTROLS, layouts: { desktop: CONTROLS.elements } })
    const w = page()
    await settle()
    const radios = () => [...ctl(w, 'l').querySelectorAll<HTMLInputElement>('input')]
    expect(radios().map((r) => r.checked)).toEqual([false, true])
    radios()[0]!.checked = true
    radios()[0]!.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(s.page.layouts?.desktop).toBeUndefined()
    expect(radios().map((r) => r.checked)).toEqual([true, false])
    radios()[1]!.checked = true
    radios()[1]!.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(s.page.layouts?.desktop).toBeTruthy()
    expect(radios().map((r) => r.checked)).toEqual([false, true])
  })

  it('opens an application from the add list', async () => {
    const s = make(CONTROLS)
    const w = page()
    await settle()
    ctl(w, 'p').querySelector('button')!.click()
    await settle()
    const names = w.findAll('.msp-pop__name').map((n) => n.text())
    expect(names).toEqual(['Horloge', 'Notes', 'Ciel'])
    await w.findAll('.msp-pop__main')[2]!.trigger('click')
    await settle()
    const wins = s.page.elements.filter((e) => e.kind === 'window')
    expect(wins).toHaveLength(3)
    expect(wins.at(-1)).toMatchObject({ app: 'sky' })
    expect(w.find('.msp-pop').exists()).toBe(false)
  })

  it('draws nothing for add without a registry', async () => {
    space = createSpace({ page: { v: 1, elements: [control('p', 'add')] }, view: VIEW })
    const w = page()
    await settle()
    expect(ctl(w, 'p').children).toHaveLength(0)
  })

  it('draws a control with the slot control, with the control and its placed element', async () => {
    make(CONTROLS)
    const w = page({}, { control: ({ control: c, placed }: any) => (c.control === 'mystery' ? h('span', { class: 'mine' }, `${c.id}:${placed?.id}`) : undefined) })
    await settle()
    expect(ctl(w, 'u').querySelector('.mine')!.textContent).toBe('u:u')
    // the slot decides for every control: it gave nothing for the others, so the defaults are drawn
    expect(ctl(w, 'n').querySelector('.msp-ctl__label')).toBeTruthy()
  })

  it('draws a zone only with the slot zone', async () => {
    make({ v: 1, elements: [win('a', 'clock', 20, 20), { id: 'z', kind: 'zone', owner: 'a', zone: 'dock', width: 100, height: 40, at: { to: 'element', id: 'a', side: 'bottom', align: 'center', gap: 8, offset: 0 } }] })
    const w = page({}, { zone: ({ zone }: any) => h('span', { class: 'z' }, zone.zone) })
    await settle()
    expect(node(w, 'z').querySelector('.z')!.textContent).toBe('dock')
    w.unmount()
    const bare = page()
    await settle()
    expect(node(bare, 'z').textContent).toBe('')
  })
})

describe('the drawer', () => {
  const PHONE: SpacePage = { v: 1, elements: [win('a', 'clock', 0, 0), win('b', 'notes', 0, 0), win('c', 'sky', 0, 0)] }

  it('is put on a stack layout, with a card per window and the shown one marked', async () => {
    make(PHONE, 'phone')
    const w = page()
    await settle()
    expect(w.find('.msp-drawer').exists()).toBe(true)
    const cards = w.findAll('.msp-card__main')
    expect(cards.map((c) => c.find('.msp-card__name').text())).toEqual(['Ciel', 'Notes', 'Horloge'])
    expect(cards[0]!.attributes('aria-current')).toBe('true')
    expect(cards[1]!.attributes('aria-current')).toBeUndefined()
    const handle = w.find('.msp-drawer__handle')
    expect(handle.element.tagName).toBe('BUTTON')
    expect(handle.attributes('aria-expanded')).toBe('false')
  })

  it('is absent on a desktop with drawer auto, and present with drawer true', async () => {
    make(PHONE, 'desktop')
    const w = page()
    await settle()
    expect(w.find('.msp-drawer').exists()).toBe(false)
    w.unmount()
    const w2 = page({ drawer: true })
    await settle()
    expect(w2.find('.msp-drawer').exists()).toBe(true)
    w2.unmount()
    space!.setProfile('phone')
    const w3 = page({ drawer: false })
    await settle()
    expect(w3.find('.msp-drawer').exists()).toBe(false)
  })

  it('opens and closes by its handle, says it, raises a window by a card and closes', async () => {
    const s = make(PHONE, 'phone')
    const w = page()
    await settle()
    await w.find('.msp-drawer__handle').trigger('click')
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('true')
    expect(w.emitted('drawer')).toEqual([[{ open: true }]])
    await w.findAll('.msp-card__main')[2]!.trigger('click')
    await settle()
    expect(s.page.elements.at(-1)!.id).toBe('a')
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('false')
    expect(w.emitted('drawer')!.at(-1)).toEqual([{ open: false }])
    expect(w.findAll('.msp-card__main')[0]!.attributes('aria-current')).toBe('true')
    expect(w.findAll('.msp-card__main')[0]!.find('.msp-card__name').text()).toBe('Horloge')
  })

  it('closes by the veil and by Escape in the drawer only, and by the exposed methods', async () => {
    make(PHONE, 'phone')
    const w = page()
    await settle()
    ;(w.vm as any).openDrawer()
    await settle()
    expect(w.find('.msp-drawer__veil').exists()).toBe(true)
    await w.find('.msp-drawer__veil').trigger('click')
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('false')
    ;(w.vm as any).openDrawer()
    await settle()
    // a key pressed outside the drawer is none of its business (and the page reads no global key)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('true')
    await w.find('.msp-drawer__panel').trigger('keydown', { key: 'Escape' })
    await settle()
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('false')
    ;(w.vm as any).openDrawer()
    ;(w.vm as any).closeDrawer()
    await settle()
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('false')
  })

  it('closes a window from its card and opens an application from the plus card', async () => {
    const s = make(PHONE, 'phone')
    const w = page()
    await settle()
    ;(w.vm as any).openDrawer()
    await settle()
    await w.findAll('.msp-card__close')[1]!.trigger('click')
    await settle()
    expect(s.page.elements.map((e) => e.id)).toEqual(['a', 'c'])
    expect(w.findAll('.msp-card__main')).toHaveLength(2)
    await w.find('.msp-card--add').trigger('click')
    await settle()
    expect(w.findAll('.msp-card--app').map((c) => c.find('.msp-card__name').text())).toEqual(['Horloge', 'Notes', 'Ciel'])
    await w.findAll('.msp-card--app')[1]!.trigger('click')
    await settle()
    expect(s.page.elements.at(-1)).toMatchObject({ app: 'notes' })
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('false')
  })

  it('is opened by the windows control instead of a list', async () => {
    make({ v: 1, elements: [...PHONE.elements, control('n', 'windows', 8, 60)] }, 'phone')
    const w = page()
    await settle()
    node(w, 'n').querySelector<HTMLButtonElement>('.msp-ctl button')!.click()
    await settle()
    expect(w.find('.msp-drawer__handle').attributes('aria-expanded')).toBe('true')
    expect(w.find('.msp-pop').exists()).toBe(false)
  })

  it('works alone with a space prop, and says nothing for no window', async () => {
    make({ v: 1, elements: [] }, 'phone')
    const d = mount(MSpaceDrawer as any, { props: { space }, attachTo: document.getElementById('host')!, global: { stubs: { transition: false, 'transition-group': false } } })
    wrappers.push(d as VueWrapper<any>)
    await settle()
    expect(d.find('.msp-drawer__empty').text()).toBe('Aucune fenêtre')
    expect(d.find('.msp-card--add').exists()).toBe(true)
    await d.setProps({ open: true })
    expect(d.find('.msp-drawer--open').exists()).toBe(true)
  })
})

describe('the page as a whole', () => {
  it('keeps the pages track from taking a drag that starts on an element', async () => {
    make()
    const w = page()
    await settle()
    expect(node(w, 'a').hasAttribute('data-gos-no-drag')).toBe(true)
    expect(w.find('.msp__stage').attributes('data-gos-no-drag')).toBeUndefined()
  })

  it('is inert when it is not active, and tells the space', async () => {
    const s = make()
    const w = page({ active: false })
    await settle()
    expect(w.find('.msp').attributes('inert')).toBeDefined()
    expect(s.active).toBe(false)
    expect(['a', 'b', 'c'].every((id) => node(w, id).getAttribute('data-gos-mount') !== 'animated')).toBe(true)
    await w.setProps({ active: true })
    await settle()
    expect(w.find('.msp').attributes('inert')).toBeUndefined()
    expect(s.active).toBe(true)
    // `setActive` emits `budget`, so the stage follows: the windows are animated again and their bodies live
    expect(node(w, 'a').getAttribute('data-gos-mount')).toBe('animated')
    expect(node(w, 'a').querySelector('.msp-body')!.hasAttribute('inert')).toBe(false)
    expect(node(w, 'a').hasAttribute('inert')).toBe(false)
  })

  it('passes the refusals of the controller on', async () => {
    const s = make()
    const w = page()
    await settle()
    s.close('nope')
    expect(w.emitted('refused')).toEqual([[{ what: 'close', id: 'nope', reason: 'unknown' }]])
  })

  it('emits no refused for the presses it offers', async () => {
    const s = make(PAGE, resolveSpaceProfile('desktop', { animated: 1, mounted: 2 }))
    const w = page()
    await settle()
    for (const id of ['a', 'b', 'c']) {
      const max = btn(bar(w, id), /^Agrandir/)
      if (!max.disabled) max.click()
      await settle()
      const restore = btn(bar(w, id), /^Rétablir/)
      if (restore) restore.click()
      await settle()
    }
    expect(w.emitted('refused')).toBeUndefined()
    expect(s.grabs()).toHaveLength(0)
  })

  it('undoes the stage when it unmounts, and leaves the space alone', async () => {
    const s = make()
    const w = page()
    await settle()
    const el = w.find('.msp__stage').element as HTMLElement
    expect(el.children.length).toBe(3)
    const off = vi.fn()
    const spy = vi.spyOn(el, 'removeEventListener')
    w.unmount()
    wrappers = []
    expect(el.children.length).toBe(0)
    expect(spy.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['pointerdown', 'pointermove', 'pointerup', 'dblclick']))
    expect(el.hasAttribute('data-gos-hover')).toBe(false)
    // the space still answers, and its embeds were detached, not stopped
    expect(s.page.elements).toHaveLength(3)
    expect(() => s.raise('a')).not.toThrow()
    expect(s.on('page', off)).toBeTypeOf('function')
    expect(s.embedOf('a')).not.toBeNull()
  })

  it('connects the field and disconnects it at unmount', async () => {
    const s = make()
    const calls: string[] = []
    const field = { on: vi.fn(() => { calls.push('on'); return () => calls.push('off') }), sync: vi.fn(), destroy: vi.fn() }
    const w = page({ field })
    await settle()
    expect(field.on).toHaveBeenCalled()
    w.unmount()
    wrappers = []
    expect(calls.filter((c) => c === 'off').length).toBe(calls.filter((c) => c === 'on').length)
    expect(field.destroy).not.toHaveBeenCalled()
    expect(s.page.elements).toHaveLength(3)
  })

  it('takes the space from provideSpace, and useSpace reads it', async () => {
    make()
    let seen: Space | null = null
    const Probe = defineComponent({ setup() { seen = useSpace(); return () => null } })
    const Host = defineComponent({
      setup() {
        provideSpace(space!)
        return () => h('div', [h(MSpacePage as any), h(Probe)])
      },
    })
    const w = mount(Host, { attachTo: document.getElementById('host')!, global: { stubs: { transition: false, 'transition-group': false } } })
    wrappers.push(w as VueWrapper<any>)
    await settle()
    expect(seen).toBe(space)
    expect(w.findAll('[data-gos-space]')).toHaveLength(3)
    const Lone = defineComponent({ setup() { useSpace(); return () => null } })
    expect(() => mount(Lone)).toThrow(/provideSpace/)
  })
})

const rows = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
let handleRow = 56
rows.mockImplementation(function (this: HTMLElement) {
  const h = this.classList?.contains('msp-drawer__row') ? handleRow : 0
  return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, width: 0, height: h, toJSON: () => ({}) } as DOMRect
})

describe('the reserved margins', () => {
  const ZERO = { top: 0, right: 0, bottom: 0, left: 0 }
  beforeEach(() => { handleRow = 56 })

  it('never calls setInsets with no insets prop and no drawer', async () => {
    const s = make()
    const spy = vi.spyOn(s, 'setInsets')
    const w = page()
    await settle()
    w.unmount()
    wrappers = []
    expect(spy).not.toHaveBeenCalled()
  })

  it('gives the insets prop to the space, and changes them with it', async () => {
    const s = make()
    const w = page({ insets: { bottom: 60 } })
    await settle()
    expect(s.insets).toEqual({ ...ZERO, bottom: 60 })
    await w.setProps({ insets: { top: 10, bottom: 20 } })
    expect(s.insets).toEqual({ ...ZERO, top: 10, bottom: 20 })
  })

  it('adds the measured handle row to the bottom while the drawer is there', async () => {
    const s = make(PAGE, 'phone')
    const w = page({ insets: { top: 50, bottom: 10 } })
    await settle()
    expect(w.find('.msp-drawer').exists()).toBe(true)
    expect(s.insets).toEqual({ ...ZERO, top: 50, bottom: 66 })
    // the drawer goes away (a profile that is not a stack): the prop's margins come back
    s.setProfile(resolveSpaceProfile('desktop'))
    await settle()
    expect(w.find('.msp-drawer').exists()).toBe(false)
    expect(s.insets).toEqual({ ...ZERO, top: 50, bottom: 10 })
    s.setProfile(resolveSpaceProfile('phone'))
    await settle()
    expect(s.insets).toEqual({ ...ZERO, top: 50, bottom: 66 })
  })

  it('keeps only the handle with no prop, and gives back what the space had at unmount', async () => {
    const s = make(PAGE, 'phone')
    s.setInsets({ left: 4 })
    const w = page()
    await settle()
    expect(s.insets).toEqual({ ...ZERO, left: 4, bottom: 56 })
    w.unmount()
    wrappers = []
    expect(s.insets).toEqual({ ...ZERO, left: 4 })
  })

  it('gives the prop back at unmount', async () => {
    const s = make(PAGE, 'phone')
    const w = page({ insets: { bottom: 30 } })
    await settle()
    expect(s.insets.bottom).toBe(86)
    w.unmount()
    wrappers = []
    expect(s.insets).toEqual({ ...ZERO, bottom: 30 })
  })

  it('follows the handle when its height changes (the safe area)', async () => {
    const s = make(PAGE, 'phone')
    const w = page()
    await settle()
    expect(s.insets.bottom).toBe(56)
    handleRow = 82
    w.findComponent(MSpaceDrawer as any).vm.$emit('handle', 82)
    await settle()
    expect(s.insets.bottom).toBe(82)
  })
})

describe('a resize of the view does not glide', () => {
  let frames: FrameRequestCallback[] = []
  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const step = () => { const f = frames; frames = []; f.forEach((cb) => cb(0)) }

  // The controller says `layout` when a rectangle moves: a control anchored at the bottom moves with the view's height.
  const WITH_CONTROL: SpacePage = { v: 1, elements: [...PAGE.elements, control('k', 'windows')] }
  it('marks the root for two frames when the view changes, and not for a profile', async () => {
    const s = make(WITH_CONTROL)
    const w = page()
    await settle()
    const root = w.find('.msp').element
    expect(root.hasAttribute('data-msp-still')).toBe(false)
    s.setView({ width: 700, height: 600 })
    expect(root.hasAttribute('data-msp-still')).toBe(true)
    step()
    await settle()
    expect(root.hasAttribute('data-msp-still')).toBe(true) // one frame is not enough
    step()
    await settle()
    expect(root.hasAttribute('data-msp-still')).toBe(false)
    s.setProfile(resolveSpaceProfile('tablet'))
    await settle()
    expect(root.hasAttribute('data-msp-still')).toBe(false)
    s.max('a')
    await settle()
    expect(root.hasAttribute('data-msp-still')).toBe(false)
  })

  it('does the same when only the reserved margins change', async () => {
    const s = make(WITH_CONTROL)
    const w = page()
    await settle()
    s.max('a') // a maximised window is the view minus the margins
    await settle()
    expect(w.find('.msp').element.hasAttribute('data-msp-still')).toBe(false)
    s.setInsets({ bottom: 40 })
    expect(w.find('.msp').element.hasAttribute('data-msp-still')).toBe(true)
  })
})

describe('texts', () => {
  it('has the French and the English tables with the same keys', () => {
    expect(Object.keys(MSPACE_TEXTS_EN).sort()).toEqual(Object.keys(MSPACE_TEXTS_FR).sort())
    expect(MSPACE_TEXTS_FR.paused).toBe('En pause')
    expect(MSPACE_TEXTS_EN.paused).toBe('Paused')
  })

  it('follows the language of createMastok, and the texts prop wins', async () => {
    make({ v: 1, elements: [win('a', 'clock', 20, 20), control('n', 'windows'), control('l', 'layout', 200, 8)] }, resolveSpaceProfile('desktop', { animated: 0, mounted: 4 }))
    const w = page({}, {}, { plugins: [createMastok({ locale: 'en' })] })
    await settle()
    expect(btn(bar(w, 'a'), /^Close/).getAttribute('aria-label')).toBe('Close Horloge')
    expect(node(w, 'a').querySelector('.msp-chip')!.textContent).toContain('Paused')
    expect(node(w, 'n').querySelector('.msp-ctl__label')!.textContent).toBe('1 window')
    expect(node(w, 'l').textContent).toContain('Custom')
    await w.setProps({ texts: { close: 'Quit {name}' } })
    await settle()
    expect(btn(bar(w, 'a'), /^Quit/).getAttribute('aria-label')).toBe('Quit Horloge')
  })

  it('is French without a choice (the test browser is French)', async () => {
    make()
    const w = page()
    await settle()
    expect(btn(bar(w, 'a'), /^Fermer/).getAttribute('aria-label')).toBe('Fermer Horloge')
  })
})

void SPACE_PROFILES
