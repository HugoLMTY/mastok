import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, PROFILES, type Apps } from 'gesture-os/apps'
import { createHome, movedPage, movedTile, sameHome, withPage, withoutPage, type Home, type HomeDoc, type HomeRules } from 'gesture-os/home'
import { MHome, MHomeOverview, MHOME_TEXTS_EN, MHOME_TEXTS_FR, freePageId, nearestSlot, overviewLayout, provideMHomeTexts, reordered } from '../src/home'
import { createMastok } from '../src/locale'

let apps: Apps<any>
let home: Home | null = null
let wrappers: VueWrapper[] = []
const commits: HomeDoc[] = []
beforeEach(() => {
  apps = createApps()
  home = null
  commits.length = 0
  document.body.innerHTML = '<div id="host"></div>'
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 1200)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 800)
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
const tile = (id: string, col: number, row: number, extra: Record<string, unknown> = {}) => ({ id, type: 'widget' as const, ref: id, col, row, width: 1, height: 1, ...extra })
const DOC: HomeDoc = {
  v: 1,
  pages: [
    { id: 'a', name: 'Maison', kind: 'grid', tiles: [tile('t1', 0, 0), tile('t2', 1, 0)] },
    { id: 'b', name: 'Musique', kind: 'grid', tiles: [] },
    { id: 'c', kind: 'grid', tiles: [tile('t3', 0, 0)] },
    { id: 'd', name: 'Hors ligne', kind: 'grid', on: false, tiles: [] },
  ],
}

function homeOf(doc: HomeDoc | unknown = DOC): Home {
  home = createHome({ rules: RULES, doc, apps })
  // The application applies what is proposed, as the host does with the `commit` event.
  home.on('commit', (e) => {
    commits.push(e.doc)
    home!.setDoc(e.doc)
  })
  return home
}
function overview(h: Home, props: Record<string, unknown> = {}, slots: Record<string, any> = {}, global: Record<string, unknown> = {}) {
  const w = mount(MHomeOverview as any, { props: { home: h, apps, ...props }, slots, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false }, ...global } }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const cardIds = (w: VueWrapper<any>) => w.findAll('[data-mho-card]').map((c) => c.attributes('data-mho-card'))
const card = (w: VueWrapper<any>, id: string) => w.find(`[data-mho-card="${id}"]`)

describe('MHomeOverview cards', () => {
  it('draws a card for each page, in the order of the document, and the card that adds a page', async () => {
    const w = overview(homeOf())
    await settle()
    expect(cardIds(w)).toEqual(['a', 'b', 'c', 'd', '__new__'])
    expect(w.attributes('aria-label')).toBe('Toutes les pages')
    expect(w.find('[data-mho-add]').text().replace(/^[A-Z]{2}/, '')).toBe('Nouvelle page')
    expect(card(w, 'a').find('.mho-card__name').text()).toBe('Maison')
    expect(card(w, 'c').find('.mho-card__name').text()).toBe('Page 3')   // a page with no name
  })

  it('draws each page at the size of the view, scaled by transform and inert, never by zoom', async () => {
    const w = overview(homeOf())
    await settle()
    const mini = card(w, 'a').find('.mho-mini')
    const style = (mini.element as HTMLElement).style
    expect(style.width).toBe('1200px')
    expect(style.height).toBe('800px')
    expect(style.transform).toMatch(/^scale\(0\.\d+\)$/)
    expect(style.zoom).toBeFalsy()
    expect(card(w, 'a').find('.mho-card__view').attributes('inert')).toBeDefined()
    expect(card(w, 'a').findAll('[data-mhm-tile]').map((t) => t.attributes('data-mhm-tile'))).toEqual(['t1', 't2'])
  })

  it('marks the card of the current page', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    expect(card(w, 'a').classes()).toContain('mho-card--current')
    expect(card(w, 'a').find('.mho-card__face').attributes('aria-current')).toBe('page')
    h.pages.go('b')
    await settle()
    expect(card(w, 'a').classes()).not.toContain('mho-card--current')
    expect(card(w, 'b').classes()).toContain('mho-card--current')
  })

  it('replaces what a card shows with the slot card, and passes the other slots to the pages', async () => {
    const w = overview(homeOf(), {}, {
      card: ({ page, index, current, active }: any) => h('i', { class: 'mine' }, `${page.id}:${index}:${current}:${active}`),
    })
    await settle()
    expect(w.findAll('.mine').map((e) => e.text())).toEqual(['a:0:true:true', 'b:1:false:false', 'c:2:false:false', 'd:3:false:false'])
    const w2 = overview(homeOf(), {}, { widget: ({ tile: t, active }: any) => h('b', { class: 'wid' }, `${t.id}:${active}`) })
    await settle()
    expect(w2.findAll('.wid').map((e) => e.text())).toEqual(['t1:true', 't2:true', 't3:false'])
  })

  it('goes to a page by its button, and not to a hidden one', async () => {
    const w = overview(homeOf())
    await settle()
    const face = card(w, 'b').find('.mho-card__face')
    expect(face.element.tagName).toBe('BUTTON')
    expect(face.attributes('aria-label')).toBe('Aller à Musique')
    await face.trigger('click')
    expect(w.emitted('go')).toEqual([[{ page: 'b' }]])
    await card(w, 'd').find('.mho-card__face').trigger('click')
    expect(w.emitted('go')).toHaveLength(1)
    expect(card(w, 'd').classes()).toContain('mho-card--off')
    await w.find('.mho__done').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
  })
})

