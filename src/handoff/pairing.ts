import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { PairPartyLike, PairingEventLike, PairingExitLike, PairingOutcome, PairingProposalLike, PairingSpatialLike } from './pairing-types'
import type { EdgeLike } from './spatial-types'

export interface UseHandoffPairingOptions {
  /** How long a proposal waits for an answer, ms (the library's `pairTtl`); default 15000. Drives `remaining`. */
  ttl?: MaybeRefOrGetter<number>
  /** How long an `exit` stays, ms; default 2500 (the library's window for the entry on the other screen). */
  window?: number
  /** How long an `outcome` stays, ms; default 2000. */
  outcomeFor?: number
  /** The clock `remaining` reads (ms); default `Date.now`. */
  now?: () => number
  /** Refresh period of `remaining`, ms; default 100. */
  every?: number
}

export interface HandoffPairing {
  /** The proposal waiting for an answer (null: none). Starts as `spatial.pairing`. */
  proposal: ShallowRef<PairingProposalLike | null>
  /** This screen's party of the proposal (the one whose device is the `self` of `screens()`; else `from`). */
  me: ComputedRef<PairPartyLike | null>
  /** The other screen's party. */
  other: ComputedRef<PairPartyLike | null>
  /** The edge of THIS screen the other one would sit at: `edge` when I am `from`, `entryEdge` when I am `to`. */
  side: ComputedRef<EdgeLike | null>
  /** The party that was already placed and would move (null: nobody). */
  moved: ComputedRef<PairPartyLike | null>
  /** 1 when the proposal came, 0 at `ttl`; 0 with no proposal. */
  remaining: ShallowRef<number>
  /** How the last proposal ended; cleared after `outcomeFor` ms, and when a new proposal arrives. */
  outcome: ShallowRef<PairingOutcome | null>
  /** My drag just left through an edge with nobody behind it; null after `window` ms, or once a proposal comes. */
  exit: ShallowRef<PairingExitLike | null>
  /** Accepts the current proposal: false when there is none, or the controller refuses. */
  accept(): boolean
  decline(): boolean
}

/**
 * The pairing of a `HandoffSpatial` as reactive state: the proposal waiting for an answer from this screen's point of
 * view, the time left, how it ended, and the exit that precedes it. It reads plain objects (`PairingSpatialLike`), follows
 * the source when it changes, and unsubscribes and clears its timers with the scope. An object with none of the pairing
 * members keeps everything null and throws nothing.
 */
export function useHandoffPairing(source: MaybeRefOrGetter<PairingSpatialLike | null | undefined>, opts: UseHandoffPairingOptions = {}): HandoffPairing {
  const ttl = () => Math.max(1, toValue(opts.ttl) ?? 15000)
  const windowMs = opts.window ?? 2500
  const outcomeMs = opts.outcomeFor ?? 2000
  const now = opts.now ?? (() => Date.now())
  const every = opts.every ?? 100

  const proposal = shallowRef<PairingProposalLike | null>(null)
  const self = shallowRef<string | null>(null)
  const remaining = shallowRef(0)
  const outcome = shallowRef<PairingOutcome | null>(null)
  const exit = shallowRef<PairingExitLike | null>(null)

  const current = () => toValue(source) ?? null
  let countdown: ReturnType<typeof setInterval> | null = null
  let outcomeTimer: ReturnType<typeof setTimeout> | null = null
  let exitTimer: ReturnType<typeof setTimeout> | null = null
  let since = 0

  const stopCountdown = () => { if (countdown !== null) { clearInterval(countdown); countdown = null } }
  const tick = () => {
    remaining.value = Math.min(1, Math.max(0, 1 - (now() - since) / ttl()))
    if (remaining.value <= 0) stopCountdown()
  }
  const clearOutcome = () => { if (outcomeTimer !== null) { clearTimeout(outcomeTimer); outcomeTimer = null } outcome.value = null }
  const clearExit = () => { if (exitTimer !== null) { clearTimeout(exitTimer); exitTimer = null } exit.value = null }

  function setProposal(p: PairingProposalLike | null) {
    stopCountdown()
    proposal.value = p
    if (!p) { remaining.value = 0; return }
    try { self.value = current()?.screens?.().find((s) => s.self)?.device ?? null } catch { self.value = null }
    clearOutcome()
    clearExit()
    since = now()
    remaining.value = 1
    countdown = setInterval(tick, every)
  }
  function end(phase: PairingOutcome) {
    setProposal(null)
    clearOutcome()
    outcome.value = phase
    if (outcomeMs > 0) outcomeTimer = setTimeout(() => { outcomeTimer = null; outcome.value = null }, outcomeMs)
  }
  function onEvent(e: PairingEventLike) {
    if (e.phase === 'exit') {
      clearExit()
      exit.value = e
      if (windowMs > 0) exitTimer = setTimeout(() => { exitTimer = null; exit.value = null }, windowMs)
    } else if (e.phase === 'proposed') {
      setProposal(e)
    } else if (!proposal.value || proposal.value.id === e.id) {
      // the end of a proposal that a newer one replaced is not the end of the current one
      end(e.phase)
    }
  }

  const stop = watch(
    current,
    (sp, _old, onCleanup) => {
      setProposal(null)
      clearOutcome()
      clearExit()
      if (!sp) return
      setProposal(sp.pairing ?? null)
      if (typeof sp.on !== 'function') return
      const off = sp.on('pairing', onEvent)
      onCleanup(() => { off() })
    },
    { immediate: true, flush: 'sync' },
  )
  const dispose = () => { stop(); stopCountdown(); clearOutcome(); clearExit() }
  if (getCurrentScope()) onScopeDispose(dispose)

  const parties = computed(() => {
    const p = proposal.value
    if (!p) return null
    const meIsTo = self.value !== null && p.to.device === self.value && p.from.device !== self.value
    return meIsTo ? { me: p.to, other: p.from, side: p.entryEdge } : { me: p.from, other: p.to, side: p.edge }
  })
  const me = computed(() => parties.value?.me ?? null)
  const other = computed(() => parties.value?.other ?? null)
  const side = computed(() => parties.value?.side ?? null)
  const moved = computed(() => {
    const p = proposal.value
    if (!p || p.moves === null) return null
    return p.from.device === p.moves ? p.from : p.to.device === p.moves ? p.to : null
  })

  const answer = (yes: boolean): boolean => {
    const p = proposal.value
    const sp = current()
    if (!p || !sp) return false
    const fn = yes ? sp.acceptPairing : sp.declinePairing
    return typeof fn === 'function' ? fn.call(sp, p.id) === true : false
  }

  return { proposal, me, other, side, moved, remaining, outcome, exit, accept: () => answer(true), decline: () => answer(false) }
}
