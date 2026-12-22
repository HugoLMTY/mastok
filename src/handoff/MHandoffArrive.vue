<!--
  MHandoffArrive — wraps a view and plays its entry when the handoff receives one: the view grows from the point where it
  came through the edge (`received.via`) to full size (scale + translate + border radius, about 450 ms, ease-out). With no
  `via` (a chip send): a plain fade and scale from 0.96. Under reduced motion: a fade. See also `useHandoffArrival`.

  Props   handoff (may be null, and may change)  duration (ms, 450)  reduced (force the reduced version)
  Slot    default: the view
-->
<template>
  <div ref="el" class="mh-arrive" v-bind="{ 'data-mh-content': '' }">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useHandoffArrival } from './arrival'
import type { HandoffLike } from './types'

const props = withDefaults(defineProps<{ handoff?: HandoffLike | null; duration?: number; reduced?: boolean }>(), { handoff: null, duration: 450, reduced: undefined })
const el = ref<HTMLElement | null>(null)
useHandoffArrival(() => props.handoff, el, { duration: props.duration, reduced: () => props.reduced })
</script>

<style>
.mh-arrive {
  width: 100%;
  height: 100%;
}
</style>
