import { computed, type ComputedRef } from 'vue'
import { injectHandoffDrag, useHandoffDrag, type HandoffDrag } from './drag'
import { useHandoffTargets, type HandoffTargets } from './targets'
import type { HandoffLike } from './types'

/**
 * What the pieces share: the controller (the `drag` prop, else the one provided above, else one of their own made from
 * `handoff`) and the targets. Internal to `mastok/handoff`.
 */
export function useHandoffPart(props: { handoff?: HandoffLike | null | undefined; drag?: HandoffDrag | undefined }): {
  drag: ComputedRef<HandoffDrag | null>
  handoff: ComputedRef<HandoffLike | null>
} & HandoffTargets {
  const injected = injectHandoffDrag()
  // made whenever there is no controller to share: it follows `handoff` (which may come later) and is idle without one
  const owned = !props.drag && !injected ? useHandoffDrag(() => props.handoff) : null
  const drag = computed<HandoffDrag | null>(() => props.drag ?? injected ?? owned)
  const handoff = computed(() => props.handoff ?? drag.value?.handoff ?? null)
  return { drag, handoff, ...useHandoffTargets(handoff) }
}

/** The markers gesture-os's air-tap and drag skip. */
export const NOAIR = { 'data-gos-no-drag': '', 'data-gos-no-air': '' } as const
