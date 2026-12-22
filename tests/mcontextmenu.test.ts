import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createCommands } from 'gesture-os'
import { createLayoutCore, type LayoutCore } from 'gesture-os/layout'
import { MContextMenu } from '../src/layout'
import menuVue from './fixtures/menu-vue.json'

const spec = {
  ...JSON.parse(JSON.stringify(menuVue)),
}
spec.items.paint = { type: 'action', icon: 'palette', label: 'Peindre', command: 'paint' }
spec.items.rouge = { type: 'action', label: 'Rouge', command: 'paint', args: { c: 'rouge' } }
spec.items.bleu = { type: 'action', label: 'Bleu', command: 'paint', args: { c: 'bleu' } }
spec.items.couleurs = { type: 'menu', icon: 'palette', label: 'Couleur', items: ['rouge', 'bleu'] }
spec.items.vider = { type: 'action', icon: 'trash-2', label: 'Vider', activeLabel: 'Vraiment vider ?', confirm: true }
spec.items.hFils = { type: 'header', label: 'Fils' }
spec.items.rougeSw = { type: 'action', label: 'Rouge vif', command: 'paint', swatch: '#ff0000', active: 'rougeOn' }
spec.items.retirer = { type: 'action', icon: 'trash-2', label: 'Retirer', color: 'danger', command: 'vider' }
spec.items.accent = { type: 'action', icon: 'palette', label: 'Accent', color: 'warning', command: 'paint' }
spec.items.undoKeep = { type: 'action', label: 'Annuler encore', command: 'paint', keepOpen: true }
spec.items.teinte = { type: 'action', label: 'Couleur…', input: 'color', swatch: '#336699', command: 'paint', keepOpen: true }
spec.items.teinteFerme = { type: 'action', label: 'Couleur fermée', input: 'color', command: 'paint' }
spec.menus.piece = { label: 'Pièce', items: ['vueSuivante', '|', 'couleurs', 'vider'] }
spec.menus.piece11 = { label: 'Pièce 1', swatch: '#00aa55', items: ['undoKeep', '|', 'hFils', 'rougeSw', 'retirer', 'accent', '|', 'teinte', 'teinteFerme'] }

spec.items.nEssai = { type: 'note', icon: 'info', label: "Angle : lancer l'essai (Circuit > Essai)" }
spec.items.nSimple = { type: 'note', label: 'Une note sans icône' }
spec.items.plaqueCouleur = { type: 'action', icon: 'palette', label: 'Couleur de la plaque', input: 'swatches', command: 'paint', swatch: 'plaqueColor', swatches: ['#d9d9d9', '#C0392B', '#2e86de', '#27ae60', '#f1c40f'], keepOpen: true }
spec.items.plaqueCarre = { type: 'action', label: 'Plaque carrée', command: 'paint', args: { c: 'carre' } }
spec.items.plaqueRonde = { type: 'action', label: 'Plaque ronde', command: 'paint', args: { c: 'ronde' } }
spec.items.plaqueNote = { type: 'note', label: 'Dans l’accordéon' }
spec.items.plaqueAdd = { type: 'menu', icon: 'plus', label: 'Ajouter une plaque', open: 'inline', items: ['plaqueNote', 'plaqueCarre', 'plaqueRonde'] }
spec.items.plaqueAdd2 = { type: 'menu', label: 'Autre accordéon', open: 'inline', items: ['plaqueRonde'] }
spec.menus.banc = { label: 'Banc', items: ['nEssai', '|', 'plaqueCouleur', 'plaqueAdd', 'plaqueAdd2', '|', 'retirer'] }
spec.menus.bancNotes = { label: 'Notes', items: ['nSimple', 'plaqueCarre'] }

let layout: LayoutCore
let wrappers: VueWrapper[] = []
let state: Record<string, unknown>
const run = vi.fn()
let cmds: ReturnType<typeof createCommands>

const icons = (name: string) => defineComponent({ name: `I-${name}`, props: { size: Number, strokeWidth: Number }, setup: () => () => h('i', { class: 'icon', 'data-name': name }) })

