import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  MBridgeDialog,
  MBridgeMark,
  MBridgePanel,
  MBridgeRequests,
  MBRIDGE_DEFAULT_TEXTS,
  bridgeLabel,
  bridgeLink,
  groupBridgeCode,
  provideMBridgeTexts,
  readBridgeCode,
  useBridge,
  type BridgeCallResult,
  type BridgeEventsLike,
  type BridgeClosedReason,
  type BridgeLike,
  type BridgeNearbyLike,
  type BridgeOfferResult,
  type BridgePeerLike,
  type BridgeReason,
  type BridgeRequestLike,
} from '../src/handoff'

const D = MBRIDGE_DEFAULT_TEXTS

interface Deferred<T> { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void }
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

/** A bridge made of plain objects: every call that returns a promise waits for you to settle it, events are emitted by hand. */
function fakeBridge(opts: { canNearby?: () => boolean } = {}) {
  const sets = {
    nearby: new Set<(e: never) => void>(),
    request: new Set<(e: never) => void>(),
    opened: new Set<(e: never) => void>(),
    closed: new Set<(e: never) => void>(),
    declined: new Set<(e: never) => void>(),
    expired: new Set<(e: never) => void>(),
  }
  let requests: BridgeRequestLike[] = []
  let open: BridgePeerLike[] = []
  const calls = {
    offer: [] as Deferred<BridgeOfferResult>[],
    join: [] as { code: string; d: Deferred<BridgeCallResult> }[],
    ask: [] as { handle: string; d: Deferred<BridgeCallResult> }[],
    nearby: [] as Deferred<BridgeNearbyLike[]>[],
  }
  const bridge = {
    offer: vi.fn(() => { const d = deferred<BridgeOfferResult>(); calls.offer.push(d); return d.promise }),
    join: vi.fn((code: string) => { const d = deferred<BridgeCallResult>(); calls.join.push({ code, d }); return d.promise }),
    ask: vi.fn((handle: string) => { const d = deferred<BridgeCallResult>(); calls.ask.push({ handle, d }); return d.promise }),
    nearby: vi.fn(() => { const d = deferred<BridgeNearbyLike[]>(); calls.nearby.push(d); return d.promise }),
    accept: vi.fn(async (_id: string) => true),
    decline: vi.fn(async (_id: string) => true),
    close: vi.fn(async (_peer: string) => true),
    setNearby: vi.fn((_on: boolean) => {}),
    ...(opts.canNearby ? { canNearby: opts.canNearby } : {}),
    requests: () => requests,
    open: () => open,
    on(type: keyof typeof sets, fn: (e: never) => void) {
      sets[type].add(fn)
      return () => { sets[type].delete(fn) }
    },
  }
  const emit = (type: keyof typeof sets, e: unknown) => sets[type].forEach((f) => f(e as never))
  return {
    bridge: bridge as unknown as BridgeLike,
    raw: bridge,
    calls,
    listeners: () => Object.values(sets).reduce((n, s) => n + s.size, 0),
    /** A request arrives. */
    request(id: string, name: string, t = Date.now(), user?: string) {
      const from = user === undefined ? { name } : { name, user }
      requests = [...requests, { id, from, t }]
      emit('request', { id, from, t })
    },
    /** The relay says "nearby" became (un)available. */
    nearbyEvent(available: boolean) { emit('nearby', { available }) },
    expire(id: string) {
      requests = requests.filter((r) => r.id !== id)
      emit('expired', { id })
    },
    decline(id: string) { emit('declined', { id }) },
    opened(id: string, name: string) {
      requests = requests.filter((r) => r.id !== id)
      open = [...open, { id: `p-${id}`, name, kind: 'bridge' }]
      emit('opened', { peer: { id: `p-${id}`, name } })
    },
    openPeer(id: string, name: string, user?: string) {
      const peer = user === undefined ? { id, name } : { id, name, user }
      open = [...open, { ...peer, kind: 'bridge' }]
      emit('opened', { peer })
    },
    closed(id: string, reason: BridgeClosedReason) {
      const peer = open.find((p) => p.id === id) ?? { id, name: id }
      open = open.filter((p) => p.id !== id)
      emit('closed', { peer: { id, name: peer.name, ...(peer.user !== undefined ? { user: peer.user } : {}) }, reason })
    },
  }
}
type Fake = ReturnType<typeof fakeBridge>

let wrappers: VueWrapper[] = []
const mountIt = (comp: any, props: Record<string, unknown>, slots: Record<string, any> = {}) => {
  const w = mount(comp, { props, slots, attachTo: document.body }) as VueWrapper<any>
  wrappers.push(w)
  return w
}
const flush = async () => { await Promise.resolve(); await nextTick(); await nextTick() }

beforeEach(() => { vi.useFakeTimers({ now: 1_700_000_000_000 }) })
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const offerOk = (code: string, secs = 272): BridgeOfferResult => ({ ok: true, code, expires: Date.now() + secs * 1000 })

describe('code helpers', () => {
  it('reads a code in any form, a pasted link included', () => {
    expect(readBridgeCode('abc 234')).toBe('ABC234')
    expect(readBridgeCode(' k7m-2qx ')).toBe('K7M2QX')
    expect(readBridgeCode('https://app.test/p?x=1#gos-bridge=k7m2qx')).toBe('K7M2QX')
    expect(readBridgeCode('ABC23')).toBeNull()
    expect(readBridgeCode('ABC0O1')).toBeNull()
    expect(readBridgeCode('https://example.com/ABCDEF')).toBeNull()
  })
  it('builds the link and groups the code', () => {
    expect(bridgeLink('https://app.test/p#old', 'abc234')).toBe('https://app.test/p#gos-bridge=ABC234')
    expect(groupBridgeCode('ABC234')).toBe('ABC 234')
    expect(groupBridgeCode('AB')).toBe('AB')
  })
})

