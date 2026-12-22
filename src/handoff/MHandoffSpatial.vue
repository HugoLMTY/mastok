<!--
  MHandoffSpatial — dragging a view to a screen edge, all the pieces for ONE host: the card under the pointer
  (`MHandoffCard`), the edge glows and the incoming card (`MHandoffEdges`), the wave (`MHandoffRipple`), the view's entry
  (`useHandoffArrival`), and the chime and vibration (`handoffFeedback`; the vibration also ticks on the mode chips of `MHandoffActions`, through the
  shared controller of `MHandoff`). The default slot is the view: the arrival is
  played on it and the liquid distortion is applied to it (never to the card or the glows).

  The host is the positioned box of this component: the controller's coordinates are relative to it (`bindLayoutSpatial`
  converts the layout's client px with the same box). Give it a size (it fills its parent by default).

  With `MHandoff` (the band of chips and the notices): the band stays the base mechanism. Put this component inside the
  slot of `MHandoff`: the pointer over a chip means the chip wins (the edges do not aim, no tick; a release there sends to
  the chip, or chooses the mode on a mode chip), a view dropped on an edge goes in the controller's mode (the mode chips), and `bindLayoutSpatial(layout, id, spatial, host, drag)` feeds both from one drag stream.

  Props   handoff (the target side and the chime; may be null, and may change)  spatial (required)  texts  color  distort ('auto' | 'on' | 'off')
          sound (true)  vibrate (true)  volume (0..1, 0.4)  feedback (false turns both off: the one switch)
          cardSize (160)  image (the card's thumbnail)  reduced (force the reduced version)
          entries (called with the host element and `spatial` on mount and when `spatial` changes, returns its cleanup: give it
          `watchEdgeEntries` of `gesture-os/handoff`, so a pointer that comes in through an edge reaches `spatial.entered`)
          pairing (true: the card that proposes placing two screens, `MHandoffPairing`; nothing renders when `spatial` has no
          pairing)
  Slots   default (the view)  card (custom content of the card under the pointer)  pairing (replaces the pairing card, gets
          the state of `useHandoffPairing`)
  Expose  host (the element), feedback
-->
<template>
  <div ref="host" class="mh-sp" :class="{ 'mh-sp--reduced': reduced }" v-bind="{ 'data-mh-host': '' }">
    <div ref="view" class="mh-sp__view" v-bind="{ 'data-mh-content': '' }"><slot /></div>
    <MHandoffEdges :spatial="spatial" :color="color" :texts="texts" :reduced="reduced" />
    <MHandoffCard :spatial="spatial" :image="image" :size="cardSize" :reduced="reduced"><slot name="card" /></MHandoffCard>
    <MHandoffRipple :spatial="spatial" :handoff="handoff" :distort="distort" :color="color" :content="view" :reduced="reduced" />
    <MHandoffPairing v-if="pairing && typeof pairingSpatial.acceptPairing === 'function'" :spatial="pairingSpatial" :reduced="reduced">
      <template v-if="$slots.pairing" #default="state"><slot name="pairing" v-bind="state" /></template>
    </MHandoffPairing>
  </div>
</template>

<script lang="ts">
/**
 * What `entries` is: `(el, spatial) => cleanup`, the shape of `watchEdgeEntries` of `gesture-os/handoff`. `spatial` is
 * `any` on purpose: that function asks for a controller with `entered`, which `HandoffSpatialLike` does not require.
 */
export type HandoffEntries = (el: HTMLElement, spatial: any) => (() => void) | void
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useHandoffArrival } from './arrival'
import { injectHandoffDrag } from './drag'
import { bindHandoffFeedback, handoffFeedback } from './feedback'
import MHandoffCard from './MHandoffCard.vue'
import MHandoffEdges from './MHandoffEdges.vue'
import MHandoffPairing from './MHandoffPairing.vue'
import MHandoffRipple from './MHandoffRipple.vue'
import { useReducedMotion, type DistortMode } from './motion'
import type { PairingSpatialLike } from './pairing-types'
import type { HandoffSpatialLike } from './spatial-types'
import { provideMHandoffTexts, type MHandoffTexts } from './texts'
import type { HandoffLike } from './types'

const props = withDefaults(
  defineProps<{
    handoff?: HandoffLike | null
    spatial: HandoffSpatialLike
    texts?: Partial<MHandoffTexts>
    color?: string
    distort?: DistortMode
    sound?: boolean
    vibrate?: boolean
    volume?: number
    feedback?: boolean
    cardSize?: number
    image?: string
    reduced?: boolean
    entries?: HandoffEntries
    pairing?: boolean
  }>(),
  { handoff: null, entries: undefined, pairing: true, distort: 'auto', sound: true, vibrate: true, volume: 0.4, feedback: true, cardSize: 160, reduced: undefined },
)

provideMHandoffTexts(() => props.texts ?? {})
const host = ref<HTMLElement | null>(null)
const view = ref<HTMLElement | null>(null)
const reduced = useReducedMotion(() => props.reduced)
const chips = injectHandoffDrag()

useHandoffArrival(() => props.handoff, view, { reduced: () => reduced.value })

const fb = handoffFeedback({ sound: props.sound && props.feedback, vibrate: props.vibrate && props.feedback, volume: props.volume })
watch(
  () => [props.sound && props.feedback, props.vibrate && props.feedback, props.volume] as const,
  ([sound, vibrate, volume]) => fb.set({ sound, vibrate, volume }),
)
watch(
  () => [props.spatial, props.handoff] as const,
  ([spatial, handoff], _o, onCleanup) => {
    onCleanup(bindHandoffFeedback(fb, { spatial, handoff, drag: chips, muted: () => (chips?.over ?? null) !== null || (chips?.overAction ?? null) !== null || chips?.onSurface === true }))
  },
  { immediate: true },
)
onBeforeUnmount(() => fb.dispose())

// the pairing members are optional (an older library has none)
const pairingSpatial = computed(() => props.spatial as unknown as PairingSpatialLike)

let offEntries: (() => void) | null = null
const stopEntries = () => { offEntries?.(); offEntries = null }
function bindEntries() {
  stopEntries()
  const el = host.value
  if (!el || !props.entries) return
  const off = props.entries(el, props.spatial)
  offEntries = typeof off === 'function' ? off : null
}
onMounted(bindEntries)
watch(() => props.spatial, bindEntries)
onBeforeUnmount(stopEntries)
defineExpose({ host, feedback: fb })
</script>

<style>
.mh-sp {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.mh-sp__view {
  width: 100%;
  height: 100%;
}
</style>
