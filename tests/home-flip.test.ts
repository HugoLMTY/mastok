import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createHome, type Home } from 'gesture-os/home'
import { MHome } from '../src/home'

let home: Home | null = null
let wrappers: VueWrapper[] = []
beforeEach(() => {
  home = null
  document.body.innerHTML = '<div id="host"></div>'
  // No Web Animations here: the card goes from one state to the next at once.
  vi.spyOn(HTMLElement.prototype as any, 'animate', 'get').mockReturnValue(undefined)
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  home?.destroy()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const settle = async () => {
  await flushPromises()
  await nextTick()
  await flushPromises()
}
const tile = (id: string, col: number, row: number) => ({ id, col, row, width: 1, height: 1 })
const DOC = { v: 1, pages: [{ id: 'a', tiles: [tile('w', 0, 0), tile('x', 1, 0)] }, { id: 'b', tiles: [tile('k', 0, 0)] }] }

function view(slots: Record<string, any> = {}, props: Record<string, unknown> = {}) {
  home = createHome({ rules: { limits: { columns: 4, rows: 6 } }, doc: DOC, tileIdleMs: null })
  const w = mount(MHome as any, {
    props: { home, ...props },
    slots: { widget: ({ tile: t }: any) => h('b', { class: `widget-${t.id}` }, t.id), ...slots },
    attachTo: document.getElementById('host')!,
    global: { stubs: { transition: false, 'transition-group': false } },
  }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const back = ({ tile: t, active, close }: any) => h('button', { class: 'the-back', 'data-active': String(active), onClick: close }, `back of ${t.id}`)

describe('MHome: an opened tile', () => {
  it('draws nothing without a `back` slot', async () => {
    const w = view()
    home!.openTile('a', 'w')
    await settle()
    expect(w.find('.mhm-flip').exists()).toBe(false)
    expect(w.find('[data-mhm-tile="w"]').classes()).not.toContain('mhm-tile--lifted')
  })

  it('shows the card with its front and its back, hides the tile, and says when it has stopped turning', async () => {
    const w = view({ back }, { tileName: (t: any) => `Widget ${t.id}` })
    expect(w.find('.mhm-flip').exists()).toBe(false)
    home!.openTile('a', 'w')
    await settle()
    const card = w.find('.mhm-flip__card')
    expect(card.exists()).toBe(true)
    expect(card.attributes('role')).toBe('dialog')
    expect(card.attributes('aria-label')).toBe('Détails de Widget w')
    expect(w.find('.mhm-flip__face--front .widget-w').exists()).toBe(true)      // the tile drawn again
    expect(w.find('.mhm-flip__face--front').attributes('inert')).toBeDefined()
    expect(w.find('.the-back').text()).toBe('back of w')
    expect(w.find('.the-back').attributes('data-active')).toBe('true')
    expect(w.find('.mhm__pages [data-mhm-tile="w"]').classes()).toContain('mhm-tile--lifted')
    expect(w.find('.mhm__pages [data-mhm-tile="x"]').classes()).not.toContain('mhm-tile--lifted')
  })

  it('the `front` slot replaces the front', async () => {
    const w = view({ back, front: ({ tile: t }: any) => h('i', { class: 'own-front' }, t.id) })
    home!.openTile('a', 'w')
    await settle()
    expect(w.find('.mhm-flip__face--front .own-front').exists()).toBe(true)
    expect(w.find('.mhm-flip__face--front .widget-w').exists()).toBe(false)
  })

  it('closes from the scrim, the close button and the back, and puts the tile back', async () => {
    for (const sel of ['.mhm-flip__scrim', '.mhm-flip__close', '.the-back']) {
      const w = view({ back })
      home!.openTile('a', 'w')
      await settle()
      await w.find(sel).trigger('click')
      await settle()
      expect(home!.opened).toBe(null)
      expect(w.find('.mhm-flip').exists()).toBe(false)
      expect(w.find('.mhm__pages [data-mhm-tile="w"]').classes()).not.toContain('mhm-tile--lifted')
      w.unmount()
      home!.destroy()
    }
  })

  it('follows the home: a page change closes it, and a pointer over it keeps it', async () => {
    const w = view({ back })
    home!.openTile('a', 'w')
    await settle()
    const touched = vi.spyOn(home!, 'touchTile')
    await w.find('.mhm-flip').trigger('pointermove')
    expect(touched).toHaveBeenCalled()
    home!.pages.go('b')
    await settle()
    expect(w.find('.mhm-flip').exists()).toBe(false)
  })

  it('opening the overview closes the card', async () => {
    const w = view({ back })
    home!.openTile('a', 'w')
    await settle()
    ;(w.vm as any).openOverview()
    await settle()
    expect(home!.opened).toBe(null)
  })

  it('marks the card open once it has stopped turning, and no longer while it goes back', async () => {
    const turns: (() => void)[] = []
    const animate = () => {
      let done!: () => void
      const finished = new Promise<void>((r) => { done = r })
      turns.push(done)
      return { finished, finish: done, cancel: done }
    }
    vi.spyOn(HTMLElement.prototype as any, 'animate', 'get').mockReturnValue(animate)
    const turned = async () => { turns.splice(0).forEach((done) => done()); await settle() }
    const w = view({ back })
    const classes = () => w.find('.mhm-flip').classes()
    home!.openTile('a', 'w')
    await settle()
    expect(classes()).not.toContain('mhm-flip--open')          // still turning
    await turned()
    expect(classes()).toContain('mhm-flip--open')
    home!.closeTile()
    await settle()
    expect(w.find('.mhm-flip').exists()).toBe(true)
    expect(classes()).not.toContain('mhm-flip--open')          // on its way back, the front is needed again
    await turned()
    expect(w.find('.mhm-flip').exists()).toBe(false)
    // closed in the middle of the opening: never marked open
    home!.openTile('a', 'w')
    await settle()
    home!.closeTile()
    await settle()
    expect(classes()).not.toContain('mhm-flip--open')
    await turned()
    expect(w.find('.mhm-flip').exists()).toBe(false)
  })

  it('a tile that is gone: the card fades as the back alone, flat, without a turned transform', async () => {
    const frames: Keyframe[][] = []
    const animate = (f: Keyframe[]) => {
      frames.push(f)
      return { finished: new Promise<void>(() => {}), finish: () => {}, cancel: () => {} }
    }
    vi.spyOn(HTMLElement.prototype as any, 'animate', 'get').mockReturnValue(animate)
    // The tile has a size when the card leaves it, none when the card closes (happy-dom lays nothing out).
    let box = { left: 0, top: 0, width: 100, height: 100 }
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return (this.hasAttribute('data-mhm-tile') ? box : { left: 0, top: 0, width: 400, height: 300 }) as DOMRect
    })
    const w = view({ back })
    home!.openTile('a', 'w')
    await settle()
    expect(w.find('.mhm-flip').classes()).not.toContain('mhm-flip--still')
    box = { left: 0, top: 0, width: 0, height: 0 }
    frames.length = 0
    home!.closeTile()
    await settle()
    expect(w.find('.mhm-flip').classes()).toContain('mhm-flip--still')
    const card = frames.find((f) => 'transform' in f[0]!)!
    expect(card.map((f) => f.transform)).toEqual(['scale(1)', 'scale(0.8)'])
  })

  it('openTileAt opens the tile of the current page under a point', async () => {
    const w = view({ back })
    const el = w.find('.mhm__pages [data-mhm-page="a"] [data-mhm-tile="x"]').element
    const other = w.find('.mhm__pages [data-mhm-page="b"] [data-mhm-tile="k"]').element
    const hits = vi.fn((x: number) => (x === 1 ? [el] : x === 2 ? [other] : []))
    ;(document as any).elementsFromPoint = hits
    expect((w.vm as any).openTileAt(0, 0)).toBe(false)
    expect((w.vm as any).openTileAt(2, 0)).toBe(false)      // a tile of another page
    expect((w.vm as any).openTileAt(1, 0)).toBe(true)
    expect(home!.opened!.tile.id).toBe('x')
    delete (document as any).elementsFromPoint
  })
})

// Firefox draws what is inside a face turned away, mirrored, when that face has no transform of its own.
describe('MHomeFlip styles', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/home/MHomeFlip.vue'), 'utf8')

  it.each(['front', 'back'])('gives the %s face a transform of its own', (face) => {
    expect(src).toMatch(new RegExp(`^\\.mhm-flip__face--${face} \\{\\n(?:  [^\\n]*\\n)*?  transform: rotateY\\(`, 'm'))
  })
})
