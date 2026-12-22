/** Who is on which page, kept in memory: what `createPlaces()` of gesture-os knows about the others. */
import type { PlacesLike } from 'mastok/presence'

export function createFakePlaces(people: { id: string; name: string; color: string; page: string }[]) {
  const listeners = new Set<(e: never) => void>()
  const where = new Map(people.map((p) => [p.id, p.page]))
  const place = (page: string | null) => ({ page, app: null, canvases: [] })
  const here = people.map((p) => ({ ...p, role: 'full' as const, owner: false, self: false, cursor: null, following: null, kind: 'own' }))
  const places: PlacesLike = {
    place: () => place(null),
    placeOf: (id) => place(where.get(id) ?? null),
    together: () => false,
    here: () => here,
    space: () => '',
    on: (type: string, fn: (e: never) => void) => {
      if (type === 'place') listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
  } as PlacesLike
  return {
    places,
    move(id: string, page: string) {
      where.set(id, page)
      listeners.forEach((fn) => fn({ id, place: place(page) } as never))
    },
  }
}
