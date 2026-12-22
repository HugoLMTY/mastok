import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { HandoffLike, TargetLike } from './types'

export interface HandoffTargets {
  /** The screens that can be sent to now (replaced whenever the list changes). */
  targets: ShallowRef<readonly TargetLike[]>
  hasTargets: ComputedRef<boolean>
}

/** The targets of a handoff as a reactive list; unsubscribed when the scope is disposed (or the handoff changes). */
export function useHandoffTargets(handoff: MaybeRefOrGetter<HandoffLike | null | undefined>): HandoffTargets {
  const targets = shallowRef<readonly TargetLike[]>([])
  const stop = watch(
    () => toValue(handoff),
    (h, _old, onCleanup) => {
      if (!h) { targets.value = []; return }
      targets.value = [...h.targets()]
      onCleanup(h.on('targets', (list) => { targets.value = [...list] }))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)
  return { targets, hasTargets: computed(() => targets.value.length > 0) }
}