function make(): { w: VueWrapper } {
  const w = mount(MContextMenu, { props: { layout, icons }, attachTo: document.body })
  wrappers.push(w)
  return { w }
}
const body = () => document.body
const rows = () => [...body().querySelectorAll<HTMLElement>('.mcm-row')]
const row = (id: string) => body().querySelector<HTMLElement>(`[data-mcm-id="${id}"]`)!

beforeEach(() => {
  state = { canUndo: true, canRedo: false, hasPieces: true }
  run.mockReset()
  cmds = createCommands()
  for (const name of ['annuler', 'recadrer', 'paint', 'vider']) cmds.command(name, (e) => { run(name, e.args); return true })
  layout = createLayoutCore(spec, { state: () => state, commands: cmds })
  Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  layout?.destroy()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('MContextMenu', () => {
  it('draws nothing while closed, then the menu when it opens, and nothing again once closed', async () => {
    make()
    expect(body().querySelector('.mcm')).toBeNull()
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    expect(body().querySelector('[role="menu"]')).not.toBeNull()
    layout.menu.close()
    await nextTick()
    expect(body().querySelector('.mcm')).toBeNull()
  })

  it('shows the title, the labels, the icons, the shortcuts and the separators', async () => {
    make()
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    expect(body().querySelector('.mcm__title')?.textContent).toBe('Vue')
    expect(row('vueSuivante').textContent).toContain('Vue suivante')
    expect(row('vueSuivante').querySelector('.icon')?.getAttribute('data-name')).toBe('eye')
    expect(row('vueSuivante').querySelector('.mcm-row__key')?.textContent).toBe('V')
    expect(row('annuler').querySelector('.mcm-row__key')?.textContent).toMatch(/Z/)
    expect(row('eclate').querySelector('.icon')).toBeNull()
    expect(row('eclate').querySelector('.mcm-row__icon')).not.toBeNull() // the column is kept, empty
    expect(body().querySelectorAll('[role="separator"]').length).toBe(4)
  })

  it('greys a disabled row out and does not run it', async () => {
    make()
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    const redo = row('retablir')
    expect(redo.getAttribute('aria-disabled')).toBe('true')
    expect(redo.classList.contains('is-disabled')).toBe(true)
    await redo.click()
    expect(run).not.toHaveBeenCalled()
    expect(layout.menu.view()).not.toBeNull()
  })

  it('a click on a row activates it (command run, menu closed)', async () => {
    make()
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    row('annuler').click()
    await nextTick()
    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0]![0]).toBe('annuler')
    expect(body().querySelector('.mcm')).toBeNull()
  })

  it('shows a check mark for an active toggle and says it is checked', async () => {
    const check = { ...state }
    state = { ...check, eclate: true }
    layout.refresh()
    make()
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    const on = row('eclate')
    expect(on.querySelector('.mcm-row__check')).not.toBeNull()
    expect(on.getAttribute('role')).toBe('menuitemcheckbox')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(row('rayonsX').querySelector('.mcm-row__check')).toBeNull()
    expect(row('rayonsX').getAttribute('aria-checked')).toBe('false')
  })

  it('shows an armed confirm entry with its active label', async () => {
    make()
    layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'piece' } })
    await nextTick()
    row('vider').click()
    await nextTick()
    expect(row('vider').classList.contains('is-armed')).toBe(true)
    expect(row('vider').textContent).toContain('Vraiment vider ?')
  })

  it('a submenu row has a chevron and opens its panel on a click, and on a hover after a delay', async () => {
    make()
    layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'piece' } })
    await nextTick()
    const sub = row('couleurs')
    expect(sub.getAttribute('aria-haspopup')).toBe('menu')
    expect(sub.getAttribute('aria-expanded')).toBe('false')
    expect(sub.querySelector('.mcm-row__chevron')).not.toBeNull()
    sub.click()
    await nextTick()
    expect(body().querySelectorAll('[role="menu"]').length).toBe(2)
    expect(row('couleurs').getAttribute('aria-expanded')).toBe('true')
    expect(row('rouge').textContent).toContain('Rouge')
    layout.menu.close()
    await nextTick()

    vi.useFakeTimers()
    layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'piece' } })
    await nextTick()
    row('couleurs').dispatchEvent(new Event('pointerenter'))
    expect(body().querySelectorAll('[role="menu"]').length).toBe(1)
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(body().querySelectorAll('[role="menu"]').length).toBe(2)
    // hovering a plain row of the first level closes the submenu again
    row('vueSuivante').dispatchEvent(new Event('pointerenter'))
    await nextTick()
    expect(body().querySelectorAll('[role="menu"]').length).toBe(1)
  })

  it('closes on Escape, on a press outside, on a resize and on a scroll, not on a press inside', async () => {
    make()
    const reopen = async () => { layout.menu.open({ at: { x: 40, y: 50 } }); await nextTick() }
    await reopen()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(layout.menu.view()).toBeNull()

    await reopen()
    row('vueSuivante').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(layout.menu.view()).not.toBeNull()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(layout.menu.view()).toBeNull()

    await reopen()
    window.dispatchEvent(new Event('resize'))
    expect(layout.menu.view()).toBeNull()

    await reopen()
    document.dispatchEvent(new Event('scroll'))
    expect(layout.menu.view()).toBeNull()

    await reopen()
    window.dispatchEvent(new Event('blur'))
    expect(layout.menu.view()).toBeNull()
  })

  it('forwards the keys to layout.menu.key while open, and prevents the default when it used them', async () => {
    make()
    const key = vi.spyOn(layout.menu, 'key')
    layout.menu.open({ at: { x: 40, y: 50 }, source: 'key' })
    await nextTick()
    expect(row('vueSuivante').classList.contains('is-focused')).toBe(true)
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    window.dispatchEvent(down)
    await nextTick()
    expect(key).toHaveBeenCalledWith('ArrowDown')
    expect(down.defaultPrevented).toBe(true)
    expect(row('recadrer').classList.contains('is-focused')).toBe(true)
    const other = new KeyboardEvent('keydown', { key: 'q', bubbles: true, cancelable: true })
    window.dispatchEvent(other)
    expect(other.defaultPrevented).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await nextTick()
    expect(run.mock.calls[0]![0]).toBe('recadrer')
  })

  it('stops listening once closed (keys no longer reach the layout)', async () => {
    make()
    const key = vi.spyOn(layout.menu, 'key')
    layout.menu.open({ at: { x: 40, y: 50 } })
    await nextTick()
    layout.menu.close()
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(key).not.toHaveBeenCalled()
  })

  describe('position', () => {
    const size = (w: number, h: number) => {
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(w)
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(h)
    }
    afterEach(() => vi.restoreAllMocks())
    const panel = () => body().querySelector<HTMLElement>('.mcm')!

    it('sits at the point when it fits', async () => {
      size(300, 400)
      make()
      layout.menu.open({ at: { x: 100, y: 120 } })
      await nextTick(); await nextTick()
      expect(panel().style.left).toBe('100px')
      expect(panel().style.top).toBe('120px')
    })

    it('flips left and up when it would overflow, and stays inside the viewport', async () => {
      size(300, 400)
      make()
      layout.menu.open({ at: { x: 900, y: 700 } })
      await nextTick(); await nextTick()
      expect(panel().style.left).toBe('600px')
      expect(panel().style.top).toBe('300px')
      layout.menu.open({ at: { x: 100, y: 780 } })
      await nextTick(); await nextTick()
      expect(Number.parseFloat(panel().style.top)).toBeGreaterThanOrEqual(8)
      expect(Number.parseFloat(panel().style.top) + 400).toBeLessThanOrEqual(792)
    })

    it('a menu taller than the viewport is held to the margin', async () => {
      size(300, 900)
      make()
      layout.menu.open({ at: { x: 10, y: 500 } })
      await nextTick(); await nextTick()
      expect(panel().style.top).toBe('8px')
    })
  })

  describe('v1.1 entries', () => {
    const open = async () => {
      make()
      layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'piece11' } })
      await nextTick()
    }
    const hex = (el: HTMLElement) => el.style.background

    it('draws a header as a presentation line that is neither clickable nor focusable', async () => {
      await open()
      const h = body().querySelector<HTMLElement>('.mcm__header')!
      expect(h.textContent).toBe('Fils')
      expect(h.getAttribute('role')).toBe('presentation')
      expect(h.hasAttribute('tabindex')).toBe(false)
      expect(h.classList.contains('mcm-row')).toBe(false)
      expect(h.hasAttribute('data-mcm-id')).toBe(false)
      h.click()
      await nextTick()
      expect(run).not.toHaveBeenCalled()
      expect(layout.menu.view()).not.toBeNull()
      for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown']) window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
      await nextTick()
      expect(layout.menu.view()?.focus).not.toBe('hFils')
    })

    it('draws the swatch of the menu before the title', async () => {
      await open()
      const dot = body().querySelector<HTMLElement>('.mcm__title .mcm__title-dot')!
      expect(dot).not.toBeNull()
      expect(hex(dot)).toMatch(/#00aa55|rgb\(0, 170, 85\)/)
      expect(body().querySelector('.mcm__title')?.textContent).toBe('Pièce 1')
    })

    it('draws no title swatch when the menu has none', async () => {
      make()
      layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'piece' } })
      await nextTick()
      expect(body().querySelector('.mcm__title-dot')).toBeNull()
    })

    it('replaces the icon with a round swatch, a check mark over it when active', async () => {
      state = { ...state, rougeOn: true }
      layout.refresh()
      await open()
      const r = row('rougeSw')
      const dot = r.querySelector<HTMLElement>('.mcm-row__dot')!
      expect(hex(dot)).toMatch(/#ff0000|rgb\(255, 0, 0\)/)
      expect(r.querySelector('.icon')).toBeNull()
      expect(r.querySelector('.mcm-row__check')).not.toBeNull()
      state = { ...state, rougeOn: false }
      layout.refresh()
      await nextTick()
      expect(row('rougeSw').querySelector('.mcm-row__check')).toBeNull()
      expect(row('rougeSw').querySelector('.mcm-row__dot')).not.toBeNull()
    })

    it('danger colours the label and the icon; another name tints the icon only', async () => {
      await open()
      expect(row('retirer').classList.contains('is-danger')).toBe(true)
      expect(row('retirer').getAttribute('style')).toContain('--mcm-tint: var(--destructive)')
      expect(row('accent').classList.contains('is-danger')).toBe(false)
      expect(row('accent').getAttribute('style')).toContain('--mcm-tint: var(--chart-4)')
      expect(row('undoKeep').getAttribute('style')).toBeNull()
    })

    it('a colour input row holds an invisible colour input with the swatch as value; a click opens it', async () => {
      await open()
      const input = row('teinte').querySelector<HTMLInputElement>('input[type="color"]')!
      expect(input).not.toBeNull()
      expect(input.value).toBe('#336699')
      expect(row('teinteFerme').querySelector<HTMLInputElement>('input[type="color"]')!.value).toBe('#000000')
      const click = vi.spyOn(input, 'click')
      row('teinte').click()
      await nextTick()
      expect(click).toHaveBeenCalledTimes(1)
      expect(run).not.toHaveBeenCalled()
      expect(layout.menu.view()).not.toBeNull()
    })

    it('Enter on the focused colour row opens the picker', async () => {
      await open()
      layout.menu.key('ArrowDown'); layout.menu.key('ArrowDown'); layout.menu.key('ArrowDown'); layout.menu.key('ArrowDown'); layout.menu.key('ArrowDown')
      await nextTick()
      expect(layout.menu.view()?.focus).toBe('teinte')
      const click = vi.spyOn(row('teinte').querySelector<HTMLInputElement>('input')!, 'click')
      const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      window.dispatchEvent(ev)
      expect(click).toHaveBeenCalledTimes(1)
      expect(ev.defaultPrevented).toBe(true)
    })

    it('a change of the colour input activates the entry with the value (keepOpen: the menu stays)', async () => {
      await open()
      const input = row('teinte').querySelector<HTMLInputElement>('input')!
      input.value = '#aabbcc'
      input.dispatchEvent(new Event('change', { bubbles: true }))
      await nextTick()
      expect(run).toHaveBeenCalledTimes(1)
      expect(run.mock.calls[0]![0]).toBe('paint')
      expect(run.mock.calls[0]![1]).toMatchObject({ value: '#aabbcc' })
      expect(layout.menu.view()).not.toBeNull()
    })

    it('a colour entry without keepOpen closes the menu once the colour is chosen', async () => {
      await open()
      const input = row('teinteFerme').querySelector<HTMLInputElement>('input')!
      input.value = '#112233'
      input.dispatchEvent(new Event('change', { bubbles: true }))
      await nextTick()
      expect(run.mock.calls[0]![1]).toMatchObject({ value: '#112233' })
      expect(layout.menu.view()).toBeNull()
    })

    it('does not close on a press outside or a blur while the picker is open, and closes again after', async () => {
      vi.useFakeTimers()
      await open()
      row('teinte').click()
      window.dispatchEvent(new Event('blur'))
      expect(layout.menu.view()).not.toBeNull()
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(layout.menu.view()).not.toBeNull()
      // the picker ends (change): after a tick the menu closes on outside presses again
      row('teinte').querySelector('input')!.dispatchEvent(new Event('change', { bubbles: true }))
      vi.advanceTimersByTime(5)
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(layout.menu.view()).toBeNull()
    })

    it('the blur of the colour input ends the suspension after a tick', async () => {
      vi.useFakeTimers()
      await open()
      row('teinte').click()
      row('teinte').querySelector('input')!.dispatchEvent(new Event('blur'))
      window.dispatchEvent(new Event('blur'))
      expect(layout.menu.view()).not.toBeNull()
      vi.advanceTimersByTime(5)
      window.dispatchEvent(new Event('blur'))
      expect(layout.menu.view()).toBeNull()
    })

    it('a keepOpen row runs its command and leaves the menu open', async () => {
      await open()
      row('undoKeep').click()
      await nextTick()
      expect(run).toHaveBeenCalledTimes(1)
      expect(body().querySelector('.mcm')).not.toBeNull()
      row('undoKeep').click()
      await nextTick()
      expect(run).toHaveBeenCalledTimes(2)
    })
  })
  describe('notes, swatch rows and accordions', () => {
    const openBanc = async (st: Record<string, unknown> = { plaqueColor: '#c0392b' }) => {
      state = { ...state, ...st }
      layout.refresh()
      make()
      layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'banc' }, source: 'key' })
      await nextTick()
    }
    const key = async (k: string) => {
      const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
      window.dispatchEvent(ev)
      await nextTick()
      return ev
    }
    const note = () => body().querySelector<HTMLElement>('[data-mcm-note="nEssai"]')!

    it('draws a note as a role="note" line with a muted icon, neither clickable nor focusable', async () => {
      await openBanc()
      const n = note()
      expect(n.getAttribute('role')).toBe('note')
      expect(n.textContent).toContain("Angle : lancer l'essai (Circuit > Essai)")
      expect(n.querySelector('.mcm__note-icon .icon')?.getAttribute('data-name')).toBe('info')
      expect(n.hasAttribute('tabindex')).toBe(false)
      expect(n.classList.contains('mcm-row')).toBe(false)
      expect(n.hasAttribute('data-mcm-id')).toBe(false)
      expect(n.classList.contains('mcm__header')).toBe(false)
      n.click()
      await nextTick()
      expect(run).not.toHaveBeenCalled()
      expect(layout.menu.view()).not.toBeNull()
      for (let i = 0; i < 6; i++) { await key('ArrowDown'); expect(layout.menu.view()?.focus).not.toBe('nEssai') }
    })

    it('a note without icon keeps an empty icon column', async () => {
      make()
      layout.menu.open({ at: { x: 40, y: 50 }, target: { type: 'bancNotes' } })
      await nextTick()
      const n = body().querySelector<HTMLElement>('[data-mcm-note="nSimple"]')!
      expect(n.querySelector('.mcm__note-icon')).not.toBeNull()
      expect(n.querySelector('.icon')).toBeNull()
    })

    it('draws the swatches of a row as round buttons, the current one (any case) pressed and ringed', async () => {
      await openBanc()
      const r = row('plaqueCouleur')
      expect(r.classList.contains('has-swatches')).toBe(true)
      expect(r.textContent).toContain('Couleur de la plaque')
      expect(r.querySelector('.mcm-row__icon .icon')?.getAttribute('data-name')).toBe('palette')
      expect(r.querySelector('.mcm-row__dot')).toBeNull()
      const btns = [...r.querySelectorAll<HTMLButtonElement>('.mcm-row__sw')]
      expect(btns).toHaveLength(5)
      expect(btns.map((b) => b.getAttribute('aria-label'))).toEqual(['#d9d9d9', '#C0392B', '#2e86de', '#27ae60', '#f1c40f'])
      expect(btns.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false', 'false'])
      expect(btns.map((b) => b.classList.contains('is-current'))).toEqual([false, true, false, false, false])
      expect(btns[2]!.style.background).toMatch(/#2e86de|rgb\(46, 134, 222\)/)
    })

    it('a click on a swatch activates the row with that value; a click on the label does nothing', async () => {
      await openBanc()
      row('plaqueCouleur').querySelectorAll<HTMLButtonElement>('.mcm-row__sw')[2]!.click()
      await nextTick()
      expect(run).toHaveBeenCalledTimes(1)
      expect(run.mock.calls[0]![0]).toBe('paint')
      expect(run.mock.calls[0]![1]).toMatchObject({ value: '#2e86de' })
      expect(layout.menu.view()).not.toBeNull()   // keepOpen
      run.mockClear()
      row('plaqueCouleur').querySelector<HTMLElement>('.mcm-row__label')!.click()
      row('plaqueCouleur').click()
      await nextTick()
      expect(run).not.toHaveBeenCalled()
      expect(layout.menu.view()).not.toBeNull()
    })

    it('rings the colour under the keyboard, and forwards Left / Right / Enter to the layout', async () => {
      await openBanc()
      expect(layout.menu.view()?.focus).toBe('plaqueCouleur')
      const btns = () => [...row('plaqueCouleur').querySelectorAll<HTMLElement>('.mcm-row__sw')]
      expect(btns().map((b) => b.classList.contains('is-kbd'))).toEqual([false, true, false, false, false])
      const right = await key('ArrowRight')
      expect(right.defaultPrevented).toBe(true)
      expect(layout.menu.view()?.focusSwatch).toBe(2)
      expect(btns().map((b) => b.classList.contains('is-kbd'))).toEqual([false, false, true, false, false])
      await key('ArrowLeft'); await key('ArrowLeft')
      expect(btns()[0]!.classList.contains('is-kbd')).toBe(true)
      await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight')
      const enter = await key('Enter')
      expect(enter.defaultPrevented).toBe(true)
      expect(run).toHaveBeenCalledTimes(1)
      expect(run.mock.calls[0]![1]).toMatchObject({ value: '#27ae60' })
    })

    it('a swatch row is not a colour input: Enter is not kept for a native picker', async () => {
      await openBanc()
      expect(row('plaqueCouleur').querySelector('input')).toBeNull()
      await key('Enter')
      expect(run).toHaveBeenCalledTimes(1)
    })

    it('draws an accordion row with a chevron-down that turns when open, its entries closed at first', async () => {
      await openBanc()
      const r = row('plaqueAdd')
      expect(r.querySelector('.mcm-row__chevron--down')).not.toBeNull()
      expect(r.getAttribute('aria-expanded')).toBe('false')
      expect(r.hasAttribute('aria-haspopup')).toBe(false)
      expect(r.classList.contains('is-open')).toBe(false)
      expect(body().querySelector('.mcm__inline')).toBeNull()
      expect(body().querySelectorAll('.mcm')).toHaveLength(1)
    })

    it('a click toggles the accordion in place: its entries (note included) are indented under the row, in the same panel', async () => {
      await openBanc()
      row('plaqueAdd').click()
      await nextTick()
      const r = row('plaqueAdd')
      expect(r.getAttribute('aria-expanded')).toBe('true')
      expect(r.classList.contains('is-open')).toBe(true)
      expect(body().querySelectorAll('.mcm')).toHaveLength(1)
      const inner = body().querySelector<HTMLElement>('[data-mcm-inline="plaqueAdd"]')!
      expect(inner).not.toBeNull()
      expect(r.nextElementSibling).toBe(inner)
      expect(inner.querySelector('[data-mcm-note="plaqueNote"]')).not.toBeNull()
      expect([...inner.querySelectorAll('[data-mcm-id]')].map((e) => (e as HTMLElement).dataset.mcmId)).toEqual(['plaqueCarre', 'plaqueRonde'])
      expect(layout.menu.view()?.path).toEqual([])
      row('plaqueAdd').click()
      await nextTick()
      expect(body().querySelector('.mcm__inline')).toBeNull()
      expect(row('plaqueAdd').getAttribute('aria-expanded')).toBe('false')
    })

    it('a click on an accordion row calls layout.menu.openSubmenu, not activate', async () => {
      await openBanc()
      const open = vi.spyOn(layout.menu, 'openSubmenu')
      const act = vi.spyOn(layout.menu, 'activate')
      row('plaqueAdd').click()
      expect(open).toHaveBeenCalledWith('plaqueAdd')
      expect(act).not.toHaveBeenCalled()
    })

    it('a hover does not open an accordion (it does open a side submenu)', async () => {
      vi.useFakeTimers()
      await openBanc()
      row('plaqueAdd').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      vi.advanceTimersByTime(500)
      await nextTick()
      expect(body().querySelector('.mcm__inline')).toBeNull()
      expect(layout.menu.view()?.entries.some((e) => e.type === 'submenu' && e.open)).toBe(false)
    })

    it('a child of an open accordion runs its command and closes the menu; one accordion is open at a time', async () => {
      await openBanc()
      row('plaqueAdd').click()
      await nextTick()
      row('plaqueAdd2').click()
      await nextTick()
      expect(body().querySelector('[data-mcm-inline="plaqueAdd"]')).toBeNull()
      expect(body().querySelector('[data-mcm-inline="plaqueAdd2"]')).not.toBeNull()
      row('plaqueAdd').click()
      await nextTick()
      row('plaqueCarre').click()
      await nextTick()
      expect(run).toHaveBeenCalledWith('paint', expect.objectContaining({ c: 'carre' }))
      expect(layout.menu.view()).toBeNull()
    })

    it('the keyboard walks through an unfolded accordion and folds it with ArrowLeft', async () => {
      await openBanc()
      await key('ArrowDown')
      expect(layout.menu.view()?.focus).toBe('plaqueAdd')
      await key('ArrowRight')
      expect(body().querySelector('[data-mcm-inline="plaqueAdd"]')).not.toBeNull()
      await key('ArrowDown')
      expect(layout.menu.view()?.focus).toBe('plaqueCarre')
      expect(row('plaqueCarre').classList.contains('is-focused')).toBe(true)
      await key('ArrowLeft')
      expect(body().querySelector('.mcm__inline')).toBeNull()
      expect(layout.menu.view()?.focus).toBe('plaqueAdd')
    })
  })
})
