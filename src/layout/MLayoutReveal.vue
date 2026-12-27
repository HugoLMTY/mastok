<!--
  Internal. A block that opens and closes its room (CSS grid `0fr` → `1fr`, no height to measure) while its content fades
  and slides a few pixels, so what sits next to it slides instead of jumping. Closed it is inert and invisible but
  stays mounted (its zone element keeps being registered). No movement under `prefers-reduced-motion`.
  `data-gos-cover`: the box that opens and closes is what the block covers of the host (`layout.insets()`).
-->
<template>
  <div class="ml-reveal" :class="{ 'is-open': show }" :inert="!show" v-bind="coverAttr">
    <div class="ml-reveal__in"><slot /></div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ show: boolean }>()
const coverAttr = { 'data-gos-cover': '' }
</script>

<style>
.ml-reveal {
  display: grid;
  grid-template-rows: 0fr;
  width: 100%;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  /* The gap of the lane opens and closes with the block. */
  margin-top: calc(var(--ml-lane-gap, 8px) * -1);
  transition:
    grid-template-rows var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    margin-top var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    margin-bottom var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    opacity calc(var(--ml-motion, 0.3s) * 0.7) ease,
    visibility 0s linear var(--ml-motion, 0.3s);
}
.ml-reveal.is-open {
  grid-template-rows: 1fr;
  margin-top: 0;
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}
/* min-height 0 lets the row shrink to nothing; the padding and the negative margin cancel out, so the shadow of a glass
   block is not cut off while the room is open (a clip at the padding box, above and below the block; the sides are never
   clipped, so they take no padding). Towards the edge of the view the room is never more than the zone's distance from
   it, so the box stays inside the host; closed, it also gives up the 8 px its slide moves it that way. */
.ml-reveal__in {
  --_ml-slide: 0px;
  --_ml-room-top: 16px;
  --_ml-room-bottom: max(0px, calc(var(--_ml-edge-room) - var(--_ml-slide)));
  --_ml-edge-room: min(16px, calc(var(--ml-inset-bottom, 0px) + var(--ml-edge, 8px)));
  min-height: 0;
  min-width: 0;
  padding: var(--_ml-room-top) 0 var(--_ml-room-bottom);
  margin: calc(-1 * var(--_ml-room-top)) 0 calc(-1 * var(--_ml-room-bottom));
  overflow-y: clip;
  overflow-x: visible;
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translateY(8px);
  transition:
    transform var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    padding var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    margin var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1));
}
.ml-reveal:not(.is-open) > .ml-reveal__in {
  --_ml-slide: 8px;
}
.ml-reveal.is-open .ml-reveal__in {
  transform: none;
}
.ml-reveal.is-open {
  pointer-events: none; /* the lane lets clicks through; the glass blocks inside catch them */
}
/* In the top lane the gap closes under the block: above it, the block would move towards the edge and out of the host. */
.ml-reveal--top {
  margin-top: 0;
  margin-bottom: calc(var(--ml-lane-gap, 8px) * -1);
}
.ml-reveal--top.is-open {
  margin-bottom: 0;
}
.ml-reveal--top .ml-reveal__in {
  --_ml-room-top: max(0px, calc(var(--_ml-edge-room) - var(--_ml-slide)));
  --_ml-room-bottom: 16px;
  --_ml-edge-room: min(16px, calc(var(--ml-inset-top, 0px) + var(--ml-edge, 8px)));
  transform: translateY(-8px);
}
@media (prefers-reduced-motion: reduce) {
  .ml-reveal,
  .ml-reveal__in {
    transition: none;
    transform: none;
  }
}
</style>
