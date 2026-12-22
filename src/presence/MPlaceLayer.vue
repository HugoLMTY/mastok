<!--
  MPlaceLayer — what one surface (a page of MPages, an application of MAppStage) draws of the other people: their cursors for the
  surface's `space`, the pings of that space, and, on the surface I am looking at, my own cursor chat. Absolutely positioned
  pieces: put it in a positioned box. Internal to MPages and MAppStage.
-->
<template>
  <slot name="cursors" :space="space">
    <MPresenceCursors v-if="cursors" :presence="presence" :space="space" :hide-after="hideAfter" :chat="chat ?? null" />
  </slot>
  <MPresencePings v-if="pings" :presence="presence" :pings="pings" :space="space" :disabled="!active" @pick="(p) => emit('ping-pick', p)" />
  <MCursorChat v-if="chat && active" :chat="chat" :presence="presence" />
</template>

<script setup lang="ts">
import MCursorChat from './MCursorChat.vue'
import MPresenceCursors from './MPresenceCursors.vue'
import MPresencePings from './MPresencePings.vue'
import type { CursorChatLike, PingLike, PingsLike, PresenceLike } from './types'

defineProps<{
  presence: PresenceLike
  space?: string
  /** Draw the others' cursors. */
  cursors: boolean
  /** This surface is the one I am looking at: my chat input and my pings live here only. */
  active: boolean
  hideAfter?: number
  chat?: CursorChatLike | null
  pings?: PingsLike | null
}>()
const emit = defineEmits<{ 'ping-pick': [ping: PingLike] }>()
defineSlots<{ cursors?(props: { space: string | undefined }): unknown }>()
</script>
