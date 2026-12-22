import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPages, type Pages } from 'gesture-os/pages'
import { createApps, type Apps } from 'gesture-os/apps'
import { MPages, MPagesNav } from '../src/pages'
import { MAppStage } from '../src/apps'
import { MPresence, MPresenceAvatars, type CursorLike, type ParticipantLike, type PlaceLike, type PlacesLike, type PlaceCanvasLike, type PresenceLike } from '../src/presence'

const P = (id: string, extra: Partial<ParticipantLike> = {}): ParticipantLike => ({
  id, name: `Nom ${id}`, color: '#3366cc', role: 'full', owner: false, self: false, cursor: null, following: null, kind: 'own', ...extra,
})
const team = () => [
  P('me', { self: true, name: 'Moi', color: '#16a34a', kind: 'self' }),
  P('ada', { name: 'Ada', color: '#d4143c' }),
  P('bob', { name: 'Bob', color: '#f5d90a' }),
  P('eve', { name: 'Eve', color: '#7c3aed' }),
  P('zoe', { name: 'Zoe', color: '#0d9488' }),
  P('kim', { name: 'Kim', color: '#ea580c' }),
]

/** A presence made of plain objects: one emitter per event and a spy on what is published. */
function fakePresence(list: ParticipantLike[] = team()) {
  const sets = {
    participants: new Set<(l: readonly ParticipantLike[]) => void>(),
    cursor: new Set<(e: { id: string; cursor: CursorLike | null }) => void>(),
    follow: new Set<(e: { id: string | null }) => void>(),
    role: new Set<(e: { role: string }) => void>(),
  }
  const cursor = vi.fn()
  const presence = {
    get self() { return list.find((p) => p.self)! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor,
    follow: () => true,
    setRole: () => true,
    on(type: keyof typeof sets, fn: never) {
      const set = sets[type] as Set<unknown>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as unknown as PresenceLike
  return {
    presence,
    cursor,
    emitCursor(id: string, c: CursorLike | null) {
      const p = list.find((x) => x.id === id)
      if (p) p.cursor = c
      sets.cursor.forEach((f) => f({ id, cursor: c }))
    },
  }
}

/** Places made of plain objects: who is where, and the spaces gesture-os gives. */
function fakePlaces(mine: Partial<PlaceLike> = {}) {
  const here: Record<string, PlaceLike> = {}
  let me: PlaceLike = { page: null, app: null, canvases: [], ...mine }
  const place = new Set<(e: { id: string; place: PlaceLike }) => void>()
  const hereSet = new Set<(l: readonly ParticipantLike[]) => void>()
  const space = (p: PlaceLike = me) => (p.app ? `app:${p.app}` : p.page ? `page:${p.page}` : p.at ? `canvas:${p.at}` : '')
  const places: PlacesLike = {
    place: () => me,
    placeOf: (id) => here[id] ?? null,
    together: () => true,
    here: () => [],
    space,
    on(type: string, fn: never) {
      const set = (type === 'place' ? place : hereSet) as Set<unknown>
      set.add(fn)
      return () => { set.delete(fn) }
    },
  } as PlacesLike
  return {
    places,
    spaceSpy: vi.spyOn(places, 'space'),
    setMine(p: Partial<PlaceLike>) { me = { page: null, app: null, canvases: [], ...p }; place.forEach((f) => f({ id: 'me', place: me })) },
    move(id: string, p: Partial<PlaceLike>) { here[id] = { page: null, app: null, canvases: [], ...p }; place.forEach((f) => f({ id, place: here[id]! })) },
    leave(id: string) { delete here[id]; place.forEach((f) => f({ id, place: { page: null, app: null, canvases: [] } })) },
  }
}

const PAGES = [{ id: 'home', name: 'Maison' }, { id: 'media', name: 'Musique' }, { id: 'clock', name: 'Horloge' }]
const BOX = { left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect

let pages: Pages
let apps: Apps<any>
let wrappers: VueWrapper[] = []
beforeEach(() => {
  pages = createPages({ pages: PAGES })
  apps = createApps()
  document.body.innerHTML = '<div id="host"></div>'
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  pages.destroy()
  apps.destroy()
})

const host = () => document.getElementById('host')!
function track(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  const w = mount(MPages as any, {
    props: { pages, ...props },
    slots: { default: (s: any) => h('p', { class: 'c' }, s.page.id), ...slots },
    attachTo: host(),
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
function stage(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  const w = mount(MAppStage as any, { props: { apps, ...props }, slots, attachTo: host() }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
function bar(props: Record<string, unknown> = {}) {
  const w = mount(MPagesNav as any, { props: { pages, ...props }, attachTo: host() }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await flushPromises(); await nextTick(); await flushPromises() }
const cursorsIn = (w: VueWrapper<any>, sel: string) => w.findAll(`${sel} .mp-cursor`).map((c) => c.attributes('data-participant'))
const move = (el: Element, x = 100, y = 50) => {
  el.getBoundingClientRect = () => BOX
  el.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }))
}
const paint = () => apps.register({ id: 'paint', name: 'Peinture', icon: 'palette', color: '#336699', mount: () => ({ unmount() {} }) } as any)
const other = () => apps.register({ id: 'notes', name: 'Notes', icon: 'file', color: '#993366', mount: () => ({ unmount() {} }) } as any)

describe('without presence, nothing changes', () => {
  it('MPages draws what it drew', async () => {
    const w = track({ keepMounted: false })
    await flush()
    expect(w.html()).toBe(`<div class="mpg mpg--x" style="touch-action: pan-y;">
  <div class="mpg__track" style="transform: translate3d(0%, 0, 0);">
    <section class="mpg__page mpg__page--shown" aria-label="Maison" data-mpg-page="home">
      <p class="c">home</p>
    </section>
    <section class="mpg__page" aria-label="Musique" inert="" data-mpg-page="media">
      <p class="c">media</p>
    </section>
    <section class="mpg__page" aria-label="Horloge" inert="" data-mpg-page="clock">
      <!--v-if-->
    </section>
  </div>
</div>`)
    expect(w.find('.mp-cursors').exists()).toBe(false)
  })

  it('MPagesNav draws what it drew, even with places and no presence of anyone else', async () => {
    const w = bar()
    await flush()
    expect(w.html()).toBe('<nav class="mpg-nav mpg-nav--still" aria-label="Pages" style="--mpg-bar-x: 0px; --mpg-bar-w: 0px;"><span class="mpg-nav__bar" aria-hidden="true"></span><button type="button" class="mpg-nav__btn mpg-nav__btn--on" aria-label="Aller à Maison" aria-current="page" data-mpg-nav="home"><span class="mpg-nav__initials" aria-hidden="true">MA</span></button><button type="button" class="mpg-nav__btn" aria-label="Aller à Musique" data-mpg-nav="media"><span class="mpg-nav__initials" aria-hidden="true">MU</span></button><button type="button" class="mpg-nav__btn" aria-label="Aller à Horloge" data-mpg-nav="clock"><span class="mpg-nav__initials" aria-hidden="true">HO</span></button></nav>')
    const { places } = fakePlaces({ page: 'home' })
    const w2 = bar({ places })
    await flush()
    expect(w2.findAll('.mpg-nav__dot')).toHaveLength(0)
    expect(w2.findAll('.mpg-nav__btn').map((b) => b.attributes('aria-label'))).toEqual(['Aller à Maison', 'Aller à Musique', 'Aller à Horloge'])
  })

  it('MAppStage draws what it drew', async () => {
    paint()
    void apps.open('paint')
    const w = stage()
    await flush()
    const run = apps.runs()[0]!.run
    // `ma-app--pre` comes off a frame or two after the mount: not part of what is compared.
    expect(w.html().replace(' ma-app--pre', '')).toBe(`<div class="ma-stage">
  <div class="ma-app ma-app--active ma-app--active" data-ma-app="${run}" data-ma-state="active" data-gos-app="${run}" data-gos-state="active"></div>
</div>`)
    expect(w.find('.ma-layer').exists()).toBe(false)
  })

  it('a view without presence publishes nothing and listens to nothing', async () => {
    const f = fakePresence()
    const w = track()
    move(w.find('[data-mpg-page="home"]').element)
    expect(f.cursor).not.toHaveBeenCalled()
  })
})

describe('MPages with presence', () => {
  it('draws a cursor of the space of page 2 in page 2 only', async () => {
    const f = fakePresence()
    const { places } = fakePlaces({ page: 'home' })
    const w = track({ presence: f.presence, places })
    await flush()
    expect(w.findAll('.mp-cursors')).toHaveLength(3)   // one per mounted page
    f.emitCursor('ada', { x: 0.5, y: 0.5, space: 'page:media' })
    f.emitCursor('bob', { x: 0.2, y: 0.2, space: 'page:home' })
    await flush()
    expect(cursorsIn(w, '[data-mpg-page="media"]')).toEqual(['ada'])
    expect(cursorsIn(w, '[data-mpg-page="home"]')).toEqual(['bob'])
    expect(cursorsIn(w, '[data-mpg-page="clock"]')).toEqual([])
  })

  it('the cursors sit in the page\'s own box, so they glide with it', async () => {
    const f = fakePresence()
    const w = track({ presence: f.presence })
    await flush()
    const media = w.find('[data-mpg-page="media"]')
    expect(media.find('.mp-cursors').exists()).toBe(true)
    expect(w.find('.mpg__track > .mp-cursors').exists()).toBe(false)
  })

  it('without places the space of a page is page:<id>', async () => {
    const f = fakePresence()
    const w = track({ presence: f.presence })
    f.emitCursor('ada', { x: 0.5, y: 0.5, space: 'page:clock' })
    await flush()
    expect(cursorsIn(w, '[data-mpg-page="clock"]')).toEqual(['ada'])
    expect(cursorsIn(w, '[data-mpg-page="home"]')).toEqual([])
  })

  it('asks places for the space of each page', async () => {
    const f = fakePresence()
    const fp = fakePlaces({ page: 'home' })
    track({ presence: f.presence, places: fp.places })
    await flush()
    expect(fp.spaceSpy).toHaveBeenCalledWith({ page: 'media', app: null, canvases: [] })
  })

  it('cursors: false draws none, hideAfter reaches the cursors, the slot replaces them', async () => {
    const f = fakePresence()
    const off = track({ presence: f.presence, cursors: false })
    await flush()
    expect(off.find('.mp-cursors').exists()).toBe(false)

    const timed = track({ presence: f.presence, hideAfter: 500 })
    await flush()
    expect(timed.findAllComponents({ name: 'MPresenceCursors' }).map((c) => c.props('hideAfter'))).toEqual([500, 500, 500])

    const custom = track({ presence: f.presence }, { cursors: (s: any) => h('i', { class: 'mine', 'data-page': s.page.id, 'data-space': s.space }) })
    await flush()
    expect(custom.findAll('.mine').map((e) => e.attributes('data-space'))).toEqual(['page:home', 'page:media', 'page:clock'])
    expect(custom.find('.mp-cursors').exists()).toBe(false)
  })

  it('chat and pings: one pings overlay per page on its own space, the chat input on the current page only', async () => {
    const f = fakePresence()
    const chat = { type: () => true, send: () => true, clear() {}, mine: () => null, messages: () => new Map(), get: () => undefined, maxLength: 80, on: () => () => undefined } as any
    const pings = { ping: vi.fn(), list: () => [], on: () => () => undefined } as any
    const w = track({ presence: f.presence, chat, pings })
    await flush()
    expect(w.findAllComponents({ name: 'MPresencePings' }).map((c) => c.props('space'))).toEqual(['page:home', 'page:media', 'page:clock'])
    expect(w.findAllComponents({ name: 'MPresencePings' }).map((c) => c.props('disabled'))).toEqual([false, true, true])
    expect(w.findAllComponents({ name: 'MCursorChat' })).toHaveLength(1)
    expect(w.find('[data-mpg-page="home"]').findComponent({ name: 'MCursorChat' }).exists()).toBe(true)
    pages.go('media')
    await flush()
    expect(w.findAllComponents({ name: 'MCursorChat' })).toHaveLength(1)
    expect(w.find('[data-mpg-page="media"]').findComponent({ name: 'MCursorChat' }).exists()).toBe(true)
  })

  it('publishes my pointer from the current page only, with its space', async () => {
    const f = fakePresence()
    const { places } = fakePlaces({ page: 'home' })
    const w = track({ presence: f.presence, places })
    await flush()
    move(w.find('[data-mpg-page="media"]').element)
    expect(f.cursor).not.toHaveBeenCalled()
    move(w.find('[data-mpg-page="home"]').element, 50, 25)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0.25, y: 0.25, down: false, space: 'page:home' })
  })

  it('takes my cursor back when the page changes, then publishes from the new page', async () => {
    const f = fakePresence()
    const w = track({ presence: f.presence })
    await flush()
    move(w.find('[data-mpg-page="home"]').element)
    f.cursor.mockClear()
    pages.go('media')
    await flush()
    expect(f.cursor).toHaveBeenCalledTimes(1)
    expect(f.cursor).toHaveBeenCalledWith(null)
    move(w.find('[data-mpg-page="home"]').element)
    expect(f.cursor).toHaveBeenCalledTimes(1)
    move(w.find('[data-mpg-page="media"]').element, 100, 50)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, down: false, space: 'page:media' })
  })

  it('does not send a null when nothing was published', async () => {
    const f = fakePresence()
    track({ presence: f.presence })
    await flush()
    pages.go('media')
    await flush()
    expect(f.cursor).not.toHaveBeenCalled()
  })

  it('the page below stops publishing while an application is in front', async () => {
    const f = fakePresence()
    const fp = fakePlaces({ page: 'home' })
    const w = track({ presence: f.presence, places: fp.places })
    await flush()
    move(w.find('[data-mpg-page="home"]').element)
    f.cursor.mockClear()
    fp.setMine({ page: 'home', app: 'paint' })
    await flush()
    expect(f.cursor).toHaveBeenCalledWith(null)
    f.cursor.mockClear()
    move(w.find('[data-mpg-page="home"]').element)
    expect(f.cursor).not.toHaveBeenCalled()
    fp.setMine({ page: 'home' })
    await flush()
    move(w.find('[data-mpg-page="home"]').element)
    expect(f.cursor).toHaveBeenCalledTimes(1)
  })
})

describe('MAppStage with presence', () => {
  it('draws a cursor of an application in its layer, and moves it from the page to the application', async () => {
    paint()
    const f = fakePresence()
    const fp = fakePlaces({ page: 'home' })
    const pagesW = track({ presence: f.presence, places: fp.places })
    const w = stage({ presence: f.presence, places: fp.places })
    await flush()
    // Ada is on the page: only the page draws her.
    f.emitCursor('ada', { x: 0.3, y: 0.3, space: 'page:home' })
    await flush()
    expect(cursorsIn(pagesW, '[data-mpg-page="home"]')).toEqual(['ada'])
    expect(w.findAll('.ma-layer')).toHaveLength(0)

    // The application opens on both sides; she moves into it.
    void apps.open('paint')
    fp.setMine({ page: 'home', app: 'paint' })
    fp.move('ada', { page: 'home', app: 'paint' })
    await flush()
    const run = apps.runs()[0]!.run
    expect(w.find(`[data-ma-layer="${run}"]`).exists()).toBe(true)
    f.emitCursor('ada', { x: 0.6, y: 0.6, space: 'app:paint' })
    await flush()
    expect(cursorsIn(w, `[data-ma-layer="${run}"]`)).toEqual(['ada'])
    expect(cursorsIn(pagesW, '[data-mpg-page="home"]')).toEqual([])
  })

  it('the layer is a sibling of the host, never inside it', async () => {
    paint()
    void apps.open('paint')
    const f = fakePresence()
    const w = stage({ presence: f.presence })
    await flush()
    const run = apps.runs()[0]!.run
    expect(w.find(`[data-ma-app="${run}"] .ma-layer`).exists()).toBe(false)
    expect(w.find(`[data-ma-app="${run}"]`).element.children).toHaveLength(0)
    expect(w.find(`.ma-stage > [data-ma-layer="${run}"]`).exists()).toBe(true)
  })

  it('publishes my pointer from the application in front only, with app:<id>', async () => {
    paint()
    other()
    void apps.open('paint')
    await flush()
    void apps.open('notes')
    const f = fakePresence()
    const w = stage({ presence: f.presence })
    await flush()
    const runs = apps.runs()
    const front = runs.find((r) => r.state === 'active')!
    const back = runs.find((r) => r.state !== 'active')
    expect(front.app).toBe('notes')
    if (back) {
      move(w.find(`[data-ma-app="${back.run}"]`).element)
      expect(f.cursor).not.toHaveBeenCalled()
    }
    move(w.find(`[data-ma-app="${front.run}"]`).element, 20, 10)
    expect(f.cursor).toHaveBeenLastCalledWith({ x: 0.1, y: 0.1, down: false, space: 'app:notes' })
  })

  it('takes my cursor back when the application in front changes', async () => {
    paint()
    other()
    void apps.open('paint')
    const f = fakePresence()
    const w = stage({ presence: f.presence })
    await flush()
    const first = apps.runs().find((r) => r.state === 'active')!
    move(w.find(`[data-ma-app="${first.run}"]`).element)
    f.cursor.mockClear()
    void apps.open('notes')
    await flush()
    expect(f.cursor).toHaveBeenCalledWith(null)
  })

  it('draws no layer for embeds', async () => {
    paint()
    const f = fakePresence()
    const w = stage({ presence: f.presence, role: 'backdrop' })
    await flush()
    expect(w.find('.ma-layer').exists()).toBe(false)
  })
})

describe('MPagesNav with places', () => {
  const setup = (extra: Record<string, unknown> = {}) => {
    const f = fakePresence()
    const fp = fakePlaces({ page: 'home' })
    const w = bar({ places: fp.places, presence: f.presence, ...extra })
    return { f, fp, w }
  }
  const dots = (w: VueWrapper<any>, id: string) => w.findAll(`[data-mpg-nav="${id}"] .mpg-nav__dot`)

  it('shows a dot per person on each page, in their colour, never mine', async () => {
    const { fp, w } = setup()
    fp.move('ada', { page: 'media' })
    fp.move('bob', { page: 'media' })
    fp.move('eve', { page: 'clock' })
    fp.move('me', { page: 'home' })   // a place for me, whatever it says: no dot
    await flush()
    expect(dots(w, 'media').map((d) => d.attributes('data-mpg-dot'))).toEqual(['ada', 'bob'])
    expect(dots(w, 'media').map((d) => d.attributes('style'))).toEqual(['--mpg-dot: #d4143c;', '--mpg-dot: #f5d90a;'])
    expect(dots(w, 'clock').map((d) => d.attributes('data-mpg-dot'))).toEqual(['eve'])
    expect(dots(w, 'home')).toHaveLength(0)
  })

  it('shows three at most, then +N', async () => {
    const { fp, w } = setup()
    for (const id of ['ada', 'bob', 'eve', 'zoe', 'kim']) fp.move(id, { page: 'media' })
    await flush()
    const items = dots(w, 'media')
    expect(items.map((d) => d.attributes('data-mpg-dot'))).toEqual(['ada', 'bob', 'eve', '+'])
    expect(items[3]!.text()).toBe('+2')
    expect(w.find('[data-mpg-nav="media"] .mpg-nav__dots').attributes('aria-hidden')).toBe('true')
  })

  it('follows placeOf as people move, arrive and leave', async () => {
    const { fp, w } = setup()
    fp.move('ada', { page: 'media' })
    await flush()
    expect(dots(w, 'media')).toHaveLength(1)
    fp.move('ada', { page: 'clock' })
    await flush()
    expect(dots(w, 'media').filter((d) => !d.classes().includes('mpg-dot-leave-active'))).toHaveLength(0)
    expect(dots(w, 'clock').map((d) => d.attributes('data-mpg-dot'))).toContain('ada')
    fp.leave('ada')
    await flush()
    expect(dots(w, 'clock').filter((d) => !d.classes().includes('mpg-dot-leave-active'))).toHaveLength(0)
  })

  it('completes the aria-label of the button', async () => {
    const { fp, w } = setup()
    fp.move('ada', { page: 'media' })
    fp.move('bob', { page: 'media' })
    fp.move('eve', { page: 'clock' })
    await flush()
    const label = (id: string) => w.find(`[data-mpg-nav="${id}"]`).attributes('aria-label')
    expect(label('media')).toBe('Aller à Musique, 2 personnes')
    expect(label('clock')).toBe('Aller à Horloge, 1 personne')
    expect(label('home')).toBe('Aller à Maison')
  })

  it('the texts can be replaced', async () => {
    const { fp, w } = setup({ texts: { goPeople: 'Go to {name}, {n} people', goPerson: 'Go to {name}, {n} person' } })
    fp.move('ada', { page: 'media' })
    fp.move('bob', { page: 'media' })
    await flush()
    expect(w.find('[data-mpg-nav="media"]').attributes('aria-label')).toBe('Go to Musique, 2 people')
  })

  it('the dots never take room: they are out of the flow of the button', async () => {
    const { fp, w } = setup()
    fp.move('ada', { page: 'media' })
    await flush()
    const el = w.find('[data-mpg-nav="media"] .mpg-nav__dots').element
    expect(el.parentElement!.tagName).toBe('BUTTON')
    expect(w.find('[data-mpg-nav="media"]').element.children).toHaveLength(2)   // the initials and the dots
  })

  it('without a presence, only those who share my page are known (places.here)', async () => {
    const fp = fakePlaces({ page: 'home' })
    fp.places.here = () => [P('me', { self: true }), P('ada', { color: '#d4143c' })]
    const w = bar({ places: fp.places })
    fp.move('ada', { page: 'home' })
    await flush()
    expect(dots(w, 'home').map((d) => d.attributes('data-mpg-dot'))).toEqual(['ada'])
  })
})

describe('MPresence and MPresenceAvatars with a canvas', () => {
  function fakeCanvas(id: string, shown: ParticipantLike[]) {
    let list = shown
    const heres = new Set<(l: readonly ParticipantLike[]) => void>()
    const canvas: PlaceCanvasLike = {
      id,
      space: `canvas:${id}`,
      shown: true,
      here: () => list,
      on(type: string, fn: never) {
        if (type !== 'here') return () => undefined
        heres.add(fn)
        return () => { heres.delete(fn) }
      },
    } as PlaceCanvasLike
    return { canvas, set(next: ParticipantLike[]) { list = next; heres.forEach((f) => f(next)) }, listeners: () => heres.size }
  }

  it('MPresence draws only the cursors of canvas.space', async () => {
    const f = fakePresence()
    const { canvas } = fakeCanvas('view3d', [])
    const w = mount(MPresence as any, { props: { presence: f.presence, canvas }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    f.emitCursor('ada', { x: 0.5, y: 0.5, space: 'canvas:view3d' })
    f.emitCursor('bob', { x: 0.5, y: 0.5, space: 'canvas:bench' })
    f.emitCursor('eve', { x: 0.5, y: 0.5, space: 'page:home' })
    await flush()
    expect(w.findAll('.mp-cursor').map((c) => c.attributes('data-participant'))).toEqual(['ada'])
  })

  it('the space prop wins over the canvas, and without either nothing changes', async () => {
    const f = fakePresence()
    const { canvas } = fakeCanvas('view3d', [])
    const w = mount(MPresence as any, { props: { presence: f.presence, canvas, space: 'canvas:bench' }, attachTo: host() }) as VueWrapper<any>
    const bare = mount(MPresence as any, { props: { presence: f.presence }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w, bare)
    f.emitCursor('ada', { x: 0.5, y: 0.5, space: 'canvas:view3d' })
    f.emitCursor('bob', { x: 0.5, y: 0.5, space: 'canvas:bench' })
    await flush()
    expect(w.findAll('.mp-cursor').map((c) => c.attributes('data-participant'))).toEqual(['bob'])
    expect(bare.findAll('.mp-cursor').map((c) => c.attributes('data-participant')).sort()).toEqual(['ada', 'bob'])
  })

  it('MPresence gives the canvas space to the pings and the chat', async () => {
    const f = fakePresence()
    const { canvas } = fakeCanvas('view3d', [])
    const pings = { ping: vi.fn(), list: () => [], on: () => () => undefined } as any
    const w = mount(MPresence as any, { props: { presence: f.presence, canvas, pings }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    const pingsCmp = w.findComponent({ name: 'MPresencePings' })
    expect(pingsCmp.props('space')).toBe('canvas:view3d')
  })

  it('MPresenceAvatars lists only those who show the canvas, and follows canvas.here()', async () => {
    const f = fakePresence()
    const all = f.presence.participants()
    const fc = fakeCanvas('view3d', [all[0]!, all[1]!])
    const w = mount(MPresenceAvatars as any, { props: { presence: f.presence, canvas: fc.canvas, max: 10 }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    await flush()
    const ids = () => w.findAll('.mp-avatar').map((a) => a.attributes('data-participant'))
    expect(w.findAll('.mp-avatar')).toHaveLength(2)
    fc.set([all[0]!, all[1]!, all[2]!, all[3]!])
    await flush()
    expect(w.findAll('.mp-avatar')).toHaveLength(4)
    fc.set([all[2]!])
    await flush()
    expect(w.findAll('.mp-avatar')).toHaveLength(1)
    expect(ids()).toEqual(['bob'])
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(fc.listeners()).toBe(0)
  })

  it('MPresenceAvatars without a canvas lists everyone', async () => {
    const f = fakePresence()
    const w = mount(MPresenceAvatars as any, { props: { presence: f.presence, max: 10 }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    await flush()
    expect(w.findAll('.mp-avatar')).toHaveLength(6)
  })
})