describe('MBridgePanel — be reached', () => {
  it('gets a code, shows it grouped with its countdown, and a new one on demand', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    expect(w.find('[data-code]').exists()).toBe(false)
    expect(w.find('[data-get-code]').text()).toBe(D.getCode)
    await w.find('[data-get-code]').trigger('click')
    expect(f.raw.offer).toHaveBeenCalledTimes(1)
    expect(w.find('[data-get-code]').attributes('disabled')).toBeDefined()
    f.calls.offer[0]!.resolve(offerOk('ABC234'))
    await flush()
    expect(w.find('[data-code-visible]').text()).toBe('ABC 234')
    expect(w.find('[data-count]').text()).toBe('Expire dans 4:32')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(w.find('[data-count]').text()).toBe('Expire dans 4:31')
    vi.advanceTimersByTime(270_000)
    await nextTick()
    expect(w.find('[data-count]').text()).toBe('Expire dans 0:01')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(w.find('[data-count]').text()).toBe(D.codeExpired)
    expect(w.find('.mhb-codebox--expired').exists()).toBe(true)
    expect(vi.getTimerCount()).toBe(0)

    expect(w.find('[data-get-code]').text()).toBe(D.newCode)
    await w.find('[data-get-code]').trigger('click')
    f.calls.offer[1]!.resolve(offerOk('XYZ789'))
    await flush()
    expect(w.find('[data-code-visible]').text()).toBe('XYZ 789')
    expect(w.find('[data-count]').text()).toBe('Expire dans 4:32')
    expect(w.find('.mhb-codebox--expired').exists()).toBe(false)
  })

  it('gives the #qr slot the code and the link built from linkBase', async () => {
    const f = fakeBridge()
    const seen: { code: string; link: string }[] = []
    const w = mountIt(MBridgePanel, { bridge: f.bridge, linkBase: 'https://app.test/board#old' }, {
      qr: (p: { code: string; link: string }) => { seen.push({ ...p }); return h('i', { class: 'qr' }, p.link) },
    })
    expect(w.find('.qr').exists()).toBe(false)
    await w.find('[data-get-code]').trigger('click')
    f.calls.offer[0]!.resolve(offerOk('K7M2QX'))
    await flush()
    expect(w.find('.qr').text()).toBe('https://app.test/board#gos-bridge=K7M2QX')
    expect(seen.at(-1)).toEqual({ code: 'K7M2QX', link: 'https://app.test/board#gos-bridge=K7M2QX' })
    expect(w.find('[data-qr]').attributes('aria-label')).toBe(D.qrLabel)
  })

  it('says why an offer failed, and an offline call', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    await w.find('[data-get-code]').trigger('click')
    f.calls.offer[0]!.resolve({ ok: false, reason: 'limit' })
    await flush()
    expect(w.find('[data-offer-error]').text()).toBe(D.reasonLimit)
    await w.find('[data-get-code]').trigger('click')
    f.calls.offer[1]!.reject(new Error('net'))
    await flush()
    expect(w.find('[data-offer-error]').text()).toBe(D.reasonOffline)
  })

  it('turns "visible nearby" on and off', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    const sw = w.find('[data-nearby-switch]')
    expect(sw.attributes('role')).toBe('switch')
    expect(sw.attributes('aria-checked')).toBe('false')
    expect(w.text()).toContain(D.nearbyHint)
    await sw.trigger('click')
    expect(f.raw.setNearby).toHaveBeenLastCalledWith(true)
    expect(sw.attributes('aria-checked')).toBe('true')
    await sw.trigger('click')
    expect(f.raw.setNearby).toHaveBeenLastCalledWith(false)
    expect(w.emitted('update:nearbyVisible')).toEqual([[true], [false]])
  })

  it('can be switched from outside (v-model) and tells the bridge', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, nearbyVisible: true })
    expect(f.raw.setNearby).toHaveBeenCalledWith(true)
    expect(w.find('[data-nearby-switch]').attributes('aria-checked')).toBe('true')
  })
})

describe('MBridgePanel — tabs', () => {
  it('moves between the tabs with the arrows and keeps the roles', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    const tabs = w.findAll('[role="tab"]')
    expect(tabs.map((x) => x.text())).toEqual([D.tabReceive, D.tabJoin])
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
    expect(w.find('[data-panel="receive"]').attributes('role')).toBe('tabpanel')
    await tabs[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:tab')![0]).toEqual(['join'])
    await w.setProps({ tab: 'join' })
    expect(w.find('[data-panel="join"]').exists()).toBe(true)
    expect(w.find('[data-panel="receive"]').exists()).toBe(false)
    await w.findAll('[role="tab"]')[1]!.trigger('keydown', { key: 'Home' })
    expect(w.emitted('update:tab')![1]).toEqual(['receive'])
  })
})