describe('MHomeOverview changes', () => {
  it('adds an empty grid page at the end, with a free id', async () => {
    const h = homeOf({ v: 1, pages: [DOC.pages[0], { id: 'page-3', kind: 'grid', tiles: [] }] })
    const w = overview(h)
    await settle()
    await w.find('[data-mho-add]').trigger('click')
    await settle()
    expect(commits).toHaveLength(1)
    expect(sameHome(commits[0]!, withPage(h.doc, { id: 'page-4', kind: 'grid', tiles: [] }, 99))).toBe(true)
    expect(commits[0]!.pages.map((p) => p.id)).toEqual(['a', 'page-3', 'page-4'])
    expect(commits[0]!.pages.at(-1)).toMatchObject({ kind: 'grid', tiles: [] })
    expect(cardIds(w)).toContain('page-4')
  })

  it('does not offer to add past the limit of pages of the home', async () => {
    const rules = { ...RULES, maxPages: 4 }
    home = createHome({ rules, doc: DOC, apps })
    const w = overview(home)
    await settle()
    expect(w.find('[data-mho-add]').exists()).toBe(false)
  })

  it('renames a page in place: on submit, on losing the focus, empty means no name, Escape keeps it', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    await card(w, 'a').find('.mho-card__name--btn').trigger('click')
    const input = card(w, 'a').find('input')
    expect(input.exists()).toBe(true)
    expect((input.element as HTMLInputElement).value).toBe('Maison')
    await input.setValue('Salon')
    await card(w, 'a').find('form').trigger('submit')
    await settle()
    expect(commits.at(-1)!.pages[0]!.name).toBe('Salon')
    expect(card(w, 'a').find('input').exists()).toBe(false)

    await card(w, 'b').find('.mho-card__name--btn').trigger('click')
    await card(w, 'b').find('input').setValue('  Disques ')
    await card(w, 'b').find('input').trigger('blur')
    await settle()
    expect(commits.at(-1)!.pages[1]!.name).toBe('Disques')

    await card(w, 'a').find('.mho-card__name--btn').trigger('click')
    await card(w, 'a').find('input').setValue('')
    await card(w, 'a').find('form').trigger('submit')
    await settle()
    expect('name' in commits.at(-1)!.pages[0]!).toBe(false)

    const n = commits.length
    await card(w, 'b').find('.mho-card__name--btn').trigger('click')
    await card(w, 'b').find('input').setValue('Autre')
    await card(w, 'b').find('input').trigger('keydown', { key: 'Escape' })
    await settle()
    expect(commits).toHaveLength(n)
    expect(card(w, 'b').find('input').exists()).toBe(false)
    expect(w.emitted('close')).toBeUndefined()   // Escape cancelled the rename only
    // Nothing changed: nothing proposed.
    await card(w, 'b').find('.mho-card__name--btn').trigger('click')
    await card(w, 'b').find('form').trigger('submit')
    expect(commits).toHaveLength(n)
  })

  it('deletes an empty page at once, and asks first for a page that has tiles', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    await card(w, 'b').find('[data-mho-remove]').trigger('click')
    await settle()
    expect(commits).toHaveLength(1)
    expect(sameHome(commits[0]!, withoutPage(DOC, 'b'))).toBe(true)
    expect(cardIds(w)).not.toContain('b')

    await card(w, 'a').find('[data-mho-remove]').trigger('click')
    expect(commits).toHaveLength(1)   // asked, not done
    expect(card(w, 'a').find('[role="alertdialog"]').text()).toContain('Supprimer cette page et ses tuiles ?')
    await card(w, 'a').find('[data-mho-keep]').trigger('click')
    await settle()
    expect(card(w, 'a').find('[role="alertdialog"]').exists()).toBe(false)
    expect(commits).toHaveLength(1)

    await card(w, 'a').find('[data-mho-remove]').trigger('click')
    await w.trigger('keydown', { key: 'Escape' })
    await settle()
    expect(card(w, 'a').find('[role="alertdialog"]').exists()).toBe(false)   // Escape answers no
    expect(w.emitted('close')).toBeUndefined()
    await card(w, 'a').find('[data-mho-remove]').trigger('click')
    await card(w, 'a').find('[data-mho-delete]').trigger('click')
    await settle()
    expect(commits).toHaveLength(2)
    expect(commits[1]!.pages.map((p) => p.id)).toEqual(['c', 'd'])
  })

  it('never deletes the last page that is shown', async () => {
    const h = homeOf({ v: 1, pages: [{ id: 'only', kind: 'grid', tiles: [] }] })
    const w = overview(h)
    await settle()
    expect(w.find('[data-mho-remove]').exists()).toBe(false)
    expect(w.find('[role="switch"]').attributes('aria-disabled')).toBe('true')
    await w.find('[role="switch"]').trigger('click')
    expect(commits).toHaveLength(0)
    // A hidden page does not count as one that is shown.
    const h2 = homeOf({ v: 1, pages: [{ id: 'x', kind: 'grid', tiles: [] }, { id: 'y', kind: 'grid', on: false, tiles: [] }] })
    const w2 = overview(h2)
    await settle()
    expect(w2.findAll('[data-mho-card="x"] [data-mho-remove]')).toHaveLength(0)
    expect(w2.findAll('[data-mho-card="y"] [data-mho-remove]')).toHaveLength(1)
  })

  it('hides a page and shows it again with its switch', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    const sw = (id: string) => card(w, id).find('[role="switch"]')
    expect(sw('d').attributes('aria-checked')).toBe('false')
    await sw('d').trigger('click')
    await settle()
    expect('on' in commits.at(-1)!.pages[3]!).toBe(false)
    await sw('b').trigger('click')
    await settle()
    expect(commits.at(-1)!.pages[1]!.on).toBe(false)
    expect(card(w, 'b').classes()).toContain('mho-card--off')
  })

  it('is only a way to go to a page when not editable: no card to add, no button, no drag', async () => {
    const w = overview(homeOf(), { editable: false })
    await settle()
    expect(cardIds(w)).toEqual(['a', 'b', 'c', 'd'])
    expect(w.find('[role="switch"]').exists()).toBe(false)
    expect(w.find('[data-mho-remove]').exists()).toBe(false)
    expect(w.find('.mho-card__name--btn').exists()).toBe(false)
    expect(w.find('[data-mho-add]').exists()).toBe(false)
    expect(w.findAll('.mho-card__face')).toHaveLength(4)
    expect(w.find('.mho__done').exists()).toBe(true)
    await drag(w, card(w, 'a').find('.mho-card__face').element as HTMLElement, [300, 40])
    expect(commits).toHaveLength(0)
    expect(w.findAll('.mho-card--drag')).toHaveLength(0)
  })

  it('is editable by default when there are no applications, and follows the profile with them', async () => {
    const w = overview(homeOf())
    await settle()
    expect(w.find('[data-mho-add]').exists()).toBe(true)
    apps.destroy()
    apps = createApps({ profile: { ...PROFILES.wall, edit: false } })
    const h = homeOf()
    const w2 = overview(h, { apps })
    await settle()
    expect(w2.find('[data-mho-add]').exists()).toBe(false)
    const w3 = overview(h, { apps, editable: true })
    await settle()
    expect(w3.find('[data-mho-add]').exists()).toBe(true)
  })
})

