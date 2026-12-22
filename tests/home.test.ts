import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, PROFILES, type Apps } from 'gesture-os/apps'
import { createHome, type Home, type HomeDoc, type HomeRules } from 'gesture-os/home'
import { provideHome } from 'gesture-os/home/vue'
import { MGridView, MHome, homeUnit } from '../src/home'
import { vueApp } from '../src/apps'

let apps: Apps<any>
let home: Home | null = null
let wrappers: VueWrapper[] = []
beforeEach(() => {
  apps = createApps()
  home = null
  document.body.innerHTML = '<div id="host"></div>'
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  home?.destroy()
  apps.destroy()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const host = () => document.getElementById('host')!
const settle = async () => {
  await flushPromises()
  await nextTick()
  await flushPromises()
}
const RULES: HomeRules = { limits: { columns: 4, rows: 6 } }
const tile = (id: string, col: number, row: number, width = 1, height = 1, extra: Record<string, unknown> = {}) => ({ id, col, row, width, height, ...extra })

/** An application drawn by its own `mount`: counts its calls. */
function mountedApp(id: string, log: string[] = []) {
  apps.register({
    id,
    name: `App ${id}`,
    icon: 'clock',
    color: '#336699',
    mount(el: HTMLElement) {
      const d = document.createElement('i')
      d.className = `drawn-${id}`
      el.appendChild(d)
      log.push(`${id}:mount`)
      return { pause: () => log.push(`${id}:pause`), resume: () => log.push(`${id}:resume`), unmount: () => { d.remove(); log.push(`${id}:unmount`) } }
    },
  } as any)
  return log
}

function grid(props: Record<string, unknown>, slots: Record<string, any> = {}) {
  const w = mount(MGridView as any, { props, slots, attachTo: host() }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
function homeOf(doc: HomeDoc | unknown, o: { apps?: boolean; landscape?: boolean } = {}): Home {
  home = createHome({ rules: RULES, doc, ...(o.apps === false ? {} : { apps }), landscape: o.landscape })
  return home
}
function view(h: Home, props: Record<string, unknown> = {}, slots: Record<string, any> = {}, withApps = true) {
  const w = mount(MHome as any, { props: { home: h, ...(withApps ? { apps } : {}), ...props }, slots, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const tileEl = (w: VueWrapper<any>, id: string) => w.find(`[data-mhm-tile="${id}"]`)
const vars = (el: ReturnType<typeof tileEl>) => ['--c', '--r', '--w', '--h'].map((v) => (el.element as HTMLElement).style.getPropertyValue(v))

describe('MGridView', () => {
  const TILES = [tile('a', 0, 0, 2, 1), tile('b', 2, 1, 1, 3)]

  it('places each tile with --c, --r, --w and --h, and the grid with its size and gap', () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 }, gap: '12px' }, { tile: ({ tile: t }: any) => h('b', { class: 'inside' }, t.id) })
    expect(vars(tileEl(w, 'a'))).toEqual(['0', '0', '2', '1'])
    expect(vars(tileEl(w, 'b'))).toEqual(['2', '1', '1', '3'])
    const root = w.element as HTMLElement
    expect(root.classList.contains('mhm-grid')).toBe(true)
    expect(root.style.getPropertyValue('--mhm-cols')).toBe('4')
    expect(root.style.getPropertyValue('--mhm-rows')).toBe('6')
    expect(root.style.getPropertyValue('--mhm-gap')).toBe('12px')
    expect(root.style.getPropertyValue('--mhm-ms')).toBe('')   // not given: the stylesheet's, or an ancestor's
    expect(w.findAll('.inside').map((i) => i.text())).toEqual(['a', 'b'])
  })

  it('puts the attributes and the class of tileAttrs on each tile', () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 }, tileAttrs: (t: any) => ({ 'data-kind': t.id === 'a' ? 'wide' : undefined, class: `t-${t.id}`, role: 'group' }) })
    const a = tileEl(w, 'a')
    expect(a.attributes('data-kind')).toBe('wide')
    expect(a.classes()).toEqual(expect.arrayContaining(['mhm-grid__tile', 't-a']))
    expect(a.attributes('role')).toBe('group')
    expect(tileEl(w, 'b').attributes('data-kind')).toBeUndefined()
  })

  it('keeps the node of a tile that moved, resized or changed place in the list', async () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 } })
    const a = tileEl(w, 'a').element
    const b = tileEl(w, 'b').element
    await w.setProps({ tiles: [tile('b', 0, 0, 2, 2), tile('a', 3, 5, 1, 1)] })
    expect(tileEl(w, 'a').element).toBe(a)
    expect(tileEl(w, 'b').element).toBe(b)
    expect(vars(tileEl(w, 'a'))).toEqual(['3', '5', '1', '1'])
    expect(vars(tileEl(w, 'b'))).toEqual(['0', '0', '2', '2'])
  })

  it('keeps the nodes in the order they had, whatever the order of the list becomes, and puts a new tile last', async () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 } })
    const order = () => w.findAll('[data-mhm-tile]:not(.mhm-tile-leave-active)').map((e) => e.attributes('data-mhm-tile'))
    await w.setProps({ tiles: [tile('c', 0, 4), tile('b', 0, 0, 2, 2), tile('a', 3, 5)] })
    expect(order()).toEqual(['a', 'b', 'c'])
    await w.setProps({ tiles: [tile('c', 0, 4), tile('a', 3, 5)] })
    expect(order()).toEqual(['a', 'c'])
    await w.setProps({ tiles: [tile('b', 0, 0), tile('c', 0, 4), tile('a', 3, 5)] })
    expect(order()).toEqual(['a', 'c', 'b'])
  })

  it('adds and removes tiles', async () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 } })
    await w.setProps({ tiles: [TILES[0]!, tile('c', 0, 4, 4, 2)] })
    expect(w.findAll('[data-mhm-tile]').map((e) => e.attributes('data-mhm-tile'))).toEqual(['a', 'c'])
  })

  it('takes ms, and sets the tiles with no glide when the grid changes size', async () => {
    const w = grid({ tiles: TILES, limits: { columns: 4, rows: 6 }, ms: 120 })
    expect((w.element as HTMLElement).style.getPropertyValue('--mhm-ms')).toBe('120ms')
    expect(w.classes()).not.toContain('mhm-grid--still')
    await w.setProps({ limits: { columns: 6, rows: 4 } })
    expect(w.classes()).toContain('mhm-grid--still')
    await new Promise((r) => setTimeout(r, 120))
    await nextTick()
    expect(w.classes()).not.toContain('mhm-grid--still')
  })
})

