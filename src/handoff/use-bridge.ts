import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import { readBridgeCode } from './bridge-code'
import type { BridgeClosedReason, BridgeEventsLike, BridgeLike, BridgeNearbyLike, BridgePeerLike, BridgeReason, BridgeRequestLike } from './bridge-types'
import { REASON_TEXT, type MBridgeTexts } from './bridge-texts'
import { bridgeLabel } from './bridge-label'

export type JoinStatus = 'idle' | 'sending' | 'waiting' | 'opened' | 'declined' | 'expired' | 'error'

/** The last bridge that closed, for a line that says so. `own`: I closed it myself. */
export interface BridgeClosure {
  n: number
  peer: { id: string; name: string; user?: string }
  reason: BridgeClosedReason
  own: boolean
}

export interface UseBridge {
  /** Waiting for MY answer, most recent first. */
  requests: ShallowRef<readonly BridgeRequestLike[]>
  /** The bridged screens. */
  open: ShallowRef<readonly BridgePeerLike[]>
  /** The last bridge that closed (null before any). */
  closure: ShallowRef<BridgeClosure | null>

  // be reached
  code: ShallowRef<string | null>
  /** ms epoch the code stops working. */
  expires: ShallowRef<number>
  /** Whole seconds left on the code, ticking; 0 once expired. */
  remaining: ShallowRef<number>
  expired: ComputedRef<boolean>
  offering: ShallowRef<boolean>
  /** The text key of the last failure of `offer()`. */
  offerError: ShallowRef<keyof MBridgeTexts | null>
  getOffer(): Promise<boolean>
  nearbyVisible: ShallowRef<boolean>
  setNearby(on: boolean): void
  /**
   * Whether the relay can do "nearby": `bridge.canNearby()`, read when the bridge is given and again on every `nearby`
   * event. True while there is no bridge or when the object has no `canNearby` (an older one).
   */
  nearbyAvailable: ShallowRef<boolean>

  // reach a screen
  status: ShallowRef<JoinStatus>
  /** The text key of the last failure of `join()` / `ask()`. */
  joinError: ShallowRef<keyof MBridgeTexts | null>
  /** The label (`bridgeLabel`: the holder's name, else the screen's) of what opened (status `opened`). */
  openedWith: ShallowRef<string | null>
  join(text: string): Promise<boolean>
  ask(handle: string): Promise<boolean>
  resetJoin(): void
  nearby: ShallowRef<readonly BridgeNearbyLike[]>
  nearbyLoading: ShallowRef<boolean>
  nearbyError: ShallowRef<keyof MBridgeTexts | null>
  refreshNearby(): Promise<void>

  // answer / close
  accept(id: string): Promise<boolean>
  decline(id: string): Promise<boolean>
  close(peerId: string): Promise<boolean>
}

export interface UseBridgeOptions {
  /** The clock (ms epoch) the countdown reads; default `Date.now`. */
  now?: () => number
}

/**
 * A relay's `bridge` as reactive state: the requests waiting for my answer, the open bridges, the code I offer with its
 * countdown, the state of a join, the screens nearby, and a wrapper per call that turns a failed `BridgeReason` into a text
 * key (`offerError`, `joinError`, `nearbyError`; see `REASON_TEXT`). It subscribes while a bridge is given, and unsubscribes
 * and clears its timer with the scope (or when the bridge changes).
 */
