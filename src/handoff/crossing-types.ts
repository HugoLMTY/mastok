/*
 * The shapes `mastok/handoff` reads of the cursor crossing of `gesture-os/handoff` (my mouse goes to a neighbour screen).
 * Declared here, not imported: the package accepts gesture-os `>=0.9.0-rc.7 <1`, and none of this exists before the release
 * that brings it. Any object with these members works, a fake included.
 */
import type { EdgeLike } from './spatial-types'

export type CrossingStateLike = 'idle' | 'near' | 'ready' | 'blocked' | 'asking' | 'away'

/** The edge my cursor is near. */
export interface CrossingEdgeLike {
  edge: EdgeLike
  /** 0..1 along that edge. */
  pos: number
  /** 0 at the start of the edge zone .. 1 against the edge. */
  progress: number
  /** The cursor is against the edge: the dwell runs or is over. */
  against: boolean
  /**
   * The dwell runs, or is over and the crossing waits for the lock or a click. False against the edge when no dwell runs (a
   * button held, or just back). Absent from an older crossing: `against` is read instead.
   */
  dwelling?: boolean
  target: { device: string; peer: string; name: string }
}

/** Where my cursor went. */
export interface CrossingAwayLike {
  id: string
  peer: string
  name: string
  device: string
  edge: EdgeLike
  pos: number
}

/** Someone else's cursor on this screen: `x`, `y` in CSS px of the viewport. A new object at each change. */
export interface CrossingGuestLike {
  id: string
  peer: string
  name: string
  color: string
  edge: EdgeLike
  x: number
  y: number
  down: boolean
  button: 'left' | 'middle' | 'right' | null
}

export type GuestEventLike =
  | { type: 'enter' | 'move' | 'up' | 'down' | 'wheel'; guest: CrossingGuestLike }
  | { type: 'leave'; guest: CrossingGuestLike; reason: string }

export interface CrossingLike {
  readonly state: CrossingStateLike
  readonly edge: CrossingEdgeLike | null
  readonly away: CrossingAwayLike | null
  /** ms the cursor stays against the edge before it may cross. */
  readonly dwell: number
  guests(): readonly CrossingGuestLike[]
  /** I bring my cursor home. */
  back(): void
  on(type: 'state', fn: (e: { state: CrossingStateLike; was: CrossingStateLike }) => void): () => void
  on(type: 'edge', fn: (e: CrossingEdgeLike | null) => void): () => void
  on(type: 'away', fn: (e: CrossingAwayLike | null) => void): () => void
  on(type: 'guests', fn: (list: readonly CrossingGuestLike[]) => void): () => void
  on(type: 'guest', fn: (e: GuestEventLike) => void): () => void
}