describe('MBridgePanel — reach a screen', () => {
  const joinPanel = (f: Fake, props: Record<string, unknown> = {}) => mountIt(MBridgePanel, { bridge: f.bridge, tab: 'join', ...props })
  const type = async (w: VueWrapper<any>, text: string) => { await w.find('[data-code-input]').setValue(text) }

  it('formats what is typed, in any case with spaces or dashes, and joins once complete', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'abc-23')
    expect((w.find('[data-code-input]').element as HTMLInputElement).value).toBe('ABC 23')
    expect(f.raw.join).not.toHaveBeenCalled()
    await type(w, ' a b c 2 3 4')
    expect((w.find('[data-code-input]').element as HTMLInputElement).value).toBe('ABC 234')
    expect(f.raw.join).toHaveBeenCalledTimes(1)
    expect(f.raw.join).toHaveBeenCalledWith('ABC234')
    expect(w.find('[data-join-status]').text()).toBe(D.joinSending)
  })

  it('drops the characters a code never has, and anything past six', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'a0b1c2 o3l4 55')
    expect((w.find('[data-code-input]').element as HTMLInputElement).value).toBe('ABC 234')
    expect(f.raw.join).toHaveBeenCalledWith('ABC234')
  })

  it('takes a pasted link', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'https://app.test/board#gos-bridge=k7m2qx')
    expect(f.raw.join).toHaveBeenCalledWith('K7M2QX')
    expect((w.find('[data-code-input]').element as HTMLInputElement).value).toBe('K7M 2QX')
  })

  it('says an incomplete code is incomplete when submitted, and does not call the bridge', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ab')
    await w.find('form').trigger('submit')
    expect(f.raw.join).not.toHaveBeenCalled()
    expect(w.find('[data-join-error]').text()).toBe(D.reasonInvalid)
    expect(w.find('[data-code-input]').attributes('aria-invalid')).toBe('true')
    await type(w, 'abc')
    expect(w.find('[data-join-error]').exists()).toBe(false)
  })

  const reasons: [BridgeReason, string][] = [
    ['unknown', 'Code inconnu ou expiré'],
    ['rate', 'Trop d’essais, réessayez dans une minute'],
    ['own', 'Cet écran est déjà sur votre compte'],
    ['already', 'Déjà relié'],
    ['busy', D.reasonBusy],
    ['limit', D.reasonLimit],
    ['offline', 'Pas de connexion'],
    ['closed', D.reasonClosed],
    ['invalid', D.reasonInvalid],
  ]
  it.each(reasons)('shows the failure "%s" in plain French', async (reason, text) => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.resolve({ ok: false, reason })
    await flush()
    expect(w.find('[data-join-error]').text()).toBe(text)
    // the person can try again
    expect(w.find('[data-code-input]').attributes('disabled')).toBeUndefined()
  })

  it('shows a call that threw as "no connection"', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.reject(new Error('net'))
    await flush()
    expect(w.find('[data-join-error]').text()).toBe(D.reasonOffline)
  })

  it('waits for the other screen, then opens', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    expect(w.find('[data-waiting]').text()).toBe('En attente de l’accord de l’autre écran…')
    expect(w.find('[data-code-input]').attributes('disabled')).toBeDefined()
    f.opened('r1', 'Mur du salon')
    await flush()
    expect(w.find('[data-opened]').text()).toBe('Relié à Mur du salon')
    expect(w.emitted('opened')).toEqual([[{ id: 'p-r1', name: 'Mur du salon' }]])
  })

  it('knows an acceptance that arrives before the join call answered', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.opened('r1', 'Mur')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    expect(w.find('[data-opened]').exists()).toBe(true)
    expect(w.find('[data-waiting]').exists()).toBe(false)
  })

  it('shows a refusal and offers to try again', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    f.decline('r1')
    await flush()
    expect(w.find('[data-result="declined"]').text()).toBe(D.joinDeclined)
    await w.find('[data-again]').trigger('click')
    await flush()
    expect(w.find('[data-result]').exists()).toBe(false)
    expect((w.find('[data-code-input]').element as HTMLInputElement).value).toBe('')
  })

  it('knows a decline that arrives before the join call answered', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.decline('r1')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    expect(w.find('[data-result="declined"]').exists()).toBe(true)
  })

  it('shows an expiry, and ignores the events of other requests', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    f.expire('someone-else')
    await flush()
    expect(w.find('[data-waiting]').exists()).toBe(true)
    f.expire('r1')
    await flush()
    expect(w.find('[data-result="expired"]').text()).toBe(D.joinExpired)
  })

  it('lets the person stop waiting', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    await type(w, 'ABC234')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    await w.find('[data-cancel]').trigger('click')
    expect(w.find('[data-waiting]').exists()).toBe(false)
    expect(w.find('[data-code-input]').attributes('disabled')).toBeUndefined()
  })

  it('lists the screens nearby, refreshes the list, and asks one', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    expect(f.raw.nearby).toHaveBeenCalledTimes(1)
    expect(w.find('[data-nearby-loading]').text()).toBe(D.nearbyLoading)
    f.calls.nearby[0]!.resolve([])
    await flush()
    expect(w.find('[data-nearby-empty]').text()).toBe(D.nearbyEmpty)

    await w.find('[data-refresh]').trigger('click')
    expect(f.raw.nearby).toHaveBeenCalledTimes(2)
    f.calls.nearby[1]!.resolve([{ handle: 'h1', name: 'TV du salon' }, { handle: 'h2', name: 'Téléphone de Léa' }])
    await flush()
    const items = w.findAll('.mhb-near')
    expect(items.map((i) => i.text())).toEqual(['TV du salon', 'Téléphone de Léa'])
    expect(items[0]!.attributes('aria-label')).toBe('Demander à TV du salon')

    await items[1]!.trigger('click')
    expect(f.raw.ask).toHaveBeenCalledWith('h2')
    f.calls.ask[0]!.d.resolve({ ok: true, id: 'a1' })
    await flush()
    expect(w.find('[data-waiting]').exists()).toBe(true)
    f.opened('a1', 'Téléphone de Léa')
    await flush()
    expect(w.find('[data-opened]').text()).toBe('Relié à Téléphone de Léa')
  })

  it('shows an ask that failed, and a nearby call that failed', async () => {
    const f = fakeBridge()
    const w = joinPanel(f)
    f.calls.nearby[0]!.reject(new Error('net'))
    await flush()
    expect(w.find('[data-nearby-error]').text()).toBe(D.reasonOffline)
    await w.find('[data-refresh]').trigger('click')
    f.calls.nearby[1]!.resolve([{ handle: 'h1', name: 'TV' }])
    await flush()
    await w.find('.mhb-near').trigger('click')
    f.calls.ask[0]!.d.resolve({ ok: false, reason: 'rate' })
    await flush()
    expect(w.find('[data-join-error]').text()).toBe(D.reasonRate)
  })

  it('does not read the nearby list before the join tab is looked at', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    expect(f.raw.nearby).not.toHaveBeenCalled()
    await w.setProps({ tab: 'join' })
    expect(f.raw.nearby).toHaveBeenCalledTimes(1)
  })

  it('uses replaceable texts', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, texts: { tabReceive: 'Receive', getCode: 'Get a code' } })
    expect(w.find('[role="tab"]').text()).toBe('Receive')
    expect(w.find('[data-get-code]').text()).toBe('Get a code')
    const Host = defineComponent({
      setup() { provideMBridgeTexts({ tabJoin: 'Join' }); return () => h(MBridgePanel, { bridge: f.bridge }) },
    })
    const w2 = mountIt(Host, {})
    expect(w2.findAll('[role="tab"]')[1]!.text()).toBe('Join')
  })
})

describe('MBridgeDialog', () => {
  it('is a modal dialog named by its heading, closes with Escape, and gives the focus back', async () => {
    const f = fakeBridge()
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: false })
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    await w.setProps({ modelValue: true })
    await flush()
    const dlg = w.find('[role="dialog"]')
    expect(dlg.attributes('aria-modal')).toBe('true')
    const heading = document.getElementById(dlg.attributes('aria-labelledby')!)
    expect(heading?.textContent).toBe(D.panelLabel)
    expect(document.activeElement?.getAttribute('role')).toBe('tab')
    await dlg.trigger('keydown', { key: 'Escape' })
    expect(w.emitted('update:modelValue')![0]).toEqual([false])
    await w.setProps({ modelValue: false })
    await flush()
    expect(document.activeElement).toBe(opener)
  })

  it('closes with the close button, and by itself when a bridge opens', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    await flush()
    await w.find(`[aria-label="${D.close}"]`).trigger('click')
    expect(w.emitted('update:modelValue')![0]).toEqual([false])
    f.openPeer('p1', 'Mur')
    await flush()
    expect(w.emitted('opened')![0]).toEqual([{ id: 'p1', name: 'Mur' }])
    expect(w.emitted('update:modelValue')!.length).toBe(2)
  })

  it('keeps Tab inside', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    await flush()
    const all = [...document.querySelectorAll<HTMLElement>('.mhb-dialog button, .mhb-dialog input')].filter((x) => !(x as HTMLButtonElement).disabled && x.getAttribute('tabindex') !== '-1')
    all.at(-1)!.focus()
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    all.at(-1)!.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(all[0])
    expect(w.exists()).toBe(true)
  })
})