describe('MHome tiles', () => {
  const DOC: HomeDoc = {
    v: 1,
    pages: [
      { id: 'main', name: 'Main', kind: 'grid', tiles: [
        { id: 'clock', type: 'app', ref: 'clock', col: 0, row: 0, width: 1, height: 1 },
        { id: 'weather', type: 'widget', ref: 'weather', col: 1, row: 0, width: 2, height: 3 },
      ] },
      { id: 'more', name: 'More', kind: 'grid', tiles: [{ id: 'note', type: 'widget', ref: 'note', col: 0, row: 0, width: 1, height: 1 }] },
    ],
  }

  it('an app tile is the icon of its application and opens it', async () => {
    mountedApp('clock')
    const w = view(homeOf(DOC))
    const icon = w.find('[data-ma-icon="clock"]')
    expect(icon.exists()).toBe(true)
    expect(icon.text()).toContain('App clock')
    await icon.trigger('click')
    await settle()
    expect(apps.front()).toBe('clock')
    expect(w.find('[data-mhm-tile="clock"]').classes()).toContain('mhm-grid__tile')
  })

  it('does not open an application the registry does not know, and still draws a tile for it', async () => {
    const w = view(homeOf(DOC))
    const icon = w.find('[data-ma-icon="clock"]')
    expect(icon.text()).toContain('clock')
    await icon.trigger('click')
    await settle()
    expect(apps.front()).toBeNull()
  })

  it('a widget tile renders the widget slot with its tile, page, active, cols and rows', () => {
    const seen: any[] = []
    const w = view(homeOf(DOC), {}, {
      widget: (s: any) => {
        seen.push(s)
        return h('div', { class: 'widget', 'data-ref': s.tile.ref }, `${s.cols}x${s.rows}`)
      },
    })
    const widget = w.find('.widget')
    expect(widget.text()).toBe('2x3')
    expect(widget.attributes('data-ref')).toBe('weather')
    expect(w.findAll('.widget')).toHaveLength(2)
    const main = seen.find((s) => s.tile.id === 'weather')
    expect(main.page.id).toBe('main')
    expect(main.active).toBe(true)
    expect(seen.find((s) => s.tile.id === 'note').active).toBe(false)
  })

  it('a widget tile fires the home `tile` event when activated', () => {
    const h1 = homeOf(DOC)
    const seen: string[] = []
    h1.on('tile', (e) => seen.push(`${e.page}/${e.tile.id}`))
    view(h1, {}, { widget: ({ tile: t, page }: any) => h('button', { class: 'wb', onClick: () => h1.activate(page.id, t.id) }, t.id) })
    ;(document.querySelector('.wb') as HTMLElement).click()
    expect(seen).toEqual(['main/weather'])
  })

  it('the tile slot replaces the whole drawing of a tile, and tileAttrs reaches the grid', () => {
    const w = view(homeOf(DOC), { tileAttrs: (t: any) => ({ 'data-type': t.type }) }, { tile: ({ tile: t }: any) => h('span', { class: 'custom' }, t.id) })
    expect(w.find('[data-ma-icon]').exists()).toBe(false)
    expect(w.findAll('.custom').map((c) => c.text())).toEqual(['clock', 'weather', 'note'])
    expect(tileEl(w, 'clock').attributes('data-type')).toBe('app')
    expect(tileEl(w, 'weather').attributes('data-type')).toBe('widget')
  })

  it('gives tileAttrs the page of the tile', () => {
    const w = view(homeOf(DOC), { tileAttrs: (t: any, page: any) => ({ 'data-on': `${page.id}/${page.name}`, class: page.id === 'more' ? 'on-more' : undefined }) })
    expect(tileEl(w, 'clock').attributes('data-on')).toBe('main/Main')
    expect(tileEl(w, 'note').attributes('data-on')).toBe('more/More')
    expect(tileEl(w, 'note').classes()).toContain('on-more')
    expect(tileEl(w, 'clock').classes()).not.toContain('on-more')
  })

  it('draws the empty slot over a grid page that shows no tile, and only there', async () => {
    const doc: HomeDoc = { v: 1, pages: [DOC.pages[0]!, { id: 'bare', name: 'Bare', kind: 'grid', tiles: [] }] }
    const h1 = homeOf(doc)
    const w = view(h1, {}, { empty: ({ page }: any) => h('p', { class: 'nothing' }, `nothing on ${page.id}`) })
    expect(w.findAll('.nothing').map((e) => e.text())).toEqual(['nothing on bare'])
    expect(w.find('[data-mhm-page="bare"] .mhm-page__empty').exists()).toBe(true)
    expect(w.find('[data-mhm-page="main"] .mhm-page__empty').exists()).toBe(false)
    h1.setDoc({ v: 1, pages: [{ ...doc.pages[0]!, tiles: [] }, { id: 'bare', name: 'Bare', kind: 'grid', tiles: [{ id: 'note', type: 'widget', ref: 'note', col: 0, row: 0, width: 1, height: 1 }] }] })
    await settle()
    expect(w.findAll('.mhm-page__empty:not(.mhm-fade-leave-active) .nothing').map((e) => e.text())).toEqual(['nothing on main'])
    const none = view(homeOf(doc))
    expect(none.find('.mhm-page__empty').exists()).toBe(false)
  })

  it('places the tiles in the grid of the home (its rules), whatever the profile of the applications, and with none', () => {
    const w = view(homeOf(DOC))   // `createApps()` is a tablet (6 × 8): the home's rules say 4 × 6
    const g = w.find('.mhm-grid').element as HTMLElement
    expect(g.style.getPropertyValue('--mhm-cols')).toBe('4')
    expect(g.style.getPropertyValue('--mhm-rows')).toBe('6')
    const bare = view(homeOf(DOC, { apps: false }), {}, {}, false)
    expect((bare.find('.mhm-grid').element as HTMLElement).style.getPropertyValue('--mhm-cols')).toBe('4')
    expect((bare.find('.mhm-grid').element as HTMLElement).style.getPropertyValue('--mhm-rows')).toBe('6')
    const other = createHome({ rules: { limits: { columns: 3, rows: 5 } }, doc: DOC })
    const own = view(other, {}, {}, false)
    expect((own.find('.mhm-grid').element as HTMLElement).style.getPropertyValue('--mhm-cols')).toBe('3')
    expect((own.find('.mhm-grid').element as HTMLElement).style.getPropertyValue('--mhm-rows')).toBe('5')
    other.destroy()
  })

  it('leaves the size of an icon to the stylesheet, which sets it from the tile', () => {
    mountedApp('clock')
    const w = view(homeOf(DOC))
    const icon = w.find('[data-ma-icon="clock"]')
    expect(icon.classes()).toContain('mhm-icon')
    expect(icon.attributes('style') ?? '').not.toContain('--ma-icon-size')   // an inline size would beat `.mhm-icon`'s
    expect(icon.find('.ma-glyph').attributes('style')).toBeUndefined()
  })

  it('draws the bar of dots with nav, and not without', () => {
    const w = view(homeOf(DOC))
    expect(w.findAll('.mpg-nav__btn')).toHaveLength(2)
    const no = view(homeOf(DOC), { nav: false })
    expect(no.find('.mpg-nav').exists()).toBe(false)
  })

  it('follows a new document', async () => {
    const h1 = homeOf(DOC)
    const w = view(h1)
    h1.setDoc({ v: 1, pages: [{ id: 'main', name: 'Main', kind: 'grid', tiles: [{ id: 'later', type: 'widget', ref: 'later', col: 0, row: 0, width: 2, height: 2 }] }] })
    await settle()
    expect(w.findAll('[data-mhm-tile]:not(.mhm-tile-leave-active)').map((e) => e.attributes('data-mhm-tile'))).toEqual(['later'])
    expect(w.findAll('.mpg-nav__btn')).toHaveLength(1)
  })

  it('uses the controller provided by provideHome, and the apps provided too', async () => {
    mountedApp('clock')
    const Root = defineComponent({
      setup() {
        provideHome(createHome({ rules: RULES, doc: DOC, apps }))
        return () => h(MHome as any)
      },
    })
    const w = mount(Root, { attachTo: host(), global: { provide: { [(await import('gesture-os/apps/vue')).appsKey as symbol]: apps } } })
    wrappers.push(w as any)
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('App clock')
  })
})