export function useBridge(bridge: MaybeRefOrGetter<BridgeLike | null | undefined>, opts: UseBridgeOptions = {}): UseBridge {
  const now = opts.now ?? (() => Date.now())
  const requests = shallowRef<readonly BridgeRequestLike[]>([])
  const open = shallowRef<readonly BridgePeerLike[]>([])
  const closure = shallowRef<BridgeClosure | null>(null)
  const code = shallowRef<string | null>(null)
  const expires = shallowRef(0)
  const remaining = shallowRef(0)
  const offering = shallowRef(false)
  const offerError = shallowRef<keyof MBridgeTexts | null>(null)
  const nearbyVisible = shallowRef(false)
  const nearbyAvailable = shallowRef(true)
  const status = shallowRef<JoinStatus>('idle')
  const joinError = shallowRef<keyof MBridgeTexts | null>(null)
  const openedWith = shallowRef<string | null>(null)
  const nearby = shallowRef<readonly BridgeNearbyLike[]>([])
  const nearbyLoading = shallowRef(false)
  const nearbyError = shallowRef<keyof MBridgeTexts | null>(null)
  const expired = computed(() => code.value !== null && remaining.value <= 0)

  const current = () => toValue(bridge) ?? null
  let joinId: string | null = null
  /** Ids that were declined or expired before the call that made them had answered. */
  const settledEarly = new Map<string, 'declined' | 'expired'>()
  /** Peers I am closing myself, to tell my own closing from the other side's. */
  const closing = new Set<string>()
  let count = 0
  let timer: ReturnType<typeof setInterval> | null = null
  /** A token per bridge: answers of a bridge that was replaced are dropped. */
  let epoch = 0

  const stopTimer = () => { if (timer !== null) { clearInterval(timer); timer = null } }
  const tick = () => {
    remaining.value = Math.max(0, Math.ceil((expires.value - now()) / 1000))
    if (remaining.value <= 0) stopTimer()
  }
  function startCountdown() {
    stopTimer()
    tick()
    if (remaining.value > 0) timer = setInterval(tick, 1000)
  }
  function clearOffer() {
    stopTimer()
    code.value = null
    expires.value = 0
    remaining.value = 0
  }

  function sync() {
    const b = current()
    requests.value = b ? [...b.requests()].sort((a, c) => c.t - a.t) : []
    open.value = b ? [...b.open()] : []
  }

  /** `canNearby()` of an object that may not have it, or whose answer throws. */
  function readAvailable(b: BridgeLike | null): boolean {
    if (!b || typeof b.canNearby !== 'function') return true
    try { return b.canNearby() !== false } catch { return true }
  }

  const stop = watch(
    current,
    (b, _old, onCleanup) => {
      epoch++
      clearOffer()
      joinId = null
      settledEarly.clear()
      closing.clear()
      status.value = 'idle'
      joinError.value = offerError.value = nearbyError.value = null
      nearby.value = []
      nearbyAvailable.value = readAvailable(b)
      sync()
      if (!b) return
      // the bridge has one `on` signature for every event (see `BridgeLike`): the name picks the payload here
      const on = <K extends keyof BridgeEventsLike>(type: K, fn: (e: BridgeEventsLike[K]) => void) =>
        b.on(type, fn as (e: BridgeEventsLike[keyof BridgeEventsLike]) => void)
      const offs = [
        on('request', sync),
        on('opened', (e) => {
          sync()
          if (status.value === 'sending' || status.value === 'waiting') {
            status.value = 'opened'
            openedWith.value = bridgeLabel(e.peer)
            joinId = null
          }
        }),
        on('closed', (e) => {
          const own = closing.delete(e.peer.id)
          closure.value = { n: ++count, peer: { id: e.peer.id, name: e.peer.name, ...(e.peer.user !== undefined ? { user: e.peer.user } : {}) }, reason: e.reason, own }
          sync()
        }),
        on('declined', (e) => {
          if (joinId === e.id) { status.value = 'declined'; joinId = null }
          else if (status.value === 'sending') settledEarly.set(e.id, 'declined')
          sync()
        }),
        on('expired', (e) => {
          if (joinId === e.id) { status.value = 'expired'; joinId = null }
          else if (status.value === 'sending') settledEarly.set(e.id, 'expired')
          sync()
        }),
      ]
      // `nearby` may not exist on an older bridge: its `on` can throw or return nothing for a name it does not know
      try {
        const off = on('nearby', (e) => { nearbyAvailable.value = e?.available !== false })
        if (typeof off === 'function') offs.push(off)
      } catch { /* an object that never fires it still works */ }
      onCleanup(() => {
        offs.forEach((off) => off())
        stopTimer()
      })
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(() => { stop(); stopTimer() })

  const failure = (reason: BridgeReason): keyof MBridgeTexts => REASON_TEXT[reason] ?? 'reasonOffline'

  async function getOffer(): Promise<boolean> {
    const b = current()
    if (!b || offering.value) return false
    const mine = epoch
    offering.value = true
    offerError.value = null
    try {
      const r = await b.offer()
      if (mine !== epoch) return false
      if (r.ok) {
        code.value = r.code
        expires.value = r.expires
        startCountdown()
        return true
      }
      clearOffer()
      offerError.value = failure(r.reason)
    } catch {
      if (mine === epoch) { clearOffer(); offerError.value = 'reasonOffline' }
    } finally {
      if (mine === epoch) offering.value = false
    }
    return false
  }

  function setNearby(on: boolean) {
    nearbyVisible.value = on
    current()?.setNearby(on)
  }

  async function reach(call: (b: BridgeLike) => ReturnType<BridgeLike['join']>): Promise<boolean> {
    const b = current()
    if (!b || status.value === 'sending' || status.value === 'waiting') return false
    const mine = epoch
    status.value = 'sending'
    joinError.value = null
    openedWith.value = null
    joinId = null
    try {
      const r = await call(b)
      if (mine !== epoch) return false
      if (!r.ok) { status.value = 'error'; joinError.value = failure(r.reason); return false }
      const early = settledEarly.get(r.id)
      settledEarly.clear()
      if ((status.value as JoinStatus) === 'opened') return true
      if (early) { status.value = early; return true }
      joinId = r.id
      status.value = 'waiting'
      return true
    } catch {
      if (mine === epoch) { status.value = 'error'; joinError.value = 'reasonOffline' }
      return false
    }
  }

  /** Joins with what the person typed (any case, spaces, dashes, a pasted link). An incomplete entry fails as `invalid`. */
  async function join(text: string): Promise<boolean> {
    const c = readBridgeCode(text)
    if (!c) {
      if (status.value !== 'sending' && status.value !== 'waiting') { status.value = 'error'; joinError.value = failure('invalid') }
      return false
    }
    return reach((b) => b.join(c))
  }
  const ask = (handle: string) => reach((b) => b.ask(handle))
  function resetJoin() {
    joinId = null
    status.value = 'idle'
    joinError.value = null
  }

  async function refreshNearby() {
    const b = current()
    if (!b || nearbyLoading.value) return
    const mine = epoch
    nearbyLoading.value = true
    nearbyError.value = null
    try {
      const list = await b.nearby()
      if (mine === epoch) nearby.value = list
    } catch {
      if (mine === epoch) { nearbyError.value = 'reasonOffline'; nearby.value = [] }
    } finally {
      if (mine === epoch) nearbyLoading.value = false
    }
  }

  async function answer(id: string, yes: boolean): Promise<boolean> {
    const b = current()
    if (!b) return false
    try {
      return await (yes ? b.accept(id) : b.decline(id))
    } catch {
      return false
    } finally {
      sync()
    }
  }
  async function close(peerId: string): Promise<boolean> {
    const b = current()
    if (!b) return false
    closing.add(peerId)
    try {
      const ok = await b.close(peerId)
      if (!ok) closing.delete(peerId)
      return ok
    } catch {
      closing.delete(peerId)
      return false
    } finally {
      sync()
    }
  }

  return {
    requests, open, closure,
    code, expires, remaining, expired, offering, offerError, getOffer, nearbyVisible, setNearby, nearbyAvailable,
    status, joinError, openedWith, join, ask, resetJoin, nearby, nearbyLoading, nearbyError, refreshNearby,
    accept: (id) => answer(id, true),
    decline: (id) => answer(id, false),
    close,
  }
}
