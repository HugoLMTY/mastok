<!--
  MHandoff — the convenience wrapper of a handoff: the band of chips (`MHandoffTargets`) and the notice
  (`MHandoffNotice`), and the controller (`createHandoffDrag`) provided to everything below it, so an `MHandoffHandle`
  placed anywhere under it, or a `bindLayoutDrag(layout, itemId, drag)` using the exposed `drag`, shares it.

  Put it in a positioned container (it is absolutely positioned: the band at `placement`, the notice at the other edge).

  With `actions`, the two mode chips (`MHandoffActions`: Copier, Envoyer) float at the edge opposite the band and replace
  the band's Move / Copy switch (`modeSwitch` false): they only choose the mode, the send is still a click or a drop on a
  chip of the band (or a screen edge, or the keyboard). The notice sits above them while they are shown. The band, the
  chips and the notice are drawn above the dragged card (`--mh-z` + 2 against the card's + 1, in one stacking context).

  With `band` false neither the band nor the mode chips are drawn here: an `MHandoffBar` placed below (in a nav, a corner)
  draws the screens and the modes in one bar with the handle. The notices and the controller stay.

  Props   handoff (a gesture-os/handoff instance, or anything shaped like one; null or undefined while there is none, and it may
          change: the controller stays the same and follows)  placement ('top' | 'bottom', default 'top': where the band is)  texts (also for the pieces
          below)  noticeDuration (ms, default 4000)  band (true)  actions (false)  holdMs (700: the hold of the mode chips, with `actions`)  explain (given to `MHandoffNotice`)  options (`HandoffDragOptions` of the controller)
  Slot    default (the handle, or anything that wants the controller)
  Expose  drag (the controller)
-->
<template>
  <MHandoffTargets v-if="band" :handoff="handoff" :drag="drag" :placement="placement" :mode-switch="!actions" :texts="texts" />
  <MHandoffActions v-if="band && actions" :handoff="handoff" :drag="drag" :placement="opposite" :hold-ms="holdMs" :texts="texts" />
  <MHandoffNotice
    :handoff="handoff"
    :placement="opposite"
    :duration="noticeDuration"
    :texts="texts"
    :explain="explain"
    :class="{ 'mh-notice-host--lifted': band && actions && drag.active }"
  />
  <slot :drag="drag" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { provideHandoffDrag, useHandoffDrag, type HandoffDragOptions } from './drag'
import MHandoffActions from './MHandoffActions.vue'
import MHandoffNotice from './MHandoffNotice.vue'
import MHandoffTargets from './MHandoffTargets.vue'
import { provideMHandoffTexts, type MHandoffTexts } from './texts'
import type { HandoffLike, TransferEventLike } from './types'

const props = withDefaults(
  defineProps<{ handoff?: HandoffLike | null; placement?: 'top' | 'bottom'; texts?: Partial<MHandoffTexts>; noticeDuration?: number; band?: boolean; actions?: boolean; holdMs?: number | false; explain?: (e: TransferEventLike) => string | null | undefined; options?: HandoffDragOptions }>(),
  { handoff: null, placement: 'top', noticeDuration: 4000, band: true, actions: false, holdMs: 700 },
)

const opposite = computed(() => (props.placement === 'top' ? 'bottom' : 'top'))
provideMHandoffTexts(() => props.texts ?? {})
const drag = provideHandoffDrag(useHandoffDrag(() => props.handoff, props.options))
defineExpose({ drag })
</script>