// _ the gestures: the cards are laid out by the component (the DOM has no layout here), so the boxes are read from its own styles
function boxOf(el: Element): { left: number; top: number; width: number; height: number } {
  const own = el.closest<HTMLElement>('[data-mho-card]')
  const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(own?.style.transform ?? '')
  const x = m ? Number(m[1]) : 0
  const y = m ? Number(m[2]) : 0
  const w = parseFloat(own?.style.width ?? '0')
  const hh = parseFloat(own?.style.height ?? '0')
  const face = el.classList.contains('mho-card__face') || el.classList.contains('mho-card__view')
  if (el.hasAttribute('data-mhm-tile')) return { left: x + 6, top: y + 6, width: 24, height: 24 }
  return { left: x, top: y, width: w, height: face ? hh - 44 : hh }
}
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.classList.contains('mho__sheet') || this.classList.contains('mho__scroll') || this.classList.contains('mho')) return { left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800, x: 0, y: 0, toJSON() {} } as DOMRect
    const b = boxOf(this)
    return { ...b, right: b.left + b.width, bottom: b.top + b.height, x: b.left, y: b.top, toJSON() {} } as DOMRect
  })
})
const ptr = (type: string, x: number, y: number) => new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, button: 0, isPrimary: true })
/** A mouse drag: down at the centre of `el`, then moves to the points `by` (relative to the start), then up. */
async function drag(w: VueWrapper<any>, el: HTMLElement, by: [number, number], opts: { release?: boolean; at?: [number, number] } = {}) {
  const r = el.getBoundingClientRect()
  const x0 = opts.at ? opts.at[0] : r.left + r.width / 2
  const y0 = opts.at ? opts.at[1] : r.top + r.height / 2
  el.dispatchEvent(ptr('pointerdown', x0, y0))
  for (let i = 1; i <= 6; i++) {
    window.dispatchEvent(ptr('pointermove', x0 + (by[0] * i) / 6, y0 + (by[1] * i) / 6))
    await nextTick()
  }
  if (opts.release === false) return
  window.dispatchEvent(ptr('pointerup', x0 + by[0], y0 + by[1]))
  await settle()
  return w
}
const centre = (w: VueWrapper<any>, id: string) => {
  const b = boxOf(card(w, id).find('.mho-card__face').element)
  return [b.left + b.width / 2, b.top + b.height / 2] as [number, number]
}

