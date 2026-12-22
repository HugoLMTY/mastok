/*
 * The shapes `mastok/handoff` reads of the spatial part of `gesture-os/handoff` (dragging a view to a screen edge).
 * Declared here, not imported: the package accepts gesture-os `>=0.5.3 <1`, and none of this exists before the release that
 * brings it. Any object with these members works, a fake included.
 */
import type { DoneEventLike, TransferMode, TransferResultLike } from './types'

export type EdgeLike = 'left' | 'right' | 'top' | 'bottom'

/** Where a card is while one of this screen's views is dragged (the controller's `aim`). */
export interface AimLike {
  /** The pointer, in px relative to the view host. */
  at: { x: number; y: number }
  /** The edge the card is in the zone of, null outside every zone. */
  edge: EdgeLike | null
  /** 0..1 along that edge. */
  pos: number
  /** 0 outside the edge zone .. 1 at the edge. */
  progress: number
  /** The placed screen behind that edge (null: nothing there, or offline). */
  target: { device: string; peer: string; name: string } | null
  mode: TransferMode
  /** px per ms. */
  velocity: { x: number; y: number }
}

/** A card pointing at one of this screen's edges, from a neighbour (target side). */
export interface IncomingLike {
  id: string
  from: { peer: string; name: string }
  /** MY edge it comes through. */
  edge: EdgeLike
  pos: number
  progress: number
  mode: TransferMode
  kind: string
  /** A `data:image` thumbnail, when the sender made one. */
  image: string | null
}

/** A placed screen that touches one of my edges. `peer: null` means offline. */
export interface NeighbourLike {
  device: string
  edge: EdgeLike
  from: number
  to: number
  peer: string | null
  name: string
}

export interface DropEventLike {
  result: TransferResultLike | null
  aim: AimLike | null
  velocity: { x: number; y: number }
}

/** What the components read of a `HandoffSpatial` of gesture-os (or of a fake). */
export interface HandoffSpatialLike {
  /** `at` is relative to the view host (the same space as its size). */
  /**
   * `aim: false` (a controller that knows it): at this position the card is over something that takes the drop itself
   * (a chip, a bar), so no screen edge is aimed at there and the neighbour does not see a card come. A controller that
   * ignores it keeps aiming; the pieces here hide the glow and give the release up by themselves.
   */
  start(at: { x: number; y: number }, opts?: { view?: object; mode?: TransferMode; aim?: boolean }): boolean
  move(at: { x: number; y: number }, opts?: { mode?: TransferMode; aim?: boolean }): void
  end(at?: { x: number; y: number }): Promise<TransferResultLike | null>
  cancel(): void
  readonly aim?: AimLike | null
  neighbours(): NeighbourLike[]
  on(type: 'aim', fn: (aim: AimLike | null) => void): () => void
  on(type: 'incoming', fn: (inc: IncomingLike | null) => void): () => void
  on(type: 'drop', fn: (e: DropEventLike) => void): () => void
  // `any`, not `never`: with several signatures here, TypeScript compares the library's generic `on` with its type
  // parameter erased to `any`, and `any` is assignable to everything but `never` (the real controller would not fit).
  on(type: 'arrangement' | 'screens' | 'pairing', fn: (v: any) => void): () => void
}

/** Where a view came in: my edge, and 0..1 along it. */
export interface ViaLike {
  edge: EdgeLike
  pos: number
}

/** The `received` event of the handoff, with the point of passage when the view came through an edge. */
export interface ReceivedEventLike extends DoneEventLike {
  via?: ViaLike
}