describe('MBridgeRequests', () => {
  it('shows one card per request, most recent first, and removes it on expiry', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge })
    expect(w.findAll('[role="alertdialog"]').length).toBe(0)
    f.request('a', 'Léa', 1000)
    f.request('b', 'Marc', 2000)
    await flush()
    const cards = w.findAll('[role="alertdialog"]')
    expect(cards.map((c) => c.find('.mhb-card__text').text())).toEqual(['Marc demande à se relier à cet écran', 'Léa demande à se relier à cet écran'])
    const label = document.getElementById(cards[0]!.attributes('aria-labelledby')!)
    expect(label?.textContent).toBe('Marc demande à se relier à cet écran')
    expect(cards[0]!.text()).toContain('Accepter')
    expect(cards[0]!.text()).toContain('Refuser')
    f.expire('b')
    await flush()
    expect(w.findAll('[role="alertdialog"]').length).toBe(1)
    expect(w.find('.mhb-card__text').text()).toContain('Léa')
  })

  it('accepts and declines', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge })
    f.request('a', 'Léa', 1000)
    f.request('b', 'Marc', 2000)
    await flush()
    await w.find('[data-request="b"] [data-accept]').trigger('click')
    expect(f.raw.accept).toHaveBeenCalledWith('b')
    await w.find('[data-request="a"] [data-decline]').trigger('click')
    expect(f.raw.decline).toHaveBeenCalledWith('a')
  })

  it('declines with Escape from inside a card, and never takes the focus', async () => {
    const f = fakeBridge()
    const outside = document.createElement('input')
    document.body.appendChild(outside)
    outside.focus()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge, placement: 'bottom' })
    f.request('a', 'Léa')
    await flush()
    expect(document.activeElement).toBe(outside)
    expect(w.find('.mhb-requests--bottom').exists()).toBe(true)
    await w.find('[data-request="a"]').trigger('keydown', { key: 'Escape' })
    expect(f.raw.decline).toHaveBeenCalledWith('a')
  })

  it('shows the requests that were already waiting', async () => {
    const f = fakeBridge()
    f.request('a', 'Léa')
    const w = mountIt(MBridgeRequests, { bridge: f.bridge })
    expect(w.findAll('[role="alertdialog"]').length).toBe(1)
  })
})

describe('MBridgeMark', () => {
  it('shows nothing without a bridge, then the name of the other screen', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    expect(w.find('[data-bridge-mark]').exists()).toBe(false)
    f.openPeer('p1', 'Mur du salon')
    await flush()
    const pill = w.find('[data-bridge-mark]')
    expect(pill.text()).toBe('Relié à Mur du salon')
    expect(pill.find('svg').exists()).toBe(true)
    expect(pill.attributes('aria-haspopup')).toBe('menu')
  })

  it('counts the screens when there are several', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    f.openPeer('p2', 'Tablette')
    await flush()
    expect(w.find('[data-bridge-mark]').text()).toBe('2 écrans reliés')
  })

  it('opens a menu and closes one bridge', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    f.openPeer('p2', 'Tablette')
    await flush()
    await w.find('[data-bridge-mark]').trigger('click')
    await flush()
    const items = w.findAll('[role="menuitem"]')
    expect(items.length).toBe(2)
    expect(items[0]!.text()).toContain('Fermer le pont')
    expect(items[1]!.attributes('aria-label')).toBe('Fermer le pont avec Tablette')
    expect(document.activeElement).toBe(items[0]!.element)
    await items[1]!.trigger('click')
    expect(f.raw.close).toHaveBeenCalledWith('p2')
  })

  it('moves in the menu with the arrows and closes it with Escape, giving the focus back', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    f.openPeer('p2', 'Tablette')
    await flush()
    await w.find('[data-bridge-mark]').trigger('keydown', { key: 'ArrowDown' })
    await flush()
    const items = w.findAll('[role="menuitem"]')
    await w.find('[role="menu"]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1]!.element)
    await w.find('[role="menu"]').trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(items[1]!.element)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('[data-bridge-mark]').element)
  })

  it('closes the menu with a press outside', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    await flush()
    await w.find('[data-bridge-mark]').trigger('click')
    expect(w.find('[role="menu"]').exists()).toBe(true)
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await flush()
    expect(w.find('[role="menu"]').exists()).toBe(false)
  })

  const closings: [BridgeClosedReason, string][] = [
    ['closed', 'Mur a fermé le pont'],
    ['left', 'Mur s’est déconnecté'],
    ['idle', 'Pont fermé après inactivité'],
  ]
  it.each(closings)('says why a bridge ended (%s), then lets it go', async (reason, text) => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    await flush()
    f.closed('p1', reason)
    await flush()
    expect(w.find('[data-bridge-mark]').exists()).toBe(false)
    const status = w.find('[role="status"]')
    expect(status.text()).toBe(text)
    vi.advanceTimersByTime(5000)
    await flush()
    expect(w.find('[data-closed-line]').exists()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not blame the other screen for a bridge this one closed', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    await flush()
    await w.find('[data-bridge-mark]').trigger('click')
    await flush()
    const closing = w.find('[role="menuitem"]').trigger('click')
    f.closed('p1', 'closed')
    await closing
    await flush()
    expect(w.find('[data-closed-line]').text()).toBe('Pont fermé avec Mur')
    expect(w.find('[role="menu"]').exists()).toBe(false)
  })

  it('keeps the line while one bridge remains', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    f.openPeer('p2', 'Tablette')
    await flush()
    f.closed('p1', 'left')
    await flush()
    expect(w.find('[data-bridge-mark]').text()).toBe('Relié à Tablette')
    expect(w.find('[data-closed-line]').text()).toBe('Mur s’est déconnecté')
  })
})