describe('landscape', () => {
  const DOC: HomeDoc = {
    v: 1,
    pages: [
      { id: 'auto', kind: 'grid', tiles: [{ id: 'a', type: 'widget', ref: 'a', col: 0, row: 1, width: 1, height: 3 }] },
      { id: 'own', kind: 'grid', tiles: [{ id: 'b', type: 'widget', ref: 'b', col: 0, row: 0, width: 1, height: 1 }], landscape: [{ id: 'b', type: 'widget', ref: 'b', col: 3, row: 1, width: 2, height: 1 }] },
    ],
  }
  const cell = (w: VueWrapper<any>, id: string) => vars(w.find(`[data-mhm-tile="${id}"]`))

  it('shows the tiles transposed, or the own layout of the page, and swaps the grid', async () => {
    const h1 = homeOf(DOC)
    const w = view(h1)
    expect(cell(w, 'a')).toEqual(['0', '1', '1', '3'])
    expect(cell(w, 'b')).toEqual(['0', '0', '1', '1'])
    h1.setLandscape(true)
    await settle()
    expect(cell(w, 'a')).toEqual(['1', '0', '3', '1'])   // transposed
    expect(cell(w, 'b')).toEqual(['3', '1', '2', '1'])   // its own layout
    const g = w.find('.mhm-grid').element as HTMLElement
    expect(g.style.getPropertyValue('--mhm-cols')).toBe('6')
    expect(g.style.getPropertyValue('--mhm-rows')).toBe('4')
    h1.setLandscape(false)
    await settle()
    expect(cell(w, 'a')).toEqual(['0', '1', '1', '3'])
  })

  it('tells the home its orientation from its own size, and sets the unit', async () => {
    let width = 1080
    let height = 1920
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => height)
    const fire: Array<() => void> = []
    vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { fire.push(cb) } observe() {} unobserve() {} disconnect() {} })
    apps.destroy()
    apps = createApps({ profile: PROFILES.wall })
    const h1 = homeOf(DOC)
    const w = view(h1)
    await settle()
    expect(h1.landscape).toBe(false)
    expect((w.element as HTMLElement).style.getPropertyValue('--mhm-u')).toBe(`${(1080) / 54}px`)   // wall: 54 cells across, 0.85 of the height does not bound it
    width = 1920
    height = 1080
    fire.forEach((f) => f())
    await settle()
    expect(h1.landscape).toBe(true)
    expect((w.element as HTMLElement).style.getPropertyValue('--mhm-u')).toBe(`${(1080 * 0.85) / 54}px`)
  })

  it('takes the unit of the profile of the applications', () => {
    expect(homeUnit(1080, 1920, { cells: 54, share: 0.85 })).toBeCloseTo(20)
    expect(homeUnit(1920, 1080, { cells: 54, share: 0.85 })).toBeCloseTo(17)
    expect(homeUnit(768, 1024, { cells: 48, share: 0.75 })).toBeCloseTo(16)
  })

  it('does not tell the home an orientation while it has no size', () => {
    const h1 = homeOf(DOC, { landscape: false })
    view(h1)
    expect(h1.landscape).toBe(false)
  })
})

