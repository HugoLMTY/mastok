import { onScopeDispose, shallowRef, watch, getCurrentScope, type ShallowRef } from 'vue'
import type { PlaceLike, PlacesLike, PresenceLike } from './types'
import { usePresencePointer } from './use'

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * The space of a page or an application: what `places.space` says, else the same name gesture-os gives (`page:<id>`,
 * `app:<id>`), so a view without `places` still keeps each page's cursors apart. `undefined` when the space is empty.
 */
export function placeSpace(places: PlacesLike | null | undefined, place: { page?: string | null; app?: string | null }): string | undefined {
  const p: PlaceLike = { page: place.page ?? null, app: place.app ?? null, canvases: [] }
  const space = places ? places.space(p) : p.app ? `app:${p.app}` : p.page ? `page:${p.page}` : ''
  return space === '' ? undefined : space
}

/** The application that is in front on this screen (`places.place().app`), followed live; null without `places`. */
export function useFrontApp(places: () => PlacesLike | null | undefined): ShallowRef<string | null> {
  const front = shallowRef<string | null>(null)
  const stop = watch(
    places,
    (p, _old, onCleanup) => {
      front.value = p ? p.place().app : null
      if (!p) return
      onCleanup(p.on('place', () => { front.value = p.place().app }))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)
  return front
}

export interface PlacePointerOptions {
  presence: () => PresenceLike | null | undefined
  /** The element my pointer is published from: the current page's, the front application's. */
  target: () => HTMLElement | null | undefined
  space: () => string | undefined
  /** False: nothing is published (no presence, an application is in front…). */
  enabled: () => boolean
}

/**
 * `usePresencePointer` for ONE surface among several: publishes from `target` with `space` while `enabled`, and takes my
 * cursor back (`presence.cursor(null)`, once) when the target changes (another page, another application) or publishing stops.
 */
export function usePlacePointer(o: PlacePointerOptions): void {
  let published = false
  usePresencePointer(
    () => (o.enabled() ? o.presence() : null),
    () => (o.enabled() ? o.target() : null),
    {
      space: o.space,
      map: (e, box) => {
        if (!(box.width > 0 && box.height > 0)) return null
        published = true
        return { x: clamp01((e.clientX - box.left) / box.width), y: clamp01((e.clientY - box.top) / box.height) }
      },
    },
  )
  const stop = watch(
    () => (o.enabled() ? (o.target() ?? null) : null),
    (_el, old) => {
      if (!old || !published) return
      published = false
      o.presence()?.cursor(null)
    },
    { flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)
}