describe('useBridge', () => {
  const Probe = defineComponent({
    props: { bridge: { type: Object, default: null } },
    setup(props, { expose }) {
      const b = useBridge(() => props.bridge as BridgeLike | null)
      expose({ b })
      return () => null
    },
  })

  it('subscribes while mounted and unsubscribes with the scope, timers included', async () => {
    const f = fakeBridge()
    const w = mountIt(Probe, { bridge: f.bridge })
    expect(f.listeners()).toBe(6)   // the five events and `nearby`
    const p = (w.vm as any).b.getOffer()
    f.calls.offer[0]!.resolve(offerOk('ABC234'))
    await p
    expect(vi.getTimerCount()).toBe(1)
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(f.listeners()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('follows a bridge that is replaced, and drops what belonged to the old one', async () => {
    const a = fakeBridge()
    const b = fakeBridge()
    a.request('r1', 'Léa')
    const w = mountIt(Probe, { bridge: a.bridge })
    expect((w.vm as any).b.requests.value.length).toBe(1)
    await w.setProps({ bridge: b.bridge })
    expect(a.listeners()).toBe(0)
    expect(b.listeners()).toBe(6)
    expect((w.vm as any).b.requests.value.length).toBe(0)
  })

  it('drops the answer of a call made on a bridge that was replaced', async () => {
    const a = fakeBridge()
    const b = fakeBridge()
    const w = mountIt(Probe, { bridge: a.bridge })
    const p = (w.vm as any).b.getOffer()
    await w.setProps({ bridge: b.bridge })
    a.calls.offer[0]!.resolve(offerOk('ABC234'))
    await p
    expect((w.vm as any).b.code.value).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does nothing without a bridge', async () => {
    const w = mountIt(Probe, { bridge: null })
    const b = (w.vm as any).b
    expect(await b.getOffer()).toBe(false)
    expect(await b.join('ABC234')).toBe(false)
    await b.refreshNearby()
    expect(b.nearby.value).toEqual([])
  })

  it('unsubscribes the panel, the requests and the mark on unmount', async () => {
    const f = fakeBridge()
    const a = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'join' })
    const b = mountIt(MBridgeRequests, { bridge: f.bridge })
    const c = mountIt(MBridgeMark, { bridge: f.bridge })
    expect(f.listeners()).toBe(18)
    f.openPeer('p1', 'Mur')
    f.closed('p1', 'left')
    await flush()
    ;[a, b, c].forEach((w) => w.unmount())
    wrappers = []
    expect(f.listeners()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})

// ---- the join code as a model, "nearby" that can be unavailable, requests over the dialog, the holder's name ------------

const codeInput = (w: VueWrapper<any>) => w.find<HTMLInputElement>('[data-code-input]')
const tabOf = (w: VueWrapper<any>) => w.find('[role="tab"][aria-selected="true"]').attributes('data-tab')
const lastEmit = (w: VueWrapper<any>, name: string) => w.emitted(name)?.at(-1)?.[0]
const typeIn = async (w: VueWrapper<any>, text: string) => {
  const el = codeInput(w)
  el.element.value = text
  await el.trigger('input')
}

describe('MBridgePanel: the code model', () => {
  it('fills the join input at mount, cleaned and grouped, and shows the join tab', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'abc-234' })
    await flush()
    expect(tabOf(w)).toBe('join')
    expect(codeInput(w).element.value).toBe('ABC 234')
    expect(lastEmit(w, 'update:tab')).toBe('join')
    expect(lastEmit(w, 'update:code')).toBe('ABC234')   // written back clean
  })

  it('does not join by itself, the person presses the button', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'ABC234' })
    await flush()
    vi.advanceTimersByTime(10_000)
    await flush()
    expect(f.raw.join).not.toHaveBeenCalled()
    expect(w.find('[data-join-status]').text()).toBe('')
    await w.find('[data-join-submit]').trigger('click')
    expect(f.raw.join).toHaveBeenCalledWith('ABC234')
  })

  it('fills the input when the code arrives later, and switches the tab then', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge })
    expect(tabOf(w)).toBe('receive')
    await w.setProps({ code: 'k7m2qx' })
    await flush()
    expect(tabOf(w)).toBe('join')
    expect(codeInput(w).element.value).toBe('K7M 2QX')
    expect(f.raw.join).not.toHaveBeenCalled()
    // a later value replaces the typed one
    await w.setProps({ code: '!!!' })
    await flush()
    expect(codeInput(w).element.value).toBe('')
  })

  it('leaves the tab alone when the code arrives empty', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'receive', code: '' })
    await w.setProps({ code: '' })
    expect(tabOf(w)).toBe('receive')
    expect(w.emitted('update:tab')).toBeUndefined()
  })

  it('takes a pasted link as the code', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'https://app.example/board#gos-bridge=k7m2qx' })
    await flush()
    expect(codeInput(w).element.value).toBe('K7M 2QX')
    expect(lastEmit(w, 'update:code')).toBe('K7M2QX')
  })

  it('cleans an invalid code like a typed one: strangers dropped, nothing left means nothing', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'ab0c1!o' })   // 0, 1, O and ! are not in the alphabet
    await flush()
    expect(codeInput(w).element.value).toBe('ABC')
    expect(lastEmit(w, 'update:code')).toBe('ABC')
    const none = mountIt(MBridgePanel, { bridge: f.bridge, code: '0O1I!!', tab: 'receive' })
    await flush()
    expect(tabOf(none)).toBe('receive')                                 // nothing to show: the tab stays
    expect(lastEmit(none, 'update:code')).toBe('')
    const url = mountIt(MBridgePanel, { bridge: f.bridge, code: 'https://elsewhere.example/x' })
    await flush()
    expect(lastEmit(url, 'update:code')).toBe('')
  })

  it('follows what the person types', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'join' })
    await typeIn(w, 'ab')
    expect(lastEmit(w, 'update:code')).toBe('AB')
    await typeIn(w, 'abc2')
    expect(lastEmit(w, 'update:code')).toBe('ABC2')
    expect(codeInput(w).element.value).toBe('ABC 2')
    await typeIn(w, 'abc-234')
    expect(lastEmit(w, 'update:code')).toBe('ABC234')
    expect(f.raw.join).toHaveBeenCalledWith('ABC234')                  // a typed, complete code still joins as before
  })

  it('works as a v-model on the parent, typing included', async () => {
    const f = fakeBridge()
    const Host = defineComponent({
      data: () => ({ code: 'abc234', tab: 'receive' }),
      render() { return h(MBridgePanel, { bridge: f.bridge, code: this.code, tab: this.tab as 'receive' | 'join', 'onUpdate:code': (v: string) => { this.code = v }, 'onUpdate:tab': (v: string) => { this.tab = v } }) },
    })
    const w = mountIt(Host, {})
    await flush()
    expect((w.vm as any).code).toBe('ABC234')
    expect((w.vm as any).tab).toBe('join')
    await typeIn(w, 'k7')
    expect((w.vm as any).code).toBe('K7')
    expect(codeInput(w).element.value).toBe('K7')
  })

  it('is cleared once the bridge opens, kept on a refusal, and cleared by "Réessayer"', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'ABC234' })
    await flush()
    await w.find('[data-join-submit]').trigger('click')
    f.calls.join[0]!.d.resolve({ ok: true, id: 'r1' })
    await flush()
    f.decline('r1')
    await flush()
    expect(codeInput(w).element.value).toBe('ABC 234')                 // a refusal keeps it
    await w.find('[data-again]').trigger('click')
    await flush()
    expect(codeInput(w).element.value).toBe('')
    expect(lastEmit(w, 'update:code')).toBe('')

    await w.setProps({ code: 'k7m2qx' })
    await flush()
    await w.find('[data-join-submit]').trigger('click')
    f.calls.join[1]!.d.resolve({ ok: true, id: 'r2' })
    await flush()
    f.opened('r2', 'Mur')
    await flush()
    expect(codeInput(w).element.value).toBe('')
    expect(lastEmit(w, 'update:code')).toBe('')
    expect(w.emitted('opened')![0]).toEqual([{ id: 'p-r2', name: 'Mur' }])
  })

  it('keeps what is being joined while a join waits, whatever comes from outside', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, code: 'ABC234' })
    await flush()
    await w.find('[data-join-submit]').trigger('click')
    await w.setProps({ code: 'K7M2QX' })
    await flush()
    expect(codeInput(w).element.value).toBe('ABC 234')
    expect(lastEmit(w, 'update:code')).toBe('ABC234')
  })

  it('goes through MBridgeDialog: prefilled when it opens, typed text goes out', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: false, code: 'abc234' })
    await w.setProps({ modelValue: true })
    await flush()
    expect(tabOf(w)).toBe('join')
    expect(codeInput(w).element.value).toBe('ABC 234')
    expect(f.raw.join).not.toHaveBeenCalled()
    expect(lastEmit(w, 'update:tab')).toBe('join')
    await typeIn(w, 'k7')
    expect(lastEmit(w, 'update:code')).toBe('K7')
    await w.setProps({ code: 'mmm222' })
    await flush()
    expect(codeInput(w).element.value).toBe('MMM 222')
  })
})