describe('MHomeOverview gestures', () => {
  it('puts the pages in order by dragging a card: the others slide, and the proposed document is movedPage', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    const before = (id: string) => (card(w, id).element as HTMLElement).style.transform
    const bPlace = before('b')
    const [ax, ay] = centre(w, 'a')
    const [cx, cy] = centre(w, 'c')
    await drag(w, card(w, 'a').find('.mho-card__face').element as HTMLElement, [cx - ax, cy - ay], { release: false })
    expect(w.findAll('.mho-card--drag')).toHaveLength(1)
    expect(before('b')).not.toBe(bPlace)   // b slid into the place a left
    window.dispatchEvent(ptr('pointerup', cx, cy))
    await settle()
    expect(commits).toHaveLength(1)
    expect(sameHome(commits[0]!, movedPage(DOC, 'a', 2))).toBe(true)
    expect(commits[0]!.pages.map((p) => p.id)).toEqual(['b', 'c', 'a', 'd'])
    expect(w.findAll('.mho-card--drag')).toHaveLength(0)
  })

  it('has a grip in the row of the name (editable view only, none on the new-page card) that puts a card in order at once', async () => {
    const w = overview(homeOf())
    await settle()
    expect(w.findAll('[data-mho-grip]')).toHaveLength(4)
    expect(card(w, '__new__').find('[data-mho-grip]').exists()).toBe(false)
    const grip = card(w, 'a').find('[data-mho-grip]')
    expect(card(w, 'a').find('.mho-card__bar').element.contains(grip.element)).toBe(true)
    const [ax, ay] = centre(w, 'a')
    const [cx, cy] = centre(w, 'c')
    // The press is on the grip, not on a tile or the face: the card is taken at once and dropped where the pointer ends.
    await drag(w, grip.element as HTMLElement, [cx - ax, cy - ay], { at: [ax, ay] })
    expect(commits).toHaveLength(1)
    expect(sameHome(commits[0]!, movedPage(DOC, 'a', 2))).toBe(true)
    // With a single page there is nothing to put in order.
    const solo = overview(homeOf({ v: 1, pages: [DOC.pages[0]] }))
    await settle()
    expect(solo.find('[data-mho-grip]').exists()).toBe(false)
    const off = overview(homeOf(), { editable: false })
    await settle()
    expect(off.find('[data-mho-grip]').exists()).toBe(false)
  })

  it('proposes nothing when a card is dropped where it was, or the drag is cancelled', async () => {
    const w = overview(homeOf())
    await settle()
    await drag(w, card(w, 'b').find('.mho-card__face').element as HTMLElement, [30, 10])
    expect(commits).toHaveLength(0)
    const [bx, by] = centre(w, 'b')
    const [cx, cy] = centre(w, 'c')
    await drag(w, card(w, 'b').find('.mho-card__face').element as HTMLElement, [cx - bx, cy - by], { release: false })
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' }))
    await settle()
    expect(commits).toHaveLength(0)
    expect(cardIds(w).length).toBe(5)
  })

  it('does not take a short press for a drag, and swallows the click after a drag', async () => {
    const w = overview(homeOf())
    await settle()
    const face = card(w, 'a').find('.mho-card__face')
    await drag(w, face.element as HTMLElement, [2, 0])
    expect(w.findAll('.mho-card--drag')).toHaveLength(0)
    const [cx, cy] = centre(w, 'c')
    const [ax, ay] = centre(w, 'a')
    await drag(w, face.element as HTMLElement, [cx - ax, cy - ay])
    const n = (w.emitted('go') ?? []).length
    await face.trigger('click')
    expect((w.emitted('go') ?? []).length).toBe(n)   // the click that ends a drag goes nowhere
  })

  it('moves a tile from a card to another one: the proposed document is movedTile; the tile it takes is shown carried', async () => {
    const h = homeOf()
    const w = overview(h)
    await settle()
    const [ax, ay] = centre(w, 'a')
    const tileEl = card(w, 'a').find('[data-mhm-tile="t1"]').element as HTMLElement
    const t = tileEl.getBoundingClientRect()
    const [bx, by] = centre(w, 'b')
    const start: [number, number] = [t.left + 5, t.top + 5]
    expect(start[0]).toBeGreaterThan(ax - 1000)
    await drag(w, card(w, 'a').find('.mho-card__face').element as HTMLElement, [bx - start[0], by - start[1]], { at: start, release: false })
    expect(w.find('.mho-ghost').exists()).toBe(true)
    expect(card(w, 'a').find('.mho-tile--carried').exists()).toBe(true)
    expect(card(w, 'b').classes()).toContain('mho-card--drop')
    window.dispatchEvent(ptr('pointerup', bx, by))
    await settle()
    const next = movedTile(DOC, 'a', 't1', 'b', false, RULES)
    expect(sameHome(next, DOC)).toBe(false)
    expect(commits).toHaveLength(1)
    expect(sameHome(commits[0]!, next)).toBe(true)
    expect(commits[0]!.pages[1]!.tiles.map((x) => x.id)).toEqual(['t1'])
    expect(void ay).toBeUndefined()
  })

  it('puts a tile back when the home refuses it (an application page, the same page, nowhere)', async () => {
    const h = homeOf({ v: 1, pages: [DOC.pages[0], { id: 'p', kind: 'app', app: 'missing', tiles: [] }].filter(Boolean) })
    const w = overview(h)
    await settle()
    const tileEl = card(w, 'a').find('[data-mhm-tile="t1"]').element as HTMLElement
    const t = tileEl.getBoundingClientRect()
    const start: [number, number] = [t.left + 5, t.top + 5]
    const face = card(w, 'a').find('.mho-card__face').element as HTMLElement
    const [px, py] = centre(w, 'p')
    await drag(w, face, [px - start[0], py - start[1]], { at: start })
    expect(commits).toHaveLength(0)
    expect(w.find('.mho-ghost').classes()).toContain('mho-ghost--back')
    await new Promise((r) => setTimeout(r, 380))
    await nextTick()
    expect(w.find('.mho-ghost').exists()).toBe(false)
    await drag(w, face, [3, 40], { at: start })   // dropped on its own card
    expect(commits).toHaveLength(0)
  })
})

