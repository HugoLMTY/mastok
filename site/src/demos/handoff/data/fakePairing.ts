import type { PairingEventLike, PairingProposalLike, PairingSpatialLike } from 'mastok/handoff'

/** The pairing part of `handoff.spatial`, kept in memory: `propose` plays what a drag across two screens gives. */
export function createFakePairing(here: () => string, other: () => string) {
  let listener: ((e: PairingEventLike) => void) | null = null
  let current: PairingProposalLike | null = null

  const answer = (phase: 'accepted' | 'declined', id: string) => {
    if (current?.id !== id) return false
    listener?.({ phase, ...current })
    current = null
    return true
  }
  const spatial: PairingSpatialLike = {
    get pairing() {
      return current
    },
    acceptPairing: (id) => answer('accepted', id),
    declinePairing: (id) => answer('declined', id),
    screens: () => [{ device: 'here', self: true }],
    on(_type, fn) {
      listener = fn
      return () => (listener = null)
    },
  }

  return {
    spatial,
    propose(edge: 'right' | 'bottom') {
      current = {
        id: `p${Date.now()}`,
        from: { device: 'here', peer: 'here', name: here() },
        to: { device: 'other', peer: 'other', name: other() },
        edge,
        entryEdge: edge === 'right' ? 'left' : 'top',
        rects: {
          here: { x: 0, y: 0, width: 340, height: 215 },
          other: edge === 'right' ? { x: 340, y: 20, width: 245, height: 175 } : { x: 50, y: 215, width: 245, height: 175 },
        },
        moves: null,
      }
      listener?.({ phase: 'proposed', ...current })
    },
  }
}
