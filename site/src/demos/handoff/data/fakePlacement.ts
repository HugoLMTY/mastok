import type { ArrangementLike, PlacedScreenLike, SpatialLike, SpatialScreenLike } from 'mastok/handoff'

/** The plan part of `handoff.spatial`, kept in memory: two screens placed, two waiting. */
export function createFakePlacement(fr: boolean): SpatialLike {
  let screens: SpatialScreenLike[] = [
    { device: 'desk', peer: 'desk', name: fr ? 'Bureau' : 'Desk', placed: { x: 0, y: 0, width: 340, height: 215 }, self: true },
    { device: 'tablet', peer: 'tablet', name: fr ? 'Tablette' : 'Tablet', placed: { x: 340, y: 20, width: 245, height: 175 }, self: false, form: 'tablet' },
    { device: 'phone', peer: 'phone', name: fr ? 'Téléphone' : 'Phone', placed: null, self: false, form: 'phone' },
    { device: 'tv', peer: null, name: fr ? 'Télé' : 'TV', placed: null, self: false, form: 'tv' },
  ]
  const listeners = new Set<(value: never) => void>()
  const arrangement = (): ArrangementLike => ({
    v: 1,
    t: Date.now(),
    screens: Object.fromEntries(screens.filter((s) => s.placed).map((s) => [s.device, { ...s.placed! }])),
  })
  const set = (device: string, placed: PlacedScreenLike | null) => {
    screens = screens.map((s) => (s.device === device ? { ...s, placed } : s))
    listeners.forEach((fn) => fn(undefined as never))
  }
  return {
    arrangement,
    screens: () => screens.map((s) => ({ ...s })),
    place: (rect, device = 'desk') => set(device, { ...rect }),
    unplace: (device = 'desk') => set(device, null),
    on(_type: string, fn: (value: never) => void) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