describe('MHome with applications in pages', () => {
  const DOC: HomeDoc = {
    v: 1,
    pages: [
      { id: 'main', name: 'Main', kind: 'grid', backdrop: 'sky', tiles: [{ id: 'w', type: 'widget', ref: 'w', col: 0, row: 0, width: 2, height: 2 }] },
      { id: 'clockpage', name: 'Clock', kind: 'app', app: 'clock', tiles: [] },
    ],
  }

  it('mounts the embed of an application page, active only while the page is current', async () => {
    const log = mountedApp('clock')
    const h1 = homeOf(DOC)
    const w = view(h1)
    await settle()
    const el = w.find('[data-mhm-page="clockpage"] .mhm-embed')
    expect(el.exists()).toBe(true)
    expect(el.attributes('data-mhm-embed')).toBe('clock@page:clockpage')
    expect(log).toContain('clock:mount')
    expect(el.attributes('data-mhm-state')).toBe('paused')
    expect(el.classes()).not.toContain('mhm-embed--active')
    expect(w.find('.drawn-clock').exists()).toBe(true)
    h1.pages.go('clockpage')
    await settle()
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed').attributes('data-mhm-state')).toBe('active')
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed').classes()).toContain('mhm-embed--active')
    h1.pages.go('main')
    await settle()
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed').attributes('data-mhm-state')).toBe('paused')
    expect(log.filter((l) => l === 'clock:mount')).toHaveLength(1)
  })

  it('stays paused while an application is in front', async () => {
    mountedApp('clock')
    mountedApp('other')
    const h1 = homeOf(DOC)
    const w = view(h1)
    h1.pages.go('clockpage')
    await settle()
    void apps.open('other')
    await settle()
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed').attributes('data-mhm-state')).toBe('paused')
  })

  it('draws the backdrop behind the tiles, out of the pointer', async () => {
    mountedApp('sky')
    mountedApp('clock')
    const w = view(homeOf(DOC), {}, { widget: () => h('div', { class: 'widget' }) })
    await settle()
    const page = w.find('[data-mhm-page="main"]')
    const kids = Array.from(page.element.children).map((c) => c.className)
    expect(kids[0]).toContain('mhm-backdrop')
    expect(kids[kids.length - 1]).toContain('mhm-page__area')
    const backdrop = page.find('.mhm-backdrop')
    expect(backdrop.find('.drawn-sky').exists()).toBe(true)
    expect(backdrop.find('.mhm-embed--backdrop').attributes('data-mhm-state')).toBe('active')
    expect(backdrop.attributes('aria-hidden')).toBe('true')
    expect(page.find('.mhm-page__area .widget').exists()).toBe(true)
  })

  it('draws the component of a Vue application with active and backdrop, and gives it the run', async () => {
    const seen: Array<{ active: boolean; backdrop: boolean }> = []
    const Sky = defineComponent({
      props: { active: Boolean, backdrop: Boolean, label: { type: String, default: '' } },
      setup(p) {
        return () => {
          seen.push({ active: p.active, backdrop: p.backdrop })
          return h('canvas', { class: 'sky-canvas', 'data-label': p.label })
        }
      },
    })
    apps.register(vueApp({ id: 'sky', name: 'Sky', component: Sky, props: (run) => ({ label: run.role }) }))
    mountedApp('clock')
    const h1 = homeOf(DOC)
    const w = view(h1)
    await settle()
    const canvas = w.find('.mhm-backdrop .sky-canvas')
    expect(canvas.exists()).toBe(true)
    expect(canvas.attributes('data-label')).toBe('backdrop')
    expect(seen.some((s) => s.backdrop)).toBe(true)
    expect(seen[seen.length - 1]!.active).toBe(true)
    h1.pages.go('clockpage')
    await settle()
    expect(seen[seen.length - 1]!.active).toBe(false)
  })

  it('draws the page and backdrop slots in the host of a definition with no component', async () => {
    apps.register({ id: 'sky', name: 'Sky' })
    apps.register({ id: 'clock', name: 'Clock' })
    const w = view(homeOf(DOC), {}, {
      backdrop: ({ page, active }: any) => h('p', { class: 'bd' }, `${page.id}:${active}`),
      page: ({ page, active }: any) => h('p', { class: 'pg' }, `${page.id}:${active}`),
    })
    await settle()
    expect(w.find('.mhm-backdrop .mhm-embed .bd').text()).toBe('main:true')
    expect(w.find('.mhm-page--app .mhm-embed .pg').text()).toBe('clockpage:false')
  })

  it('draws the embed of an application registered later', async () => {
    const h1 = homeOf(DOC)
    const w = view(h1, {}, { page: () => h('p', { class: 'pg' }, 'slot') })
    await settle()
    expect(w.find('[data-mhm-page="clockpage"] .pg').exists()).toBe(true)
    expect(w.find('.mhm-embed').exists()).toBe(false)
    mountedApp('clock')
    await settle()
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed .drawn-clock').exists()).toBe(true)
    expect(w.find('[data-mhm-page="clockpage"] .pg').exists()).toBe(false)
  })

  it('stops the embed of a page that leaves the document', async () => {
    const log = mountedApp('clock')
    const h1 = homeOf(DOC)
    const w = view(h1)
    await settle()
    h1.setDoc({ v: 1, pages: [DOC.pages[0]!] })
    await settle()
    expect(w.find('[data-mhm-page="clockpage"]').exists()).toBe(false)
    expect(log).toContain('clock:unmount')
    expect(apps.embeds().find((r) => r.app === 'clock')).toBeUndefined()
  })
})

