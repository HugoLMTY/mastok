import type { BridgeCallResult, BridgeClosedReason, BridgeLike, BridgeNearbyLike, BridgeOfferResult, BridgePeerLike, BridgeReason, BridgeRequestLike } from 'mastok/handoff'

// A relay's bridge kept in memory for two screens of two accounts, so the whole code path and the nearby path can be played
// without gesture-os. It follows the rules of `bridge` in gesture-os's relay README: a code of 6 characters that lives 5 minutes
// and works once, 5 tries a minute, nothing opens before the other side accepts, a request that nobody answers expires after 60 s.

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
type Type = 'request' | 'opened' | 'closed' | 'declined' | 'expired'

interface Side {
  id: string
  name: string
  nearby: boolean
  requests: BridgeRequestLike[]
  open: BridgePeerLike[]
  listeners: Record<Type, Set<(e: never) => void>>
  /** Counts the tries of the last minute. */
  tries: number[]
}

export interface FakeRelay {
  a: BridgeLike
  b: BridgeLike
  /** The other side's screen goes away: `left`, or `idle` (the relay's 10 minutes without a message). */
  end(from: 'a' | 'b', reason: Exclude<BridgeClosedReason, 'closed'>): void
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function createFakeRelay(nameA: string, nameB: string, latency = 250): FakeRelay {
  const mk = (id: string, name: string): Side => ({
    id,
    name,
    nearby: false,
    requests: [],
    open: [],
    listeners: { request: new Set(), opened: new Set(), closed: new Set(), declined: new Set(), expired: new Set() },
    tries: [],
  })
  const A = mk('a', nameA)
  const B = mk('b', nameB)
  const other = (s: Side) => (s === A ? B : A)
  const emit = (s: Side, type: Type, e: unknown) => s.listeners[type].forEach((f) => f(e as never))
  const codes = new Map<string, { owner: Side; expires: number }>()
  const handles = new Map<string, Side>()
  /** Requests in flight: id -> who asked, who was asked. */
  const pending = new Map<string, { from: Side; to: Side; timer: ReturnType<typeof setTimeout> }>()
  let n = 0

  function budget(s: Side): boolean {
    const now = Date.now()
    s.tries = s.tries.filter((t) => now - t < 60_000)
    if (s.tries.length >= 5) return false
    s.tries.push(now)
    return true
  }

  function request(from: Side, to: Side): BridgeCallResult {
    if (from.open.some((p) => p.id === to.id)) return { ok: false, reason: 'already' }
    const id = `r${++n}`
    const t = Date.now()
    to.requests = [...to.requests, { id, from: { name: from.name }, t }]
    const timer = setTimeout(() => {
      if (!pending.delete(id)) return
      to.requests = to.requests.filter((r) => r.id !== id)
      emit(to, 'expired', { id })
      emit(from, 'expired', { id })
    }, 60_000)
    pending.set(id, { from, to, timer })
    emit(to, 'request', { id, from: { name: from.name }, t })
    return { ok: true, id }
  }

  function bridgeOf(me: Side): BridgeLike {
    const you = other(me)
    return {
      async offer(): Promise<BridgeOfferResult> {
        await wait(latency)
        for (const [c, v] of codes) if (v.owner === me) codes.delete(c)
        let code = ''
        for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
        const expires = Date.now() + 5 * 60_000
        codes.set(code, { owner: me, expires })
        return { ok: true, code, expires }
      },
      async join(text: string): Promise<BridgeCallResult> {
        await wait(latency)
        if (!budget(me)) return { ok: false, reason: 'rate' }
        const entry = codes.get(text.toUpperCase())
        if (!entry || entry.expires < Date.now()) return { ok: false, reason: 'unknown' }
        if (entry.owner === me) return { ok: false, reason: 'own' }
        codes.delete(text.toUpperCase())
        return request(me, entry.owner)
      },
      async nearby(): Promise<BridgeNearbyLike[]> {
        await wait(latency)
        if (!you.nearby) return []
        const handle = `h${++n}`
        handles.set(handle, you)
        return [{ handle, name: you.name }]
      },
      async ask(handle: string): Promise<BridgeCallResult> {
        await wait(latency)
        if (!budget(me)) return { ok: false, reason: 'rate' }
        const target = handles.get(handle)
        if (!target || target === me) return { ok: false, reason: 'unknown' as BridgeReason }
        handles.delete(handle)
        return request(me, target)
      },
      async accept(id: string): Promise<boolean> {
        const p = pending.get(id)
        if (!p || p.to !== me) return false
        clearTimeout(p.timer)
        pending.delete(id)
        me.requests = me.requests.filter((r) => r.id !== id)
        me.open = [...me.open, { id: p.from.id, name: p.from.name, kind: 'bridge' }]
        p.from.open = [...p.from.open, { id: me.id, name: me.name, kind: 'bridge' }]
        emit(p.from, 'opened', { peer: { id: me.id, name: me.name } })
        emit(me, 'opened', { peer: { id: p.from.id, name: p.from.name } })
        return true
      },
      async decline(id: string): Promise<boolean> {
        const p = pending.get(id)
        if (!p || p.to !== me) return false
        clearTimeout(p.timer)
        pending.delete(id)
        me.requests = me.requests.filter((r) => r.id !== id)
        emit(p.from, 'declined', { id })
        return true
      },
      async close(peerId: string): Promise<boolean> {
        if (!me.open.some((p) => p.id === peerId)) return false
        me.open = me.open.filter((p) => p.id !== peerId)
        you.open = you.open.filter((p) => p.id !== me.id)
        emit(me, 'closed', { peer: { id: you.id, name: you.name }, reason: 'closed' })
        emit(you, 'closed', { peer: { id: me.id, name: me.name }, reason: 'closed' })
        return true
      },
      setNearby(on: boolean) {
        me.nearby = on
      },
      requests: () => me.requests,
      open: () => me.open,
      on(type: Type, fn: (e: never) => void) {
        me.listeners[type].add(fn)
        return () => { me.listeners[type].delete(fn) }
      },
    } as BridgeLike
  }

  return {
    a: bridgeOf(A),
    b: bridgeOf(B),
    end(from, reason) {
      const me = from === 'a' ? A : B
      const you = other(me)
      if (!me.open.length) return
      me.open = []
      you.open = you.open.filter((p) => p.id !== me.id)
      emit(you, 'closed', { peer: { id: me.id, name: me.name }, reason })
      emit(me, 'closed', { peer: { id: you.id, name: you.name }, reason })
    },
  }
}
