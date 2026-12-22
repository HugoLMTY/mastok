<!--
  MPresenceTag — what hangs under one remote cursor: its name label, or, while that person has a cursor message, a bubble in
  their colour (the name small, the text under it, at most 4 lines, a blinking caret while it is being typed). Internal to
  `MPresenceCursors`: it exists so that a message change re-renders this small piece and never the cursor list. The label and the
  bubble swap with a short fade and scale; under `prefers-reduced-motion` only a fade.

  Props  id (the participant)  name  read (a function giving a participant's message, reading a shallowRef; or null)
-->
<template>
  <Transition name="mp-tag">
    <span v-if="message" key="bubble" class="mp-bubble" v-bind="{ 'data-typing': message.typing ? '' : undefined }">
      <span class="mp-bubble__name">{{ name }}</span>
      <span class="mp-bubble__text">{{ message.text }}<span v-if="message.typing" class="mp-bubble__caret" /></span>
    </span>
    <span v-else key="label" class="mp-cursor__label">{{ name }}</span>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ChatMessageLike } from './types'

const props = defineProps<{ id: string; name: string; read: ((id: string) => ChatMessageLike | undefined) | null }>()
const message = computed(() => {
  const m = props.read?.(props.id)
  return m && m.text !== '' ? m : undefined
})
</script>
