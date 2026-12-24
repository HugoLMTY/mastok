/*
 * The guests of a crossing seen as a presence, so that `MPresenceCursors` draws them as it draws anyone else. Each guest is a
 * participant whose cursor is in CSS px of the viewport (`map` places it as it is). `participants` is told only when who is
 * there (or their name or colour) changes, so a move never re-renders the list.
 */
import type { CursorEventLike, CursorLike, CursorMap, ParticipantLike, PresenceLike } from '../presence/types'
import type { CrossingGuestLike, CrossingLike } from './crossing-types'

export interface CrossingPresence {
  presence: PresenceLike
  /** A guest's `x`, `y` are already in px. */
  map: CursorMap
  /** Stops listening to the crossing. */
  destroy(): void
}

const SELF: ParticipantLike = {
  id: 'mastok:crossing-self',
  name: '',
  color: 'transparent',
  role: 'observer',
  owner: false,
  self: true,
  cursor: null,
  following: null,
  kind: 'self',
}

const cursorOf = (g: CrossingGuestLike): CursorLike => ({ x: g.x, y: g.y, down: g.down })

const participantOf = (g: CrossingGuestLike): ParticipantLike => ({
  id: g.id,
  name: g.name,
  color: g.color,
  role: 'full',
  owner: false,
  self: false,
  cursor: cursorOf(g),
  following: null,
  kind: 'own',
})

export function crossingPresence(crossing: CrossingLike): CrossingPresence {
  const lists = new Set<(list: readonly ParticipantLike[]) => void>()
  const cursors = new Set<(e: CursorEventLike) => void>()

  const participants = (): readonly ParticipantLike[] => [SELF, ...crossing.guests().map(participantOf)]
  const signature = () => JSON.stringify(crossing.guests().map((g) => [g.id, g.name, g.color]))

  let told = signature()
  const offs = [
    crossing.on('guests', () => {
      const next = signature()
      if (next === told) return
      told = next
      const list = participants()
      lists.forEach((f) => f(list))
    }),
    crossing.on('guest', (e) => {
      const cursor = e.type === 'leave' ? null : cursorOf(e.guest)
      cursors.forEach((f) => f({ id: e.guest.id, cursor }))
    }),
  ]

  const presence = {
    self: SELF,
    participants,
    get: (id: string) => participants().find((p) => p.id === id),
    cursor() {},
    follow: () => false,
    setRole: () => false,
    on(type: string, fn: never) {
      const set: Set<unknown> | null = type === 'participants' ? lists : type === 'cursor' ? cursors : null
      set?.add(fn)
      return () => { set?.delete(fn) }
    },
  } as PresenceLike

  return {
    presence,
    map: (c) => ({ x: c.x, y: c.y }),
    destroy() {
      offs.forEach((off) => off())
      lists.clear()
      cursors.clear()
    },
  }
}
