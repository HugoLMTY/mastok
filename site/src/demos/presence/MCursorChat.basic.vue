<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MCursorChat } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'

const locale = useMastokLocale()
const fake = createFakePresence([{ id: 'me', name: 'You', color: '#2563eb' }])
const input = ref<InstanceType<typeof MCursorChat> | null>(null)
onBeforeUnmount(fake.stop)
</script>

<template>
  <div class="demo">
    <!-- `/` with the pointer over the box opens the input. `open()` is for a button, a touch screen. -->
    <button type="button" @click="input?.open({ x: 24, y: 70 })">{{ locale === 'fr' ? 'Écrire (ou /)' : 'Write (or /)' }}</button>
    <MCursorChat ref="input" :chat="fake.chat" :presence="fake.presence" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 220px; overflow: hidden; border-radius: 16px; background: var(--muted); }
button { margin: 16px; min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>
