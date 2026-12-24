/*
 * mastok/handoff — what a person sees when sending a view to another screen (`gesture-os/handoff`): the handle, the band of
 * target chips, the notices, and the controller every input (mouse, touch, a layout item, later a hand) feeds. Kept out of
 * the main entry. It reads plain objects (`HandoffLike`), so it needs no import from gesture-os.
 */
export { default as MHandoff } from './MHandoff.vue'
export { default as MHandoffHandle } from './MHandoffHandle.vue'
export { default as MHandoffActions } from './MHandoffActions.vue'
export { default as MHandoffBar } from './MHandoffBar.vue'
export { default as MHandoffTargets } from './MHandoffTargets.vue'
export { default as MHandoffNotice } from './MHandoffNotice.vue'
export { createHandoffDrag, useHandoffDrag, bindLayoutDrag, provideHandoffDrag, injectHandoffDrag } from './drag'
export type { HandoffDrag, HandoffDragOptions, HandoffOutcome, Point, TargetState } from './drag'
export { createDwell, useDwell } from './dwell'
export type { Dwell, DwellOptions } from './dwell'
export { useHandoffTargets } from './targets'
export type { HandoffTargets } from './targets'
export { default as MHandoffCard } from './MHandoffCard.vue'
export { default as MHandoffEdges } from './MHandoffEdges.vue'
export { default as MHandoffRipple } from './MHandoffRipple.vue'
export { default as MHandoffArrive } from './MHandoffArrive.vue'
export { default as MHandoffSpatial } from './MHandoffSpatial.vue'
export { default as MHandoffPairing } from './MHandoffPairing.vue'
export { rippleFrom, originOf } from './ripple'
export type { RippleOptions, RippleHandle } from './ripple'
export { useHandoffArrival, playArrival } from './arrival'
export type { HandoffArrivalOptions } from './arrival'
export { handoffFeedback, bindHandoffFeedback } from './feedback'
export type { HandoffFeedback, HandoffFeedbackOptions } from './feedback'
export { bindLayoutSpatial } from './bind-spatial'
export { createSpring, runSpring } from './spring'
export type { Spring, SpringOptions, Vec } from './spring'
export { shouldDistort, lowPowerHint, useReducedMotion, watchSpatialDrag } from './motion'
export type { DistortMode, DragEnd } from './motion'
export { useHandoffPairing } from './pairing'
export type { HandoffPairing, UseHandoffPairingOptions } from './pairing'
export type { HandoffEntries } from './MHandoffSpatial.vue'
export { provideMHandoffTexts, DEFAULT_HANDOFF_TEXTS as MHANDOFF_DEFAULT_TEXTS, MHANDOFF_TEXTS_FR, MHANDOFF_TEXTS_EN } from './texts'
export type { MHandoffTexts } from './texts'
export type {
  HandoffLike,
  TargetLike,
  TransferEventLike,
  TransferResultLike,
  TransferMode,
  FailReason,
  DoneEventLike,
  PeerLike,
  LayoutLike,
  LayoutDragEventLike,
} from './types'

// ---- bridges (a temporary link with a screen of another account) and the placement of devices
export { default as MBridgePanel } from './MBridgePanel.vue'
export { default as MBridgeDialog } from './MBridgeDialog.vue'
export { default as MBridgeRequests } from './MBridgeRequests.vue'
export { default as MBridgeMark } from './MBridgeMark.vue'
export { default as MHandoffPlacement } from './MHandoffPlacement.vue'
export { useBridge } from './use-bridge'
export type { UseBridge, UseBridgeOptions, JoinStatus, BridgeClosure } from './use-bridge'
export { bridgeLink, readBridgeCode, groupBridgeCode } from './bridge-code'
export { bridgeLabel } from './bridge-label'
export type { BridgeNamed } from './bridge-label'
export { splitNames, splitName, clipName } from './names'
export type { NameSplit, SplitNamesOptions } from './names'
export { builtinSnap } from './placement'
export {
  provideMBridgeTexts,
  provideMPlacementTexts,
  DEFAULT_BRIDGE_TEXTS as MBRIDGE_DEFAULT_TEXTS,
  DEFAULT_PLACEMENT_TEXTS as MPLACEMENT_DEFAULT_TEXTS,
  MBRIDGE_TEXTS_FR,
  MBRIDGE_TEXTS_EN,
  MPLACEMENT_TEXTS_FR,
  MPLACEMENT_TEXTS_EN,
} from './bridge-texts'
export type { MBridgeTexts, MPlacementTexts } from './bridge-texts'
export type {
  BridgeLike,
  BridgeEventsLike,
  BridgeReason,
  BridgeClosedReason,
  BridgeCallResult,
  BridgeOfferResult,
  BridgeRequestLike,
  BridgePeerLike,
  BridgeNearbyLike,
  SpatialLike,
  SpatialScreenLike,
  ArrangementLike,
  PlacedScreenLike,
  SnapFn,
} from './bridge-types'

export type {
  EdgeLike,
  AimLike,
  IncomingLike,
  NeighbourLike,
  DropEventLike,
  HandoffSpatialLike,
  ViaLike,
  ReceivedEventLike,
} from './spatial-types'

// ---- pairing (placing two screens by dragging a view across)
export type {
  PairPartyLike,
  PairingProposalLike,
  PairingEventLike,
  PairingExitLike,
  PairingPhase,
  PairingOutcome,
  PairingSpatialLike,
} from './pairing-types'
// ---- cursor crossing (experimental): my mouse on a neighbour's screen
export { default as MCrossing } from './MCrossing.vue'
export { crossingPresence } from './crossing-presence'
export type { CrossingPresence } from './crossing-presence'
export { useCrossing } from './use-crossing'
export type { UseCrossing } from './use-crossing'
export type {
  CrossingLike,
  CrossingStateLike,
  CrossingEdgeLike,
  CrossingAwayLike,
  CrossingGuestLike,
  GuestEventLike,
} from './crossing-types'
export { createMastok, provideMastokLocale, useMastokLocale, resolveLocale } from '../locale'
export type { MastokLocale, MastokLocaleChoice, MastokOptions } from '../locale'
