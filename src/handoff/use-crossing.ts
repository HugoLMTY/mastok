import { getCurrentScope, onScopeDispose, shallowRef, toValue, triggerRef, watch, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { CrossingAwayLike, CrossingEdgeLike, CrossingGuestLike, CrossingLike, CrossingStateLike } from './crossing-types'

export interface UseCrossing {
  state: ShallowRef<CrossingStateLike>
  /**
   * The edge my cursor is near. It changes at every move: do not render continuous values from it, write them to CSS custom
   * properties (or to the element) in a watcher.
   */
  edge: ShallowRef<CrossingEdgeLike | null>
  away: ShallowRef<CrossingAwayLike | null>
  guests: ShallowRef<readonly CrossingGuestLike[]>
}

/** A crossing as reactive state, unsubscribed with the scope (or when the crossing changes). */
export function useCrossing(crossing: MaybeRefOrGetter<CrossingLike | null | undefined>): UseCrossing {
  const state = shallowRef<CrossingStateLike>('idle')
  const edge = shallowRef<CrossingEdgeLike | null>(null)
  const away = shallowRef<CrossingAwayLike | null>(null)
  const guests = shallowRef<readonly CrossingGuestLike[]>([])
  // A library may hand back the same object, changed: it still is a change.
  const set = <T>(into: ShallowRef<T>, value: T) => {
    if (into.value === value) triggerRef(into)
    else into.value = value
  }

  const stop = watch(
    () => toValue(crossing),
    (c, _old, onCleanup) => {
      state.value = c?.state ?? 'idle'
      edge.value = c?.edge ?? null
      away.value = c?.away ?? null
      guests.value = c ? [...c.guests()] : []
      if (!c) return
      const offs = [
        c.on('state', (e) => { state.value = e.state }),
        c.on('edge', (e) => set(edge, e)),
        c.on('away', (e) => set(away, e)),
        c.on('guests', (list) => set(guests, list)),
      ]
      onCleanup(() => offs.forEach((off) => off()))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)
  return { state, edge, away, guests }
}