describe('"nearby" when the relay cannot do it', () => {
  const visible = (w: VueWrapper<any>) => ({
    switch: w.find('[data-nearby-switch]').exists(),
    hint: w.text().includes(D.nearbyHint),
    list: w.find('.mhb-nearby').exists(),
  })
  const joinTab = async (w: VueWrapper<any>) => { await w.setProps({ tab: 'join' }); await flush() }

  it("'auto' (the default) shows it while the relay can, and an object with no `canNearby` can", async () => {
    const yes = fakeBridge({ canNearby: () => true })
    const w = mountIt(MBridgePanel, { bridge: yes.bridge, tab: 'receive' })
    expect(visible(w)).toEqual({ switch: true, hint: true, list: false })
    await joinTab(w)
    expect(visible(w).list).toBe(true)
    expect(yes.raw.nearby).toHaveBeenCalledTimes(1)
    const old = fakeBridge()
    expect((old.bridge as any).canNearby).toBeUndefined()
    const o = mountIt(MBridgePanel, { bridge: old.bridge, tab: 'join' })
    expect(visible(o)).toEqual({ switch: false, hint: false, list: true })
    await o.setProps({ tab: 'receive' })
    expect(visible(o).switch).toBe(true)
    const bare = mountIt(MBridgePanel, { tab: 'receive' })
    expect(visible(bare).switch).toBe(true)
  })

  it("'auto' hides the switch, its hint and the list when the relay cannot, and never calls the bridge for it", async () => {
    const f = fakeBridge({ canNearby: () => false })
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'receive' })
    expect(visible(w)).toEqual({ switch: false, hint: false, list: false })
    await joinTab(w)
    expect(visible(w)).toEqual({ switch: false, hint: false, list: false })
    expect(f.raw.nearby).not.toHaveBeenCalled()
    expect(f.raw.setNearby).not.toHaveBeenCalled()
    // the rest of the panel is there
    expect(w.find('[data-join-submit]').exists()).toBe(true)
  })

  it('false always hides, true always shows', async () => {
    const yes = fakeBridge({ canNearby: () => true })
    const off = mountIt(MBridgePanel, { bridge: yes.bridge, nearby: false, tab: 'join' })
    expect(visible(off)).toEqual({ switch: false, hint: false, list: false })
    await off.setProps({ tab: 'receive' })
    expect(visible(off).switch).toBe(false)
    expect(yes.raw.nearby).not.toHaveBeenCalled()
    expect(yes.raw.setNearby).not.toHaveBeenCalled()

    const no = fakeBridge({ canNearby: () => false })
    const on = mountIt(MBridgePanel, { bridge: no.bridge, nearby: true, tab: 'receive' })
    expect(visible(on).switch).toBe(true)
    await on.setProps({ tab: 'join' })
    await flush()
    expect(visible(on).list).toBe(true)
    expect(no.raw.nearby).toHaveBeenCalledTimes(1)
  })

  it('follows the `nearby` event, and puts the switch back to off when it goes away', async () => {
    const f = fakeBridge({ canNearby: () => true })
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'receive', nearbyVisible: true })
    expect(f.raw.setNearby).toHaveBeenCalledWith(true)
    f.raw.setNearby.mockClear()
    f.nearbyEvent(false)
    await flush()
    expect(visible(w).switch).toBe(false)
    expect(lastEmit(w, 'update:nearbyVisible')).toBe(false)
    expect(f.raw.setNearby).not.toHaveBeenCalled()
    f.nearbyEvent(true)
    await flush()
    expect(visible(w).switch).toBe(true)
    expect(w.find('[data-nearby-switch]').attributes('aria-checked')).toBe('false')   // it does not come back on its own
    expect(f.raw.setNearby).not.toHaveBeenCalled()
    await w.find('[data-nearby-switch]').trigger('click')
    expect(f.raw.setNearby).toHaveBeenLastCalledWith(true)
  })

  it('reads the list again when "nearby" comes back while the join tab is shown', async () => {
    const f = fakeBridge({ canNearby: () => false })
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'join' })
    expect(f.raw.nearby).not.toHaveBeenCalled()
    f.nearbyEvent(true)
    await flush()
    expect(visible(w).list).toBe(true)
    expect(f.raw.nearby).toHaveBeenCalledTimes(1)
  })

  it('asks `canNearby` again when the bridge is replaced', async () => {
    const no = fakeBridge({ canNearby: () => false })
    const yes = fakeBridge({ canNearby: () => true })
    const w = mountIt(MBridgePanel, { bridge: no.bridge, tab: 'receive' })
    expect(visible(w).switch).toBe(false)
    await w.setProps({ bridge: yes.bridge })
    expect(visible(w).switch).toBe(true)
    await w.setProps({ bridge: null })
    expect(visible(w).switch).toBe(true)
  })

  it('goes through MBridgeDialog', async () => {
    const f = fakeBridge({ canNearby: () => false })
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    await flush()
    expect(w.find('[data-nearby-switch]').exists()).toBe(false)
    await w.setProps({ nearby: true })
    expect(w.find('[data-nearby-switch]').exists()).toBe(true)
  })

  it('useBridge exposes it: true without `canNearby`, the answer otherwise, updated by the event, safe if the call throws', async () => {
    const seen: boolean[] = []
    let ub: ReturnType<typeof useBridge> | undefined
    const Probe = defineComponent({ props: { bridge: { type: Object as () => BridgeLike | null, default: null } }, setup(p) { ub = useBridge(() => p.bridge); return () => h('i') } })
    const none = fakeBridge()
    const w = mountIt(Probe, { bridge: none.bridge })
    expect(ub!.nearbyAvailable.value).toBe(true)
    let can = false
    const f = fakeBridge({ canNearby: () => can })
    await w.setProps({ bridge: f.bridge })
    seen.push(ub!.nearbyAvailable.value)
    can = true
    f.nearbyEvent(true)
    seen.push(ub!.nearbyAvailable.value)
    f.nearbyEvent(false)
    seen.push(ub!.nearbyAvailable.value)
    expect(seen).toEqual([false, true, false])
    const boom = fakeBridge({ canNearby: () => { throw new Error('x') } })
    await w.setProps({ bridge: boom.bridge })
    expect(ub!.nearbyAvailable.value).toBe(true)
    await w.setProps({ bridge: f.bridge })
    await w.setProps({ bridge: null })
    expect(ub!.nearbyAvailable.value).toBe(true)
  })

  it('works with an older bridge whose `on` does not know the event (it throws, or returns nothing)', async () => {
    type Old = Exclude<keyof BridgeEventsLike, 'nearby'>
    const f = fakeBridge()
    const seen: string[] = []
    // typed with fewer event names than the library has: still a BridgeLike
    const throwing: BridgeLike = {
      ...f.raw,
      on(type: Old, fn: (e: never) => void) {
        if (type !== 'request' && type !== 'opened' && type !== 'closed' && type !== 'declined' && type !== 'expired') throw new Error(`unknown event ${String(type)}`)
        seen.push(type)
        return f.raw.on(type, fn)
      },
    }
    const silent: BridgeLike = { ...f.raw, on(type: Old, fn: (e: never) => void) { return (type as string) === 'nearby' ? (undefined as unknown as () => void) : f.raw.on(type, fn) } }
    for (const bridge of [throwing, silent]) {
      const w = mountIt(MBridgePanel, { bridge, tab: 'receive' })
      await flush()
      expect(w.find('[data-nearby-switch]').exists()).toBe(true)
      w.unmount()
      wrappers = wrappers.filter((x) => x !== w)
    }
    expect(seen).toContain('request')
    expect(f.listeners()).toBe(0)
  })
})

