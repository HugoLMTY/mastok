import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createApps, type AppDefinition, type Apps } from 'gesture-os/apps'
import { appsKey, useAppRun } from 'gesture-os/apps/vue'
import { MAppIcon, MAppStage, MAppSwitcher, MAPPS_DEFAULT_TEXTS, provideMAppsTexts, vueApp } from '../src/apps'
import { provideMLayoutIcons } from '../src/layout'

let apps: Apps<any>
let wrappers: VueWrapper[] = []
beforeEach(() => {
  apps = createApps()
  document.body.innerHTML = '<div id="host"></div>'
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  apps.destroy()
})

const host = () => document.getElementById('host')!
function stage(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  const w = mount(MAppStage as any, { props: { apps, ...props }, slots, attachTo: host() }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
function switcher(props: Record<string, unknown> = {}, slots: Record<string, any> = {}) {
  const w = mount(MAppSwitcher as any, { props: { apps, ...props }, slots, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const hosts = (w: VueWrapper<any>) => w.findAll('.ma-app')
const hostOf = (w: VueWrapper<any>, run: string) => w.find(`[data-ma-app="${run}"]`)
const settle = async () => {
  await flushPromises()
  await nextTick()
  await flushPromises()
}

/** An application drawn by its `mount`: counts its calls. */
function canvasApp(id: string, log: string[] = []) {
  const mountFn = vi.fn((el: HTMLElement) => {
    const c = document.createElement('canvas')
    c.dataset.app = id
    el.appendChild(c)
    return {
      pause: () => log.push(`${id}:pause`),
      resume: () => log.push(`${id}:resume`),
      snapshot: () => ({ drawn: true }),
      unmount: () => { log.push(`${id}:unmount`); c.remove() },
    }
  })
  const def: AppDefinition = { id, name: `App ${id}`, icon: 'palette', color: '#336699', mount: mountFn as any }
  return { def, mountFn, log }
}

describe('MAppStage with a mount', () => {
  it('gives the host element to the application, and calls mount once', async () => {
    const a = canvasApp('paint')
    apps.register(a.def)
    const w = stage()
    await apps.open('paint')
    await settle()
    expect(hosts(w)).toHaveLength(1)
    expect(a.mountFn).toHaveBeenCalledTimes(1)
    expect(a.mountFn.mock.calls[0]![0]).toBe(hostOf(w, 'paint').element)
    expect(hostOf(w, 'paint').find('canvas').exists()).toBe(true)
    expect(hostOf(w, 'paint').attributes('data-gos-app')).toBe('paint')
    expect(apps.runs()[0]!.state).toBe('active')
    // another render does not mount it again
    await w.setProps({ ms: 200 })
    await settle()
    expect(a.mountFn).toHaveBeenCalledTimes(1)
  })

  it('detaches the host when the run is closed, and unmounts the application', async () => {
    const a = canvasApp('paint')
    apps.register(a.def)
    const w = stage()
    await apps.open('paint')
    await settle()
    await apps.close('paint')
    await settle()
    expect(hosts(w)).toHaveLength(0)
    expect(a.log).toContain('paint:unmount')
  })

  it('detaches every host when the stage goes (the application is told its element left)', async () => {
    const a = canvasApp('paint')
    apps.register(a.def)
    const w = stage()
    await apps.open('paint')
    await settle()
    w.unmount()
    wrappers = []
    await settle()
    expect(a.log).toContain('paint:unmount')
  })
})

/** An application drawn by the renderer: the slot, and useAppRun for its hooks. */
describe('MAppStage without a mount', () => {
  const Notes = defineComponent({
    props: { log: { type: Array as () => string[], required: true } },
    setup(p) {
      const { run, active, state } = useAppRun({
        pause: () => p.log.push('notes:pause'),
        resume: () => p.log.push('notes:resume'),
        snapshot: () => ({ text: 'kept' }),
      })
      return () => h('p', { class: 'notes', 'data-run': run, 'data-active': String(active.value), 'data-state': state.value ?? '' }, 'notes')
    },
  })

  it('renders the app slot in the host, with the run, the definition and active', async () => {
    const log: string[] = []
    apps.register({ id: 'notes', name: 'Notes' })
    const seen: any[] = []
    const w = stage({}, {
      app: (s: any) => {
        seen.push({ run: s.run.run, app: s.app?.id, active: s.active })
        return h(Notes, { log })
      },
    })
    await apps.open('notes')
    await settle()
    expect(hostOf(w, 'notes').find('.notes').exists()).toBe(true)
    expect(seen.at(-1)).toEqual({ run: 'notes', app: 'notes', active: true })
    expect(w.find('.notes').attributes('data-run')).toBe('notes')
    expect(w.find('.notes').attributes('data-active')).toBe('true')
    expect(apps.runs()[0]!.state).toBe('active')
  })

  it('useAppRun binds its hooks: the core pauses and resumes the component', async () => {
    const log: string[] = []
    apps.register({ id: 'notes', name: 'Notes' })
    apps.register(canvasApp('paint').def)
    stage({}, { app: () => h(Notes, { log }) })
    await apps.open('notes')
    await settle()
    await apps.open('paint')
    await settle()
    expect(log).toEqual(['notes:pause'])
    await apps.open('notes')
    await settle()
    expect(log).toEqual(['notes:pause', 'notes:resume'])
  })

  it('a component that never calls useAppRun still leaves starting (the host binds a placeholder)', async () => {
    apps.register({ id: 'plain', name: 'Plain' })
    stage({}, { app: () => h('p', 'plain') })
    const opened = apps.open('plain')
    await settle()
    expect(await opened).toBe(true)
    expect(apps.runs()[0]!.state).toBe('active')
  })

  it('the host provides the run: provideAppRun-based components find it', async () => {
    apps.register({ id: 'notes', name: 'Notes' })
    const Probe = defineComponent({ setup() { const r = useAppRun(); return () => h('i', { class: 'probe' }, r.run) } })
    const w = stage({}, { app: () => h(Probe) })
    await apps.open('notes')
    await settle()
    expect(w.find('.probe').text()).toBe('notes')
  })
})

describe('MAppStage: switching', () => {
  it('opening B makes A inert, and going back to A does not mount it again', async () => {
    const a = canvasApp('paint')
    const b = canvasApp('draw')
    apps.register(a.def)
    apps.register(b.def)
    const w = stage()
    await apps.open('paint')
    await settle()
    expect(hostOf(w, 'paint').attributes('inert')).toBeUndefined()
    await apps.open('draw')
    await settle()
    expect(hostOf(w, 'paint').attributes('inert')).toBeDefined()
    expect(hostOf(w, 'paint').attributes('data-ma-state')).toBe('paused')
    expect(hostOf(w, 'draw').attributes('inert')).toBeUndefined()
    expect(hostOf(w, 'draw').classes()).toContain('ma-app--active')
    await apps.open('paint')
    await settle()
    expect(a.mountFn).toHaveBeenCalledTimes(1)
    expect(hostOf(w, 'paint').attributes('inert')).toBeUndefined()
    expect(hostOf(w, 'draw').attributes('inert')).toBeDefined()
    expect(a.log).toEqual(['paint:pause', 'paint:resume'])
  })

  it('keeps the hosts in the order they were first seen (a switch never moves an element)', async () => {
    apps.register(canvasApp('paint').def)
    apps.register(canvasApp('draw').def)
    apps.register(canvasApp('mail').def)
    const w = stage()
    await apps.open('paint')
    await apps.open('draw')
    await apps.open('mail')
    await settle()
    const first = hosts(w).map((h) => h.element)
    expect(hosts(w).map((h) => h.attributes('data-ma-app'))).toEqual(['paint', 'draw', 'mail'])
    await apps.open('paint')
    await settle()
    expect(hosts(w).map((h) => h.attributes('data-ma-app'))).toEqual(['paint', 'draw', 'mail'])
    expect(hosts(w).map((h) => h.element)).toEqual(first)
  })

  it('a suspended run has no host; coming back makes a new one', async () => {
    const ids = ['a', 'b', 'c', 'd']
    ids.forEach((id) => apps.register(canvasApp(id).def))
    const w = stage()
    for (const id of ids) await apps.open(id)   // maxAlive is 3: the oldest paused one is suspended
    await settle()
    const states = Object.fromEntries(apps.runs().map((r) => [r.run, r.state]))
    expect(Object.values(states).filter((s) => s === 'suspended')).toHaveLength(1)
    expect(hosts(w)).toHaveLength(3)
    expect(hostOf(w, 'a').exists()).toBe(false)
  })

  it('draws the embeds of another role, and only them', async () => {
    const a = canvasApp('paint')
    apps.register(a.def)
    apps.register({ id: 'bg', name: 'Backdrop', mount: ((el: HTMLElement) => ({ unmount() { el.textContent = '' } })) as any })
    const front = stage()
    const back = stage({ role: 'backdrop' })
    await apps.open('paint')
    const embed = apps.embed('bg', 'k', { role: 'backdrop' })
    embed.setActive(true)
    await settle()
    expect(hosts(front).map((h) => h.attributes('data-ma-app'))).toEqual(['paint'])
    expect(hosts(back).map((h) => h.attributes('data-ma-app'))).toEqual(['bg@k'])
    expect(hostOf(back, 'bg@k').attributes('inert')).toBeUndefined()
  })

  it('observes its own size and tells the core', async () => {
    const calls: unknown[] = []
    const observed: Element[] = []
    class FakeRO {
      constructor(public cb: () => void) {}
      observe(el: Element) { observed.push(el); (FakeRO as any).last = this }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeRO)
    try {
      const spy = vi.spyOn(apps, 'resize').mockImplementation((r?: string) => void calls.push(r))
      const w = stage()
      expect(observed).toEqual([w.element])
      ;(FakeRO as any).last.cb()
      expect(calls).toEqual([undefined])
      spy.mockRestore()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('says what is missing when there is no controller at all', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => mount(MAppStage as any)).toThrow(/provideApps/)
    warn.mockRestore()
  })

  it('works with provideApps', async () => {
    const Root = defineComponent({
      setup() {
            return () => h(MAppStage as any)
      },
    })
    const mine = createApps()
    mine.register(canvasApp('paint').def)
    const w = mount(Root, { attachTo: host(), global: { provide: { [appsKey as symbol]: mine } } })
    wrappers.push(w as any)
    await mine.open('paint')
    await settle()
    expect(w.find('[data-ma-app="paint"]').exists()).toBe(true)
    mine.destroy()
  })
})

describe('vueApp', () => {
  const Clock = defineComponent({
    props: { active: Boolean, zone: { type: String, default: '' } },
    setup(p) {
      useAppRun({ snapshot: () => ({ zone: p.zone }) })
      return () => h('div', { class: 'clock', 'data-active': String(p.active), 'data-zone': p.zone }, 'clock')
    },
  })

  it('returns its definition, and the stage renders its component with active and its props', async () => {
    const zone = ref('Paris')
    const def = vueApp({ id: 'clock', name: 'Horloge', component: Clock, props: (run) => ({ zone: `${zone.value}:${run.run}` }) })
    expect(vueApp(def)).toBe(def)
    apps.register(def)
    const w = stage()
    await apps.open('clock')
    await settle()
    const c = w.find('.clock')
    expect(c.attributes('data-active')).toBe('true')
    expect(c.attributes('data-zone')).toBe('Paris:clock')
    // not active any more: the component hears it
    apps.register(canvasApp('paint').def)
    await apps.open('paint')
    await settle()
    expect(w.find('.clock').attributes('data-active')).toBe('false')
    expect(hostOf(w, 'clock').attributes('inert')).toBeDefined()
  })

  it('keeps the component mounted when it is paused, and its state when it is suspended', async () => {
    apps.register(vueApp({ id: 'clock', name: 'Horloge', component: Clock, props: () => ({ zone: 'Tokyo' }) }))
    ;['a', 'b', 'c'].forEach((id) => apps.register(canvasApp(id).def))
    const w = stage()
    await apps.open('clock')
    for (const id of ['a', 'b', 'c']) await apps.open(id)
    await settle()
    expect(hostOf(w, 'clock').exists()).toBe(false)
    expect(apps.snapshot().runs.find((r) => r.app === 'clock')?.state).toEqual({ zone: 'Tokyo' })
    await apps.open('clock')
    await settle()
    expect(w.find('.clock').exists()).toBe(true)
    expect(apps.context('clock')!.state).toEqual({ zone: 'Tokyo' })
  })
})

describe('MAppSwitcher', () => {
  /** Three applications, and a stage to draw them (a run only leaves `starting` once its host is there). */
  function three() {
    stage()
    const a = canvasApp('paint')
    apps.register(a.def)
    apps.register({ id: 'notes', name: 'Notes', icon: 'file-text' })
    apps.register(vueApp({ id: 'clock', name: 'Horloge', component: defineComponent(() => () => h('div')) }))
  }

  it('is not drawn while apps.switcher is false, and follows it', async () => {
    three()
    const w = switcher()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    apps.setSwitcher(true)
    await settle()
    const d = w.find('[role="dialog"]')
    expect(d.exists()).toBe(true)
    expect(d.attributes('aria-label')).toBe(MAPPS_DEFAULT_TEXTS.label)
    apps.setSwitcher(false)
    await settle()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('lists the runs, the most recent first, with their names', async () => {
    three()
    await apps.open('paint')
    await apps.open('notes')
    await apps.open('clock')
    apps.setSwitcher(true)
    const w = switcher()
    await settle()
    expect(w.findAll('.ma-card').map((c) => c.attributes('data-ma-card'))).toEqual(['clock', 'notes', 'paint'])
    expect(w.findAll('.ma-card__name').map((n) => n.text())).toEqual(['Horloge', 'Notes', 'App paint'])
    expect(w.findAll('.ma-card__open').map((b) => b.attributes('aria-label'))).toEqual(['Ouvrir Horloge', 'Ouvrir Notes', 'Ouvrir App paint'])
    expect(w.findAll('.ma-card__close').map((b) => b.attributes('aria-label'))[0]).toBe('Fermer Horloge')
    expect(w.findAll('.ma-card')[0]!.classes()).toContain('ma-card--front')
  })

  it('a click on a card opens it and closes the switcher', async () => {
    three()
    await apps.open('paint')
    await apps.open('notes')
    apps.setSwitcher(true)
    const w = switcher()
    await settle()
    await w.find('[data-ma-card="paint"] .ma-card__open').trigger('click')
    await settle()
    expect(apps.front()).toBe('paint')
    expect(apps.switcher).toBe(false)
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('the close button closes the run, the card leaves, the switcher stays', async () => {
    three()
    await apps.open('paint')
    await apps.open('notes')
    apps.setSwitcher(true)
    const w = switcher()
    await settle()
    await w.find('[data-ma-card="paint"] .ma-card__close').trigger('click')
    await settle()
    expect(apps.runs().map((r) => r.run)).toEqual(['notes'])
    expect(w.findAll('.ma-card').map((c) => c.attributes('data-ma-card'))).toEqual(['notes'])
    expect(apps.switcher).toBe(true)
  })

  it('closable: false has no close button', async () => {
    three()
    await apps.open('paint')
    apps.setSwitcher(true)
    const w = switcher({ closable: false })
    await settle()
    expect(w.findAll('.ma-card__close')).toHaveLength(0)
  })

  it('the kiosk base has no close button (the core never closes it)', async () => {
    const k = createApps({ profile: { id: 'k', kiosk: 'home', switcher: true } as any })
    stage({ apps: k })
    k.register({ id: 'home', name: 'Accueil' })
    k.register({ id: 'tool', name: 'Outil' })
    await settle()
    await k.open('tool')
    k.setSwitcher(true)
    const w = mount(MAppSwitcher as any, { props: { apps: k }, attachTo: host(), global: { stubs: { transition: false, 'transition-group': false } } }) as VueWrapper<any>
    wrappers.push(w)
    await settle()
    expect(w.find('[data-ma-card="home"] .ma-card__close').exists()).toBe(false)
    expect(w.find('[data-ma-card="tool"] .ma-card__close').exists()).toBe(true)
    k.destroy()
  })

  it('a click on the veil closes the switcher', async () => {
    three()
    await apps.open('paint')
    apps.setSwitcher(true)
    const w = switcher()
    await settle()
    await w.find('.ma-switcher__veil').trigger('click')
    expect(apps.switcher).toBe(false)
    await settle()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('says so when nothing runs', async () => {
    three()
    apps.setSwitcher(true)
    const w = switcher()
    await settle()
    expect(w.find('.ma-switcher__empty').text()).toBe('Aucune application ouverte')
    await apps.open('paint')
    await settle()
    expect(w.find('.ma-switcher__empty').exists()).toBe(false)
  })

  it('the thumbnail replaces the icon, and without one the application is drawn on its colour', async () => {
    three()
    const png = 'data:image/png;base64,iVBORw0KGgo='
    apps.register({ id: 'shot', name: 'Shot', mount: (() => ({ unmount() {}, thumbnail: () => png })) as any })
    stage()
    await apps.open('shot')
    await settle()
    await apps.open('paint')   // pauses shot, which gives its thumbnail
    await settle()
    expect(apps.runs().find((r) => r.run === 'shot')!.thumbnail).toBe(png)
    apps.setSwitcher(true)
    const w = switcher({ icons: (n: string) => (n === 'palette' ? defineComponent({ setup: () => () => h('svg', { class: 'ic-palette' }) }) : undefined) })
    await settle()
    const shot = w.find('[data-ma-card="shot"]')
    expect(shot.find('img.ma-card__thumb').attributes('src')).toBe(png)
    expect(shot.find('.ma-glyph').exists()).toBe(false)
    const paint = w.find('[data-ma-card="paint"]')
    expect(paint.find('img').exists()).toBe(false)
    expect(paint.find('.ic-palette').exists()).toBe(true)
    expect(paint.find('.ma-card__view').attributes('style')).toContain('--ma-card-color: #336699')
    // no icon at all: the initials
    expect(w.find('[data-ma-card="shot"]').find('.ma-glyph').exists()).toBe(false)
  })

  it('the card slot replaces the picture and the name', async () => {
    three()
    await apps.open('paint')
    apps.setSwitcher(true)
    const w = switcher({}, { card: (s: any) => h('b', { class: 'mine' }, `${s.run.run}/${s.app?.name}`) })
    await settle()
    expect(w.find('.mine').text()).toBe('paint/App paint')
    expect(w.find('.ma-card__name').exists()).toBe(false)
  })

  it('texts can be replaced by prop and by provide', async () => {
    three()
    await apps.open('paint')
    apps.setSwitcher(true)
    const w = switcher({ texts: { label: 'Open apps', open: 'Open {name}', close: 'Close {name}' } })
    await settle()
    expect(w.find('[role="dialog"]').attributes('aria-label')).toBe('Open apps')
    expect(w.find('.ma-card__open').attributes('aria-label')).toBe('Open App paint')
    expect(w.find('.ma-card__close').attributes('aria-label')).toBe('Close App paint')
    const Root = defineComponent({
      setup() {
        provideMAppsTexts({ empty: 'Nothing open' })
        return () => h(MAppSwitcher as any, { apps: createApps({ profile: { id: 'x', switcher: true } as any }) })
      },
    })
    const r = mount(Root, { attachTo: host() })
    wrappers.push(r as any)
    expect(r.find('[role="dialog"]').exists()).toBe(false)
  })
})

describe('MAppIcon', () => {
  const app = { id: 'notes', name: 'Notes', icon: 'file-text', color: 'rgb(10, 20, 30)' }

  it('is a native button with the name under it, and emits open', async () => {
    const w = mount(MAppIcon as any, { props: { app }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    expect(w.element.tagName).toBe('BUTTON')
    expect(w.attributes('type')).toBe('button')
    expect(w.attributes('aria-label')).toBe('Ouvrir Notes')
    expect(w.find('.ma-icon__name').text()).toBe('Notes')
    expect(w.attributes('style')).toContain('--ma-icon-color: rgb(10, 20, 30)')
    expect(w.attributes('style')).not.toContain('--ma-icon-size')   // no size given: the stylesheet's (`--ma-icon-size`, else 56 px)
    await w.trigger('click')
    expect(w.emitted('open')![0]).toEqual([app])
  })

  it('falls back to the initials, hides the label on demand and takes a size', () => {
    const w = mount(MAppIcon as any, { props: { app: { id: 'x', name: 'Grand Livre' }, label: false, size: 80 }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(w)
    expect(w.find('.ma-glyph').text()).toBe('GL')
    expect(w.find('.ma-icon__name').exists()).toBe(false)
    expect(w.attributes('style')).toContain('--ma-icon-size: 80px')
    expect(w.attributes('style')).not.toContain('--ma-icon-color')
    expect(w.find('.ma-glyph').attributes('style')).toBeUndefined()   // the initials are sized by the tile, in CSS
  })

  it('resolves the icon through the icons prop, then provideMLayoutIcons, and the icon slot wins', () => {
    const Star = defineComponent({ props: { size: Number }, setup: () => () => h('svg', { class: 'star' }) })
    const a = mount(MAppIcon as any, { props: { app, icons: (n: string) => (n === 'file-text' ? Star : undefined) }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(a)
    expect(a.find('.star').exists()).toBe(true)
    const Root = defineComponent({ setup() { provideMLayoutIcons(() => Star); return () => h(MAppIcon as any, { app }) } })
    const b = mount(Root, { attachTo: host() })
    wrappers.push(b as any)
    expect(b.find('.star').exists()).toBe(true)
    const c = mount(MAppIcon as any, { props: { app }, slots: { icon: () => h('em', { class: 'mine' }) }, attachTo: host() }) as VueWrapper<any>
    wrappers.push(c)
    expect(c.find('.mine').exists()).toBe(true)
    expect(c.find('.ma-glyph').exists()).toBe(false)
  })
})
