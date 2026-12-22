<!--
  MHomeTile — what one tile of MHome holds, drawn the way MHome draws it: the slot `tile` (replaces everything), else the icon of an
  `app` tile (`MAppIcon`) or the slot `widget`. Used by the cards of MHomeOverview, and by the tile that follows the pointer when one is
  moved to another page. Nothing here opens anything: the icon's `open` is not listened to. Internal.
-->
<template>
  <slot name="tile" :tile="tile" :page="page" :active="active" :cols="tile.width" :rows="tile.height">
    <MAppIcon v-if="tile.type === 'app'" class="mhm-icon" :app="app" :icons="icons" :texts="texts" />
    <slot v-else name="widget" :tile="tile" :page="page" :active="active" :cols="tile.width" :rows="tile.height" />
  </slot>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import type { HomePage, HomeTile } from 'gesture-os/home'
import MAppIcon, { type MAppIconApp } from '../apps/MAppIcon.vue'
import type { MAppsTexts } from '../apps/texts'

defineProps<{
  tile: HomeTile
  page: HomePage
  app: MAppIconApp
  active: boolean
  icons?: (name: string) => Component | undefined
  texts?: Partial<MAppsTexts>
}>()

defineSlots<{
  tile(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  widget(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
}>()
</script>