describe('MBridgeRequests over MBridgeDialog', () => {
  const src = (name: string) => readFileSync(join(process.cwd(), 'src/handoff', name), 'utf8')

  it('is above the dialog by default: its own variable, ten above `--mh-dialog-z`', () => {
    const req = /\.mhb-requests \{[^}]*z-index:\s*var\(--mh-requests-z,\s*calc\(var\(--mh-dialog-z,\s*(\d+)\)\s*\+\s*(\d+)\)\)/.exec(src('MBridgeRequests.vue'))
    const dlg = /\.mhb-backdrop \{[^}]*z-index:\s*var\(--mh-dialog-z,\s*(\d+)\)/.exec(src('MBridgeDialog.vue'))
    expect(req && dlg).toBeTruthy()
    expect(Number(req![1])).toBe(Number(dlg![1]))                       // it follows the dialog's own default...
    expect(Number(req![1]) + Number(req![2])).toBeGreaterThan(Number(dlg![1]))   // ...and sits above it
    expect(src('MBridgeRequests.vue')).not.toMatch(/var\(--mh-z\b/)
  })

  it('stays where it is by default, and goes to the body, fixed, with `teleport`', async () => {
    const f = fakeBridge()
    const inline = mountIt(MBridgeRequests, { bridge: f.bridge })
    expect(inline.find('.mhb-requests').exists()).toBe(true)
    expect(inline.find('.mhb-requests--fixed').exists()).toBe(false)

    const host = document.createElement('div')
    host.id = 'app'
    document.body.appendChild(host)
    const w = mount(MBridgeRequests, { props: { bridge: f.bridge, teleport: 'body' }, attachTo: host }) as VueWrapper<any>
    wrappers.push(w)
    f.request('a', 'Léa')
    await flush()
    const el = document.querySelector<HTMLElement>('body > .mhb-requests')
    expect(el).toBeTruthy()
    expect(host.querySelector('.mhb-requests')).toBeNull()
    expect(el!.classList.contains('mhb-requests--fixed')).toBe(true)
    expect(el!.querySelector('[data-request="a"]')).toBeTruthy()
    expect(src('MBridgeRequests.vue')).toMatch(/\.mhb-requests--fixed \{\s*position: fixed;/)
    w.unmount()
    wrappers = wrappers.filter((x) => x !== w)
    expect(document.querySelectorAll('.mhb-requests').length).toBe(1)      // nothing is left behind
  })

  it('passes attributes to the root, teleported or not', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge, teleport: 'body', class: 'mine', 'data-x': '1' })
    const el = document.querySelector('body > .mhb-requests')!
    expect(el.classList.contains('mine')).toBe(true)
    expect(el.getAttribute('data-x')).toBe('1')
    expect(el.hasAttribute('data-gos-no-drag')).toBe(true)
    expect(w.exists()).toBe(true)
  })

  it('answers while the dialog is open: Accept calls the bridge and the dialog stays', async () => {
    const f = fakeBridge()
    const dlg = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    const reqs = mountIt(MBridgeRequests, { bridge: f.bridge, teleport: 'body' })
    f.request('a', 'Léa')
    await flush()
    const accept = document.querySelector<HTMLElement>('[data-request="a"] [data-accept]')!
    // a press on the card is not a press on the backdrop
    accept.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    accept.click()
    await flush()
    expect(f.raw.accept).toHaveBeenCalledWith('a')
    expect(dlg.emitted('update:modelValue')).toBeUndefined()
    expect(dlg.emitted('close')).toBeUndefined()
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    // declining does not close it either, and Escape on a card declines the card, not the dialog
    f.request('b', 'Marc')
    await flush()
    document.querySelector<HTMLElement>('[data-request="b"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(f.raw.decline).toHaveBeenCalledWith('b')
    expect(dlg.emitted('update:modelValue')).toBeUndefined()
    // while the backdrop itself still closes it
    document.querySelector('.mhb-backdrop')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(dlg.emitted('update:modelValue')![0]).toEqual([false])
    expect(reqs.exists()).toBe(true)
  })

  it('lets the keyboard reach the cards: Tab goes on from the dialog to them and round, Shift+Tab back', async () => {
    const f = fakeBridge()
    mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    mountIt(MBridgeRequests, { bridge: f.bridge, teleport: 'body' })
    f.request('a', 'Léa')
    await flush()
    const inDialog = [...document.querySelectorAll<HTMLElement>('.mhb-dialog button, .mhb-dialog input')].filter((x) => !(x as HTMLButtonElement).disabled)
    const accept = document.querySelector<HTMLElement>('[data-request="a"] [data-accept]')!
    const decline = document.querySelector<HTMLElement>('[data-request="a"] [data-decline]')!
    const press = (el: HTMLElement, shiftKey = false) => {
      const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
      el.dispatchEvent(ev)
      return ev
    }
    inDialog.at(-1)!.focus()
    expect(press(inDialog.at(-1)!).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(accept)
    // Accept then Decline, then back to the dialog
    expect(press(accept).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(decline)
    expect(press(decline).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(inDialog[0])
    expect(press(inDialog[0]!, true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(decline)
    // a focus that was lost (the card it was on is gone) comes back into the loop
    ;(document.activeElement as HTMLElement).blur()
    expect(press(document.body).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(inDialog[0])
  })

  it('stops looking at the keys when the dialog closes', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeDialog, { bridge: f.bridge, modelValue: true })
    await flush()
    await w.setProps({ modelValue: false })
    await flush()
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    outside.focus()
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    outside.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(false)
  })

  it('reads out a request that arrives, politely, and not the ones already waiting', async () => {
    const f = fakeBridge()
    f.request('old', 'Ancien')
    const w = mountIt(MBridgeRequests, { bridge: f.bridge })
    const live = w.find('[role="status"]')
    expect(live.attributes('aria-live')).toBe('polite')
    expect(live.text()).toBe('')
    f.request('a', 'Léa')
    await flush()
    expect(live.text()).toBe('Léa demande à se relier à cet écran')
    f.request('b', 'Marc', Date.now(), 'Marc Durand')
    await flush()
    expect(live.text()).toBe('Marc Durand demande à se relier à cet écran. Depuis Marc')
  })
})

describe('who is asking, when the relay vouches for it', () => {
  it('bridgeLabel is the holder, else the screen', () => {
    expect(bridgeLabel({ name: 'Mur', user: 'Ada' })).toBe('Ada')
    expect(bridgeLabel({ name: 'Mur' })).toBe('Mur')
    expect(bridgeLabel({ name: 'Mur', user: undefined })).toBe('Mur')
    expect(bridgeLabel({ name: 'Mur', user: '  ' })).toBe('Mur')       // a blank name is none
    const peer: BridgePeerLike = { id: 'p', name: 'Mur', user: 'Ada' }
    expect(bridgeLabel(peer)).toBe('Ada')
  })

  it('a request names the person first and the screen second; without `user` it is the old card', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge })
    f.request('a', 'Mur du salon', 1000)
    f.request('b', 'Mur du salon', 2000, 'Ada Lovelace')
    await flush()
    const withUser = w.find('[data-request="b"]')
    expect(withUser.find('.mhb-card__text').text()).toBe('Ada Lovelace demande à se relier à cet écran')
    expect(withUser.find('[data-screen]').text()).toBe('Depuis Mur du salon')
    expect(document.getElementById(withUser.attributes('aria-labelledby')!)?.textContent).toBe('Ada Lovelace demande à se relier à cet écran')
    expect(document.getElementById(withUser.attributes('aria-describedby')!)?.textContent).toBe('Depuis Mur du salon')
    const plain = w.find('[data-request="a"]')
    expect(plain.find('.mhb-card__text').text()).toBe('Mur du salon demande à se relier à cet écran')
    expect(plain.find('[data-screen]').exists()).toBe(false)
    expect(plain.attributes('aria-describedby')).toBeUndefined()
  })

  it('the sentences are texts: replaceable, with {user} and {name}', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeRequests, { bridge: f.bridge, texts: { requestTextUser: '{user} wants in ({name})', requestFromScreen: 'On {name}' } })
    f.request('b', 'Wall', 1, 'Ada')
    await flush()
    expect(w.find('.mhb-card__text').text()).toBe('Ada wants in (Wall)')
    expect(w.find('[data-screen]').text()).toBe('On Wall')
  })

  it('the mark says who is linked, the screen in its title; the menu and the closing line too', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur', 'Ada')
    await flush()
    const pill = w.find('[data-bridge-mark]')
    expect(pill.text()).toBe('Relié à Ada')
    expect(pill.attributes('title')).toBe('Écran : Mur')
    await pill.trigger('click')
    await flush()
    const item = w.find('[role="menuitem"]')
    expect(item.attributes('aria-label')).toBe('Fermer le pont avec Ada')
    expect(item.attributes('title')).toBe('Mur')
    expect(item.find('.mhb-item__name').text()).toBe('Ada')
    f.closed('p1', 'closed')
    await flush()
    expect(w.find('[data-closed-line]').text()).toBe('Ada a fermé le pont')
  })

  it('the mark is the old one without `user`, and counts screens when there are several', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgeMark, { bridge: f.bridge })
    f.openPeer('p1', 'Mur')
    await flush()
    expect(w.find('[data-bridge-mark]').text()).toBe('Relié à Mur')
    expect(w.find('[data-bridge-mark]').attributes('title')).toBeUndefined()
    f.openPeer('p2', 'Tablette', 'Ada')
    await flush()
    expect(w.find('[data-bridge-mark]').text()).toBe('2 écrans reliés')
    await w.find('[data-bridge-mark]').trigger('click')
    await flush()
    const items = w.findAll('[role="menuitem"]')
    expect(items[0]!.attributes('title')).toBeUndefined()
    expect(items[1]!.attributes('title')).toBe('Tablette')
  })

  it('the panel tells who opened, and says "Relié à" with the holder', async () => {
    const f = fakeBridge()
    const w = mountIt(MBridgePanel, { bridge: f.bridge, tab: 'join' })
    f.openPeer('p1', 'Mur', 'Ada')
    await flush()
    expect(w.emitted('opened')![0]).toEqual([{ id: 'p1', name: 'Mur', user: 'Ada' }])
    f.openPeer('p2', 'Tablette')
    await flush()
    expect(w.emitted('opened')![1]).toEqual([{ id: 'p2', name: 'Tablette' }])
  })

  it('a bridge that fires nothing about `user` is typed fine (the fields are optional)', () => {
    const ev: BridgeEventsLike['request'] = { id: 'a', from: { name: 'Mur' }, t: 1 }
    const evUser: BridgeEventsLike['opened'] = { peer: { id: 'a', name: 'Mur', user: 'Ada' } }
    const req: BridgeRequestLike = { id: 'a', from: { name: 'Mur', user: 'Ada' }, t: 1 }
    const peer: BridgePeerLike = { id: 'a', name: 'Mur', user: 'Ada' }
    expect([ev.from.user, evUser.peer.user, req.from.user, peer.user]).toEqual([undefined, 'Ada', 'Ada', 'Ada'])
  })
})
