/*
 * The shapes `mastok/handoff` reads of the pairing part of `HandoffSpatial` (`gesture-os/handoff`): placing two screens by
 * dragging a view out of one and into the other. Declared here, not imported: the package accepts gesture-os
 * `>=0.5.3 <1`, and none of this exists before the release that brings it. Any object with these members works, a fake
 * included; an object with none of them (an older library) simply never shows a proposal.
 */
import type { PlacedScreenLike } from './bridge-types'
import type { EdgeLike } from './spatial-types'

/** One side of a proposal. */
export interface PairPartyLike {
  device: string
  peer: string
  name: string
}

/** "Place `to` next to `from`", waiting for an answer on both screens. */
export interface PairingProposalLike {
  id: string
  /** The screen the drag left. */
  from: PairPartyLike
  /** The screen it entered. */
  to: PairPartyLike
  /** The edge of `from` it left through. */
  edge: EdgeLike
  /** The edge of `to` it came in through. */
  entryEdge: EdgeLike
  /** Both screens as they would be placed, keyed by device id (mm). */
  rects: Record<string, PlacedScreenLike>
  /** The device that was already placed and would move, or null. */
  moves: string | null
}

export type PairingPhase = 'proposed' | 'accepted' | 'declined' | 'expired'
/** How a proposal ended. */
export type PairingOutcome = 'accepted' | 'declined' | 'expired'

/** My drag left through an edge with nobody behind it (the source only). */
export interface PairingExitLike {
  phase: 'exit'
  id: string
  edge: EdgeLike
  /** 0..1 along that edge. */
  pos: number
}
export type PairingEventLike = PairingExitLike | (PairingProposalLike & { phase: PairingPhase })

/** What the pairing pieces read of a `HandoffSpatial` (all optional: an older one has none of it). */
export interface PairingSpatialLike {
  readonly pairing?: PairingProposalLike | null
  acceptPairing?(id: string): boolean
  declinePairing?(id: string): boolean
  /** Feeds the controller an entry (what the library's `watchEdgeEntries` calls). */
  entered?(e: { edge: EdgeLike; pos: number }): boolean
  screens?(): { device: string; self: boolean }[]
  on(type: 'pairing', fn: (e: PairingEventLike) => void): () => void
}
