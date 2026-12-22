<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MBridgeDialog } from 'mastok/handoff'
import { createFakeRelay } from '@pg/fakeRelay'
import './data/demo.css'

const locale = useMastokLocale()
const relay = createFakeRelay('Ada', 'Sam')
const open = ref(false)
</script>

<template>
  <div class="hd" style="height: 160px">
    <div class="hd-body">
      <button type="button" class="hd-btn" @click="open = true">{{ locale === 'fr' ? 'Relier un autre écran' : 'Connect another screen' }}</button>
    </div>
    <!-- `teleport`: the dialog leaves this box and covers the page. -->
    <MBridgeDialog v-model="open" :bridge="relay.a" link-base="https://example.com/app" teleport />
  </div>
</template>
