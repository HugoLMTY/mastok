<!--
  MLayoutZone — internal. Draws one zone of the lanes or of the sides with the renderer of its kind. It has no element of its own: it
  only lets MLayout draw a zone the same way with or without the `MLayoutPlace` wrapper.
-->
<template>
  <MMenuBar v-if="zone.kind === 'menubar'" :zone="zone" />
  <MLayoutDock v-else-if="zone.kind === 'dock'" :zone="zone" :icons="icons" />
  <MLayoutStrip v-else-if="zone.kind === 'strip'" :zone="zone" :owner-label="ownerLabel ?? null" />
  <MLayoutSheet v-else-if="zone.kind === 'sheet'" :zone="zone" :icons="icons" />
  <MLayoutRail v-else-if="zone.kind === 'rail'" :zone="zone" :icons="icons" />
  <MLayoutLauncher v-else :zone="zone" :icons="icons" />
</template>

<script setup lang="ts">
import type { ZoneView } from 'gesture-os/layout'
import MLayoutDock from './MLayoutDock.vue'
import MLayoutLauncher from './MLayoutLauncher.vue'
import MLayoutRail from './MLayoutRail.vue'
import MLayoutSheet from './MLayoutSheet.vue'
import MMenuBar from './MMenuBar.vue'
import MLayoutStrip from './MLayoutStrip.vue'
import type { MLayoutIconResolver } from './icons'

defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver; ownerLabel?: string | null }>()
</script>