describe('MHomeOverview embeds', () => {
  function appsWithEmbeds() {
    const log: string[] = []
    for (const id of ['sky', 'paint']) {
      apps.register({
        id,
        name: id,
        mount(el: HTMLElement) {
          const d = document.createElement('i')
          el.appendChild(d)
          return { pause: () => log.push(`${id}:pause`), resume: () => log.push(`${id}:resume`), unmount: () => d.remove() }
        },
      } as any)
    }
    const doc: HomeDoc = {
      v: 1,
      pages: [
        { id: 'a', kind: 'grid', backdrop: 'sky', tiles: [] },
        { id: 'p', kind: 'app', app: 'paint', tiles: [] },
        { id: 'z', kind: 'grid', tiles: [] },
      ],
    }
    return doc
  }
  const state = (h: Home, page: string, role: string) => {
    const e = h.embedOf(page, role)
    return e ? apps.embeds().find((r) => r.run === e.run)?.state : undefined
  }

  it('freezes the embeds but the current page\'s and the aimed card\'s, and gives them back on closing', async () => {
    const h = homeOf(appsWithEmbeds())
    const view = mount(MHome as any, { props: { home: h, apps }, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
    wrappers.push(view)
    await settle()
    expect(state(h, 'a', 'backdrop')).toBe('active')
    expect(state(h, 'p', 'page')).toBe('paused')
    await view.setProps({ overview: true })
    await settle()
    const set = vi.spyOn(h.embedOf('p', 'page')!, 'setActive')
    expect(state(h, 'a', 'backdrop')).toBe('active')   // the current page's
    expect(state(h, 'p', 'page')).toBe('paused')       // frozen
    await view.find('[data-mho-card="p"]').trigger('pointerenter')
    await settle()
    expect(set).toHaveBeenCalledWith(true)
    expect(state(h, 'p', 'page')).toBe('active')       // the aimed card's
    await view.find('[data-mho-card="p"]').trigger('pointerleave')
    await settle()
    expect(state(h, 'p', 'page')).toBe('paused')
    await view.find('[data-mho-card="p"]').trigger('focusin')
    await settle()
    expect(state(h, 'p', 'page')).toBe('active')
    await view.setProps({ overview: false })
    await new Promise((r) => setTimeout(r, 200))
    await settle()
    expect(view.find('.mho').exists()).toBe(false)
    expect(state(h, 'p', 'page')).toBe('paused')       // back to what the home says
    expect(state(h, 'a', 'backdrop')).toBe('active')
  })

  it('never attaches or mounts an embed for a card: an application with its own mount is a placeholder', async () => {
    const h = homeOf(appsWithEmbeds())
    const attach = vi.spyOn(h.embedOf('p', 'page')!, 'attach')
    const w = overview(h)
    await settle()
    expect(attach).not.toHaveBeenCalled()
    expect(card(w, 'p').find('.mho-hold').exists()).toBe(true)
    expect(card(w, 'p').find('.mho-hold__name').text()).toBe('paint')
    expect(card(w, 'a').find('.mho-hold--backdrop').exists()).toBe(true)
    expect(card(w, 'p').find('[data-mhm-embed], .mhm-embed').exists()).toBe(false)
  })

  it('draws the page slot of an application that has neither mount nor component, not active', async () => {
    apps.register({ id: 'slotty', name: 'Slotty' } as any)
    const h = homeOf({ v: 1, pages: [{ id: 'a', kind: 'grid', tiles: [] }, { id: 's', kind: 'app', app: 'slotty', tiles: [] }] })
    const w = overview(h, {}, { page: ({ page, active }: any) => h2('u', `${page.id}:${active}`) })
    await settle()
    expect(card(w, 's').find('u').text()).toBe('s:false')
  })
})
const h2 = (tag: string, text: string) => h(tag, text)

describe('MHomeOverview texts', () => {
  it('speaks French by default and English with the language of createMastok', async () => {
    const fr = overview(homeOf())
    await settle()
    expect(fr.find('.mho__done').text().replace(/^[A-Z]{2}/, '')).toBe(MHOME_TEXTS_FR.done)
    expect(MHOME_TEXTS_FR.done).toBe('Terminé')
    const en = overview(homeOf(), {}, {}, { plugins: [createMastok({ locale: 'en' })] })
    await settle()
    expect(en.attributes('aria-label')).toBe('All pages')
    expect(en.find('[data-mho-add]').text().replace(/^[A-Z]{2}/, '')).toBe('New page')
    expect(en.find('.mho__done').text().replace(/^[A-Z]{2}/, '')).toBe('Done')
    expect(card(en, 'c').find('.mho-card__name').text()).toBe('Page 3')
    expect(card(en, 'a').find('[data-mho-remove]').attributes('aria-label')).toBe('Delete Maison')
    expect(card(en, 'a').find('[data-mho-grip]').attributes('aria-label')).toBe('Move page Maison')
    expect(card(fr, 'a').find('[data-mho-grip]').attributes('aria-label')).toBe('Déplacer la page Maison')
    expect(MHOME_TEXTS_EN.confirmYes).toBe('Delete')
    expect(Object.keys(MHOME_TEXTS_EN).sort()).toEqual(Object.keys(MHOME_TEXTS_FR).sort())
  })

  it('takes the texts of the prop, and of provideMHomeTexts', async () => {
    const w = overview(homeOf(), { texts: { add: 'Ajouter une page', done: 'Fermer' } })
    await settle()
    expect(w.find('[data-mho-add]').text().replace(/^[A-Z]{2}/, '')).toBe('Ajouter une page')
    expect(w.find('.mho__done').text().replace(/^[A-Z]{2}/, '')).toBe('Fermer')
    const Parent = defineComponent({
      setup() {
        provideMHomeTexts({ add: 'Créer' })
        return () => h(MHomeOverview as any, { home: homeOf(), apps })
      },
    })
    const p = mount(Parent, { attachTo: host() })
    wrappers.push(p as any)
    await settle()
    expect(p.find('[data-mho-add]').text().replace(/^[A-Z]{2}/, '')).toBe('Créer')
  })
})

describe('MHome with the overview', () => {
  function view(h: Home, props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
    const w = mount(MHome as any, { props: { home: h, apps, ...props }, slots, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
    wrappers.push(w)
    return w
  }

  it('is the same without overview: no view, no button, no extra class', async () => {
    const w = view(homeOf())
    await settle()
    expect(w.find('.mho').exists()).toBe(false)
    expect(w.find('.mhm__ov-btn').exists()).toBe(false)
    expect(w.classes()).toEqual(['mhm', 'mhm--nav'])
    expect(w.findAll('.mpg-nav button')).toHaveLength(3)
  })

  it('draws a button at the end of the bar that opens the view, and v-model:overview follows it', async () => {
    const open = ref(false)
    const Host = defineComponent({
      setup() {
        return () => h(MHome as any, { home: homeOf(), apps, overviewButton: true, overview: open.value, 'onUpdate:overview': (v: boolean) => (open.value = v) })
      },
    })
    const w = mount(Host, { attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } })
    wrappers.push(w as any)
    await settle()
    const btn = w.find('.mpg-nav .mhm__ov-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-label')).toBe('Toutes les pages')
    expect(w.find('.mpg-nav').element.lastElementChild).toBe(btn.element)
    expect(w.find('.mho').exists()).toBe(false)
    await btn.trigger('click')
    await settle()
    expect(open.value).toBe(true)
    expect(w.find('.mho').exists()).toBe(true)
    expect(w.classes()).toContain('mhm--ov')
    await w.find('.mho__done').trigger('click')
    await settle()
    expect(open.value).toBe(false)
    await new Promise((r) => setTimeout(r, 450))
    await settle()
    expect(w.find('.mho').exists()).toBe(false)
    expect(w.classes()).not.toContain('mhm--ov')
  })

  it('opens from the prop, goes to the chosen page and closes, and exposes openOverview and closeOverview', async () => {
    const h = homeOf()
    const w = view(h, { overview: true })
    await settle()
    expect(w.find('.mho').exists()).toBe(true)
    expect(w.classes()).toContain('mhm--ov-hold')   // already open: the track is out of the way
    await w.find('[data-mho-card="b"] .mho-card__face').trigger('click')
    await settle()
    expect(h.pages.current).toBe('b')
    expect(w.emitted('update:overview')).toEqual([[false]])
    await new Promise((r) => setTimeout(r, 500))
    await settle()
    expect(w.find('.mho').exists()).toBe(false)
    w.vm.openOverview()
    await settle()
    expect(w.find('.mho').exists()).toBe(true)
    expect(w.emitted('update:overview')?.at(-1)).toEqual([true])
    w.vm.closeOverview()
    await new Promise((r) => setTimeout(r, 500))
    await settle()
    expect(w.find('.mho').exists()).toBe(false)
  })

  it('passes the slots and the editable flag to the view, and Escape inside it closes it', async () => {
    const w = view(homeOf(), { overview: true, overviewEditable: false }, { widget: () => h('b', { class: 'wid' }, 'x') })
    await settle()
    expect(w.find('[data-mho-add]').exists()).toBe(false)
    expect(w.find('.mho .wid').exists()).toBe(true)
    await w.find('.mho').trigger('keydown', { key: 'Escape' })
    await settle()
    expect(w.emitted('update:overview')).toEqual([[false]])
  })

  it('opens the view from the editing bar with editPages, and comes back to the editing when it closes', async () => {
    const hm = homeOf()
    const w = view(hm, { editing: true, editPages: true })
    await settle()
    const btn = w.find('.mhm__edit .mhm__edit-btn--pages')
    expect(btn.exists()).toBe(true)
    expect(btn.find('.mhm__edit-label').text()).toBe('Pages')
    expect(btn.attributes('aria-label')).toBe('Pages')
    await btn.trigger('click')
    await settle()
    expect(w.emitted('update:editing')).toEqual([[false]])
    expect(w.emitted('update:overview')).toEqual([[true]])
    expect(w.find('.mho').exists()).toBe(true)
    expect(w.find('.mhm__edit').exists()).toBe(false)
    // a page is chosen: the view closes on it, then the editing is back
    await w.find('[data-mho-card="b"] .mho-card__face').trigger('click')
    await new Promise((r) => setTimeout(r, 500))
    await settle()
    expect(hm.pages.current).toBe('b')
    expect(w.find('.mho').exists()).toBe(false)
    expect(w.emitted('update:editing')).toEqual([[false], [true]])
    expect(w.find('.mhm__edit').exists()).toBe(true)
  })

  it('has no Pages button without editPages, and an overview opened another way does not start the editing', async () => {
    const w = view(homeOf(), { editing: true })
    await settle()
    expect(w.find('.mhm__edit').exists()).toBe(true)
    expect(w.find('.mhm__edit-btn--pages').exists()).toBe(false)
    w.vm.openOverview()
    await settle()
    w.vm.closeOverview()
    await new Promise((r) => setTimeout(r, 500))
    await settle()
    expect(w.emitted('update:editing')).toEqual([[false]])
    expect(w.find('.mhm__edit').exists()).toBe(false)
  })

  it('does not come back to the editing when the page chosen is not a grid', async () => {
    apps.register({ id: 'clock', name: 'Clock' })
    const hm = homeOf({ v: 1, pages: [{ id: 'a', kind: 'grid', tiles: [tile('t1', 0, 0)] }, { id: 'p', name: 'Clock', kind: 'app', app: 'clock', tiles: [] }] })
    const w = view(hm, { editing: true, editPages: true })
    await settle()
    await w.find('.mhm__edit-btn--pages').trigger('click')
    await settle()
    await w.find('[data-mho-card="p"] .mho-card__face').trigger('click')
    await new Promise((r) => setTimeout(r, 500))
    await settle()
    expect(hm.pages.current).toBe('p')
    expect(w.emitted('update:editing')).toEqual([[false]])
    expect(w.find('.mhm__edit').exists()).toBe(false)
  })

  it('cuts the zoom short when the view is opened and closed again at once', async () => {
    const w = view(homeOf())
    await settle()
    w.vm.openOverview()
    w.vm.closeOverview()
    await new Promise((r) => setTimeout(r, 600))
    await settle()
    expect(w.find('.mho').exists()).toBe(false)
    expect(w.classes()).not.toContain('mhm--ov')
  })
})

describe('overviewLayout', () => {
  const base = { height: 800, aspect: 1.5, top: 72, bar: 44, gap: 16, pad: 32 }

  it('keeps two cards on one row, centred', () => {
    const l = overviewLayout({ ...base, width: 1200, count: 2 })
    expect(l.cols).toBe(2)
    expect(l.rows).toBe(1)
    expect(l.scrolls).toBe(false)
    expect(l.slot(0).y).toBe(l.slot(1).y)
    expect(l.left * 2 + 2 * l.cardW + l.gap).toBeGreaterThanOrEqual(1199)
    expect(l.left * 2 + 2 * l.cardW + l.gap).toBeLessThanOrEqual(1200)
    expect(l.cardH).toBe(Math.round(l.cardW / 1.5))
  })

  it('takes the number of columns that makes the largest cards, and keeps the aspect of the view', () => {
    const l = overviewLayout({ ...base, width: 1200, count: 5 })
    expect(l.cardW).toBeGreaterThanOrEqual(160)
    expect(l.scrolls).toBe(false)
    expect(l.slot(l.cols * l.rows - 1).y + l.itemH).toBeLessThanOrEqual(800)
    const one = overviewLayout({ ...base, width: 1200, count: 1 })
    expect(one.cols).toBe(1)
    const six = overviewLayout({ ...base, width: 1200, count: 6 })
    expect(six.cols * six.rows).toBeGreaterThanOrEqual(6)
    expect(six.cardW / six.cardH).toBeCloseTo(1.5, 1)
  })

  it('has two columns on a phone held upright, and scrolls what does not fit', () => {
    const l = overviewLayout({ width: 390, height: 844, count: 5, aspect: 390 / 844, top: 80, bar: 48, gap: 12, pad: 16 })
    expect(l.cols).toBe(2)
    expect(l.rows).toBe(3)
    expect(l.scrolls).toBe(true)
    expect(l.sheetH).toBeGreaterThan(844)
    expect(l.slot(0).x).toBeGreaterThanOrEqual(16)
    expect(l.slot(1).x + l.cardW).toBeLessThanOrEqual(390 - 16 + 1)
  })

  it('never makes a card narrower than 160 px: it scrolls instead', () => {
    const l = overviewLayout({ width: 1000, height: 400, count: 24, aspect: 2.5, top: 72, bar: 44, gap: 16, pad: 32 })
    expect(l.cardW).toBeGreaterThanOrEqual(160)
    expect(l.scrolls).toBe(true)
    expect(l.sheetH).toBeGreaterThan(400)
    expect(l.cols).toBeLessThanOrEqual(24)
  })

  it('stacks the bar of a narrow card (two rows) and keeps one row for a wide one', () => {
    const phone = { width: 390, height: 844, count: 5, aspect: 390 / 844, top: 80, bar: 44, gap: 12, pad: 16 }
    const one = overviewLayout(phone)
    expect(one.stacked).toBe(false)
    const l = overviewLayout({ ...phone, stackedBar: 88 })
    expect(l.cardW).toBeLessThan(200)
    expect(l.stacked).toBe(true)
    expect(l.bar).toBe(88)
    expect(l.itemH).toBe(l.cardH + 88)
    const wide = overviewLayout({ ...base, width: 1200, count: 4, stackedBar: 88 })
    expect(wide.stacked).toBe(false)
    expect(wide.bar).toBe(44)
  })

  it('finds the nearest slot, reorders and picks a free page id', () => {
    const l = overviewLayout({ ...base, width: 1200, count: 4 })
    const s = l.slot(2)
    expect(nearestSlot(l, 4, s.x + 5, s.y + 5)).toBe(2)
    expect(nearestSlot(l, 2, s.x + 5, s.y + 5)).toBeLessThan(2)
    expect(reordered(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a'])
    expect(reordered(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
    expect(reordered(['a', 'b'], 'x', 0)).toEqual(['a', 'b'])
    expect(freePageId(['a', 'page-3'])).toBe('page-4')
    expect(freePageId([])).toBe('page-1')
  })
})
