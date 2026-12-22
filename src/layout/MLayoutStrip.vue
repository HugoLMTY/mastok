<!--
  MLayoutStrip — the band of settings of the active tool: a glass band over the dock (or on its `side`), shown while its
  owner tool is active; it opens and closes its room. Its content is the app's: the slot `#strip-<zoneId>` of MLayout,
  or `#strip` with `{ zone, owner }`. While it closes it keeps the content of the tool that just left (no empty flash),
  and a change of tool cross-fades the content.
-->
<template>
  <MLayoutReveal :show="zone.visible" :class="{ 'ml-reveal--top': zone.side === 'top' }" class="ml-strip-wrap">
    <div
      ref="el"
      class="ml-strip ml-glass"
      :class="{ 'is-focused': zone.focused, 'ml-strip--placeable': placeable }"
      role="group"
      :aria-label="label"
      v-bind="attrs"
    >
      <MLayoutGrip v-if="placeable" axis="x" />
      <MLayoutSwap>
        <div v-if="shownOwner" :key="shownOwner" class="ml-strip__content">
          <SlotRender v-if="content" :slot="content" :args="{ zone, owner: shownOwner }" />
        </div>
      </MLayoutSwap>
    </div>
  </MLayoutReveal>
</template>

<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import type { ZoneView } from 'gesture-os/layout'
import { useLayoutZone } from 'gesture-os/layout/vue'
import MLayoutGrip from './MLayoutGrip.vue'
import MLayoutReveal from './MLayoutReveal.vue'
import MLayoutSwap from './MLayoutSwap.vue'
import SlotRender from './SlotRender'
import { layoutSlotsKey, zonePlaceKey } from './shared'

const props = defineProps<{ zone: ZoneView; ownerLabel?: string | null }>()
/** The zone may leave its window (`place` key): a handle is drawn at the start of its row. */
const placeable = inject(zonePlaceKey, null) !== null
const el = ref<HTMLElement | null>(null)
useLayoutZone(() => props.zone.id, el)

const slots = inject(layoutSlotsKey, null)
const content = computed(() => slots?.[`strip-${props.zone.id}`] ?? slots?.strip)

/** The tool whose settings are drawn: the last one that owned the strip, so the content stays while it closes. */
const shownOwner = ref<string | null>(props.zone.owner)
watch(
  () => props.zone.owner,
  (owner) => {
    if (owner) shownOwner.value = owner
  },
)
const attrs = computed(() => ({ 'data-ml-zone': props.zone.id, 'data-ml-owner': shownOwner.value ?? undefined }))
const label = computed(() => props.zone.label ?? props.ownerLabel ?? undefined)
</script>

<style>
.ml-strip-wrap {
  max-width: var(--ml-strip-max, 560px);
}
.ml-strip {
  pointer-events: auto;
  box-sizing: border-box;
  width: 100%;
  min-height: 48px;
  padding: 4px 8px 4px 14px;
  border-radius: 16px;
  overflow-x: auto;
  scrollbar-width: none;
  transition: box-shadow 0.2s ease;
}
.ml-strip--placeable {
  display: flex;
  align-items: center;
  padding-left: 4px;
}
.ml-strip--placeable > .ml-grip-slot {
  margin-right: 6px;
}
.ml-strip--placeable > :not(.ml-grip-slot) {
  flex: 1 1 auto;
  min-width: 0;
}
.ml-strip::-webkit-scrollbar {
  display: none;
}
.ml-strip.is-focused {
  box-shadow: var(--glass-shadow, none), 0 0 0 2px color-mix(in srgb, var(--ring) 60%, transparent);
}
.ml-strip__content {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
</style>