describe('MHome without applications', () => {
  const DOC: HomeDoc = {
    v: 1,
    pages: [
      { id: 'main', kind: 'grid', backdrop: 'sky', tiles: [{ id: 'clock', type: 'app', ref: 'clock', col: 0, row: 0, width: 1, height: 1 }] },
      { id: 'clockpage', kind: 'app', app: 'clock', tiles: [] },
      { id: 'map', kind: 'map', data: { zoom: 3 }, tiles: [] },
    ],
  }
  const rules: HomeRules = { ...RULES, kinds: { map: {} } }

  it('draws the slots page and backdrop as they are', () => {
    home = createHome({ rules, doc: DOC })
    const w = view(home, {}, {
      backdrop: ({ page, active }: any) => h('p', { class: 'bd' }, `${page.id}:${active}`),
      page: ({ page, active }: any) => h('p', { class: 'pg', 'data-kind': page.kind }, `${page.id}:${active}`),
    }, false)
    expect(w.find('.mhm-backdrop .bd').text()).toBe('main:true')
    expect(w.find('[data-mhm-page="clockpage"] .pg').text()).toBe('clockpage:false')
    // a page of another kind: the page slot and nothing else
    const other = w.find('[data-mhm-page="map"]')
    expect(other.find('.pg').attributes('data-kind')).toBe('map')
    expect(other.findAll('.mhm-grid')).toHaveLength(0)
    expect(other.find('.mhm-embed').exists()).toBe(false)
    expect(w.find('.mhm-embed').exists()).toBe(false)
  })

  it('draws no backdrop without the slot, and the icon of an unknown application', () => {
    home = createHome({ rules, doc: DOC })
    const w = view(home, {}, {}, false)
    expect(w.find('.mhm-backdrop').exists()).toBe(false)
    expect(w.find('[data-ma-icon="clock"]').exists()).toBe(true)
  })

  it('exposes its element and the home', () => {
    home = createHome({ rules, doc: DOC })
    const w = view(home, {}, {}, false)
    expect((w.vm as any).el).toBe(w.element)
    expect((w.vm as any).home).toBe(home)
  })

  it('passes pager, keepMounted, axis and ms on to its MPages, and exposes cancelDrag', async () => {
    const doc = { pages: [{ id: 'a', tiles: [] }, { id: 'b', tiles: [] }, { id: 'c', tiles: [] }, { id: 'd', tiles: [] }] }
    const h = homeOf(doc, { apps: false })
    const w = view(h, {}, {}, false)
    await settle()
    const track = () => w.find('.mpg').element as HTMLElement
    // by default as MPages': every page mounted, a horizontal track, the drag on
    expect(w.findAll('[data-mhm-page]').length).toBe(4)
    expect(track().classList.contains('mpg--x')).toBe(true)
    expect(track().style.getPropertyValue('--mpg-ms')).toBe('')
    Object.defineProperty(track(), 'clientWidth', { value: 400, configurable: true })
    const fire = (type: string, x: number) => window.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 0, button: 0, isPrimary: true }))
    const press = () => track().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    press(); fire('pointermove', 280); fire('pointermove', 100)
    expect(h.pages.drag.active).toBe(true)
    // cancelDrag() gives the pull up: the page stays
    w.vm.cancelDrag()
    expect(h.pages.drag.active).toBe(false)
    fire('pointerup', 100)
    expect(h.pages.current).toBe('a')

    await w.setProps({ keepMounted: false, axis: 'y', ms: 120, pager: false })
    await settle()
    expect(w.findAll('[data-mhm-page]').length).toBe(2)             // the current page and its neighbour
    expect(track().classList.contains('mpg--y')).toBe(true)
    expect(track().style.getPropertyValue('--mpg-ms')).toBe('120ms')
    press(); fire('pointermove', 280); fire('pointermove', 100)
    expect(h.pages.drag.active).toBe(false)                         // pager off: a drag does nothing
    fire('pointerup', 100)

    // the options of the pager are the ones given: a drag does not start from an element they exclude
    await w.setProps({ pager: { noGrab: '[data-mhm-page="a"]' }, axis: 'x' })
    await settle()
    Object.defineProperty(track(), 'clientWidth', { value: 400, configurable: true })
    w.find('[data-mhm-page="a"]').element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    fire('pointermove', 280); fire('pointermove', 100)
    expect(h.pages.drag.active).toBe(false)
    fire('pointerup', 100)
    // and it does from the same place once they no longer exclude it
    await w.setProps({ pager: { noGrab: '[data-mhm-page="b"]' } })
    await settle()
    Object.defineProperty(track(), 'clientWidth', { value: 400, configurable: true })
    w.find('[data-mhm-page="a"]').element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 300, clientY: 0, button: 0, isPrimary: true }))
    fire('pointermove', 280); fire('pointermove', 100)
    expect(h.pages.drag.active).toBe(true)
    w.vm.cancelDrag()
    fire('pointerup', 100)
  })

  it('uses the apps the home was made with when none is given', async () => {
    mountedApp('clock')
    home = createHome({ rules, doc: DOC, apps })
    const w = view(home, {}, {}, false)
    await settle()
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('App clock')
    expect(w.find('[data-mhm-page="clockpage"] .drawn-clock').exists()).toBe(true)
  })

  it('follows a registry plugged into the home later, replaced, and unplugged (the home\'s `embeds` event)', async () => {
    const log = mountedApp('clock')
    home = createHome({ rules, doc: DOC })
    const w = view(home, {}, { page: ({ page }: any) => h('p', { class: 'pg' }, page.id) }, false)
    await settle()
    expect(w.find('.mhm-embed').exists()).toBe(false)
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('clock')          // no registry: the tile's ref
    expect(w.find('[data-mhm-page="clockpage"] .pg').exists()).toBe(true)

    home.setApps(apps)
    await settle()
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('App clock')      // the registry's name
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed .drawn-clock').exists()).toBe(true)
    expect(w.find('[data-mhm-page="clockpage"] .pg').exists()).toBe(false)

    // another registry: the embed of the first is unmounted, the new one is drawn by its own application
    const other = createApps()
    other.register({ id: 'clock', name: 'Other clock', mount(el: HTMLElement) { el.appendChild(Object.assign(document.createElement('i'), { className: 'other-clock' })); return { unmount() {} } } } as any)
    home.setApps(other)
    await settle()
    expect(log).toContain('clock:unmount')
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed .other-clock').exists()).toBe(true)
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('Other clock')

    home.setApps(null)
    await settle()
    expect(w.find('.mhm-embed').exists()).toBe(false)
    expect(w.find('[data-mhm-page="clockpage"] .pg').exists()).toBe(true)
    other.destroy()
  })

  it('draws the embeds on the home\'s own registry, even when another one is given for the icons', async () => {
    mountedApp('clock')
    home = createHome({ rules, doc: DOC, apps })
    const names = createApps()
    names.register({ id: 'clock', name: 'Horloge', mount: () => ({ unmount() {} }) } as any)
    const w = mount(MHome as any, { props: { home, apps: names }, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
    wrappers.push(w)
    await settle()
    expect(w.find('[data-ma-icon="clock"]').text()).toContain('Horloge')
    expect(w.find('[data-mhm-page="clockpage"] .mhm-embed .drawn-clock').exists()).toBe(true)   // the home's application drew it
    expect(names.embeds()).toHaveLength(0)
    names.destroy()
  })
})
